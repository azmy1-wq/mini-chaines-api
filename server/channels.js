// Les chaînes : liste, création, vidéos, membres et statistiques.
import { Router } from "express";
import { requireUser } from "./auth.js";
import { HttpError, readInteger, readText } from "./errors.js";

export function channelRoutes(db, rights, storage) {
  const router = Router();

  // Une chaîne privée n'apparaît que pour son propriétaire et ses membres.
  router.get("/", (req, res) => {
    const me = req.user?.id ?? 0;
    const channels = db
      .prepare(
        `SELECT c.id, c.name, c.description, c.is_private AS isPrivate, u.name AS owner,
                c.owner_id = ? AS isOwner,
                (SELECT COUNT(*) FROM videos v WHERE v.channel_id = c.id) AS videos
         FROM channels c JOIN users u ON u.id = c.owner_id
         WHERE c.is_private = 0 OR c.owner_id = ?
            OR c.id IN (SELECT channel_id FROM members WHERE user_id = ?)
         ORDER BY c.id`,
      )
      .all(me, me, me);
    res.json(channels.map((c) => ({ ...c, isPrivate: !!c.isPrivate, isOwner: !!c.isOwner })));
  });

  router.post("/", requireUser, (req, res) => {
    const name = readText(req.body?.name, "Le nom", 60);
    const description = req.body?.description ? readText(req.body.description, "La description", 300) : "";
    const isPrivate = req.body?.isPrivate === true;
    const { lastInsertRowid } = db
      .prepare("INSERT INTO channels (name, description, owner_id, is_private) VALUES (?, ?, ?, ?)")
      .run(name, description, req.user.id, isPrivate ? 1 : 0);
    res.status(201).json({ id: Number(lastInsertRowid), name, description, isPrivate });
  });

  router.delete("/:id", rights.isOwner, async (req, res) => {
    const files = db.prepare("SELECT file FROM videos WHERE channel_id = ?").all(req.channel.id);
    db.prepare("DELETE FROM channels WHERE id = ?").run(req.channel.id);
    await Promise.all(files.map(({ file }) => storage.remove(file)));
    res.status(204).end();
  });

  // Recherche par titre et pagination, faites par la base de données.
  router.get("/:id/videos", rights.canWatch, (req, res) => {
    const page = readInteger(req.query.page ?? 1, "page", 1, 100000);
    const limit = readInteger(req.query.limit ?? 12, "limit", 1, 50);
    const search = typeof req.query.search === "string" ? req.query.search.slice(0, 100) : "";
    const filter = "channel_id = ? AND instr(lower(title), lower(?)) > 0";
    const { total } = db
      .prepare(`SELECT COUNT(*) AS total FROM videos WHERE ${filter}`)
      .get(req.channel.id, search);
    const videos = db
      .prepare(
        `SELECT id, title, duration, file IS NOT NULL AS ready, created_at AS createdAt,
                (SELECT COUNT(*) FROM views w WHERE w.video_id = videos.id) AS views
         FROM videos WHERE ${filter} ORDER BY id DESC LIMIT ? OFFSET ?`,
      )
      .all(req.channel.id, search, limit, (page - 1) * limit);
    res.json({ total, page, limit, videos: videos.map((v) => ({ ...v, ready: !!v.ready })) });
  });

  router.post("/:id/videos", rights.isOwner, (req, res) => {
    const title = readText(req.body?.title, "Le titre", 120);
    const duration = readInteger(req.body?.duration, "La durée", 1, 86400);
    const { lastInsertRowid } = db
      .prepare("INSERT INTO videos (channel_id, title, duration) VALUES (?, ?, ?)")
      .run(req.channel.id, title, duration);
    res.status(201).json({ id: Number(lastInsertRowid), title, duration, ready: false });
  });

  router.get("/:id/members", rights.isOwner, (req, res) => {
    const members = db
      .prepare(
        `SELECT u.id, u.name, u.email FROM members m JOIN users u ON u.id = m.user_id
         WHERE m.channel_id = ? ORDER BY u.name`,
      )
      .all(req.channel.id);
    res.json(members);
  });

  router.post("/:id/members", rights.isOwner, (req, res) => {
    const email = readText(req.body?.email, "L'e-mail", 200).toLowerCase();
    const user = db.prepare("SELECT id, name, email FROM users WHERE email = ?").get(email);
    if (!user) throw new HttpError(404, "Aucun compte avec cet e-mail");
    if (user.id === req.user.id) throw new HttpError(400, "Le propriétaire a déjà accès");
    db.prepare("INSERT OR IGNORE INTO members (channel_id, user_id) VALUES (?, ?)").run(req.channel.id, user.id);
    res.status(201).json(user);
  });

  router.delete("/:id/members/:userId", rights.isOwner, (req, res) => {
    const { changes } = db
      .prepare("DELETE FROM members WHERE channel_id = ? AND user_id = ?")
      .run(req.channel.id, Number(req.params.userId) || 0);
    if (!changes) throw new HttpError(404, "Membre introuvable");
    res.status(204).end();
  });

  // LEFT JOIN : les vidéos sans aucune vue restent dans la liste, avec zéro.
  router.get("/:id/stats", rights.isOwner, (req, res) => {
    const id = req.channel.id;
    const videos = db
      .prepare(
        `SELECT v.id, v.title, COUNT(w.id) AS views, COALESCE(SUM(w.seconds), 0) AS seconds
         FROM videos v LEFT JOIN views w ON w.video_id = v.id
         WHERE v.channel_id = ? GROUP BY v.id ORDER BY views DESC, v.id DESC`,
      )
      .all(id);
    const days = db
      .prepare(
        `SELECT w.day, COUNT(*) AS views FROM views w JOIN videos v ON v.id = w.video_id
         WHERE v.channel_id = ? AND w.day > date('now', '-7 days') GROUP BY w.day ORDER BY w.day`,
      )
      .all(id);
    const sum = (key) => videos.reduce((total, video) => total + video[key], 0);
    res.json({ views: sum("views"), seconds: sum("seconds"), videos, days });
  });

  return router;
}
