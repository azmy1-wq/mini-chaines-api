// Des données d'exemple, ajoutées seulement avec l'option --demo et une base vide.
import { copyFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { hashPassword } from "./passwords.js";

const SAMPLES = fileURLToPath(new URL("./samples", import.meta.url));

export async function addDemoData(db, config) {
  if (db.prepare("SELECT 1 FROM users").get()) return;

  const addUser = db.prepare("INSERT INTO users (name, email, password) VALUES (?, ?, ?)");
  for (const [name, email] of [["Salma", "owner"], ["Youssef", "member"], ["Nour", "visitor"]]) {
    addUser.run(name, `${email}@example.com`, await hashPassword("demo1234"));
  }

  db.exec(`
    INSERT INTO channels (name, description, owner_id, is_private) VALUES
      ('Formation ouverte', 'Des cours courts, visibles par tous.', 1, 0),
      ('Congrès médical', 'Les conférences, réservées aux participants.', 1, 1);
    INSERT INTO members (channel_id, user_id) VALUES (2, 2);
  `);

  const addVideo = db.prepare("INSERT INTO videos (channel_id, title, duration, file) VALUES (?, ?, 8, ?)");
  const addView = db.prepare(
    "INSERT INTO views (video_id, user_id, seconds, day) VALUES (?, 2, ?, date('now', ?))",
  );
  const videos = [
    [1, "Bienvenue sur la chaîne", "bleu", 9],
    [1, "Préparer une présentation", "vert", 5],
    [2, "Conférence d'ouverture", "violet", 14],
    [2, "Table ronde", "orange", 8],
    [2, "Synthèse de la journée", "bleu", 3],
  ];
  videos.forEach(([channel, title, sample, views], index) => {
    const file = `demo-${index + 1}.mp4`;
    copyFileSync(join(SAMPLES, `${sample}.mp4`), join(config.dataDir, "videos", file));
    addVideo.run(channel, title, file);
    for (let n = 0; n < views; n++) addView.run(index + 1, 2 + ((n * 3) % 7), `-${(n * n + index) % 7} days`);
  });
}
