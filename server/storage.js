// Les fichiers vidéo, rangés dans un dossier du serveur.
import { randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { open, rename, rm } from "node:fs/promises";
import { join } from "node:path";
import { Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { HttpError } from "./errors.js";

// Les premiers octets disent le vrai format. Le nom et le type annoncés peuvent mentir.
async function readFormat(path) {
  const file = await open(path);
  try {
    const { buffer } = await file.read(Buffer.alloc(12), 0, 12, 0);
    if (buffer.toString("latin1", 4, 8) === "ftyp") return "mp4";
    if (buffer.readUInt32BE(0) === 0x1a45dfa3) return "webm";
  } finally {
    await file.close();
  }
  throw new HttpError(415, "Seules les vidéos MP4 et WebM sont acceptées");
}

export function createStorage(config) {
  const folder = join(config.dataDir, "videos");

  return {
    folder,

    // Le fichier passe morceau par morceau de la requête au disque, sans remplir la mémoire.
    async save(request) {
      const temporary = join(folder, `${randomUUID()}.part`);
      let size = 0;
      const limit = new Transform({
        transform(chunk, encoding, done) {
          size += chunk.length;
          done(size > config.maxUploadBytes ? new HttpError(413, "La vidéo est trop lourde") : null, chunk);
        },
      });
      try {
        await pipeline(request, limit, createWriteStream(temporary));
        const name = `${randomUUID()}.${await readFormat(temporary)}`;
        await rename(temporary, join(folder, name));
        return name;
      } catch (error) {
        await rm(temporary, { force: true });
        throw error;
      }
    },

    async remove(name) {
      if (name) await rm(join(folder, name), { force: true });
    },
  };
}
