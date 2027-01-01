// Une vidéo : envoi du fichier, lien de lecture, vues et suppression.
import { Router } from "express";
import { HttpError, readInteger } from "./errors.js";
import { createLink, isValidLink } from "./links.js";

export function videoRoutes(db, config, rights, storage) {
  const router = Router();

  router.put("/:id/file", rights.isOwner, async (req, res) => {
    const file = await storage.save(req);
    db.prepare("UPDATE videos SET file = ? WHERE id = ?").run(file, req.video.id);
    await storage.remove(req.video.file);
    res.json({ id: req.video.id, ready: true });
  });

  // Les droits sont vérifiés ici, puis le lien suffit pour lire la vidéo.
  router.get("/:id/play", rights.canWatch, (req, res) => {
    if (!req.video.file) throw new HttpError(409, "La vidéo n'a pas encore été envoyée");
    res.json({ url: createLink(config.secret, req.video.id) });
  });

  router.post("/:id/views", rights.canWatch, (req, res) => {
    const seconds = readInteger(req.body?.seconds, "seconds", 1, 86400);
    db.prepare("INSERT INTO views (video_id, user_id, seconds) VALUES (?, ?, ?)").run(
      req.video.id,
      req.user?.id ?? null,
      // Une vue ne compte jamais plus que la durée de la vidéo.
      Math.min(seconds, req.video.duration),
    );
    res.status(204).end();
  });

  router.delete("/:id", rights.isOwner, async (req, res) => {
    db.prepare("DELETE FROM videos WHERE id = ?").run(req.video.id);
    await storage.remove(req.video.file);
    res.status(204).end();
  });

  return router;
}

// sendFile répond aux demandes partielles (Range) : on peut avancer sans tout télécharger.
export function streamRoute(db, config, storage) {
  const find = db.prepare("SELECT file FROM videos WHERE id = ?");
  return (req, res, next) => {
    if (!isValidLink(config.secret, req.params.id, req.query)) {
      throw new HttpError(403, "Lien expiré ou incorrect");
    }
    const file = find.get(Number(req.params.id) || 0)?.file;
    if (!file) throw new HttpError(404, "Vidéo introuvable");
    res.sendFile(file, { root: storage.folder, headers: { "Cache-Control": "private" } }, (error) => {
      if (error && !res.headersSent) next(error);
    });
  };
}
