// La base de données SQLite : cinq tables.
import { DatabaseSync } from "node:sqlite";

export function openDatabase(file = ":memory:") {
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS channels (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      is_private INTEGER NOT NULL DEFAULT 0
    );

    -- Qui peut regarder une chaîne privée, en plus du propriétaire.
    CREATE TABLE IF NOT EXISTS members (
      channel_id INTEGER NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      PRIMARY KEY (channel_id, user_id)
    );

    -- file reste vide tant que la vidéo n'a pas été envoyée.
    CREATE TABLE IF NOT EXISTS videos (
      id INTEGER PRIMARY KEY,
      channel_id INTEGER NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      duration INTEGER NOT NULL,
      file TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS views (
      id INTEGER PRIMARY KEY,
      video_id INTEGER NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      seconds INTEGER NOT NULL,
      day TEXT NOT NULL DEFAULT CURRENT_DATE
    );

    CREATE INDEX IF NOT EXISTS videos_by_channel ON videos(channel_id);
    CREATE INDEX IF NOT EXISTS views_by_video ON views(video_id);
  `);
  return db;
}
