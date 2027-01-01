// La configuration. Tout a une valeur par défaut, pour démarrer sans réglage.
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

export function readConfig(env = process.env) {
  const dataDir = resolve(env.DATA_DIR ?? "data");
  mkdirSync(join(dataDir, "videos"), { recursive: true });
  return {
    port: Number(env.PORT ?? 3000),
    dataDir,
    secret: env.JWT_SECRET || savedSecret(join(dataDir, "secret.key")),
    // À mettre à true quand le site est en HTTPS.
    secureCookie: env.COOKIE_SECURE === "true",
    maxUploadBytes: Number(env.MAX_UPLOAD_MB ?? 200) * 1024 * 1024,
    loginAttempts: Number(env.LOGIN_ATTEMPTS ?? 10),
  };
}

// Sans JWT_SECRET, un secret aléatoire est créé une fois, puis gardé.
function savedSecret(file) {
  if (!existsSync(file)) writeFileSync(file, randomBytes(32).toString("hex"), { mode: 0o600 });
  return readFileSync(file, "utf8");
}
