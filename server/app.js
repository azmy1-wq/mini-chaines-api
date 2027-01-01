// L'application : les middlewares dans l'ordre, puis les routes.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import helmet from "helmet";
import { authRoutes, readUser } from "./auth.js";
import { channelRoutes } from "./channels.js";
import { HttpError } from "./errors.js";
import { createRights } from "./rights.js";
import { createStorage } from "./storage.js";
import { streamRoute, videoRoutes } from "./videos.js";

const PAGES = fileURLToPath(new URL("../client/dist", import.meta.url));

export function createApp(db, config) {
  const app = express();
  const rights = createRights(db);
  const storage = createStorage(config);

  // En-têtes de sécurité : la page n'exécute que le code du site.
  // blob: sert à lire la durée d'une vidéo dans le navigateur, avant l'envoi.
  const directives = { mediaSrc: ["'self'", "blob:"], upgradeInsecureRequests: null };
  app.use(helmet({ contentSecurityPolicy: { directives } }));
  app.use(express.json({ limit: "20kb" }));
  app.use(readUser(db, config.secret));

  app.get("/api/health", (req, res) => res.json({ status: "ok" }));
  app.use("/api/auth", authRoutes(db, config));
  app.use("/api/channels", channelRoutes(db, rights, storage));
  app.use("/api/videos", videoRoutes(db, config, rights, storage));
  app.get("/api/stream/:id", streamRoute(db, config, storage));
  app.use("/api", () => {
    throw new HttpError(404, "Adresse inconnue");
  });

  if (existsSync(PAGES)) {
    app.use(express.static(PAGES));
    app.use((req, res) => res.sendFile(join(PAGES, "index.html")));
  }

  // Quatre paramètres : Express sait que c'est le gestionnaire d'erreurs.
  app.use((error, req, res, next) => {
    const status = error.status ?? 500;
    if (status >= 500) console.error(error);
    const known = error instanceof HttpError;
    res.status(status).json({
      error: known ? error.message : status >= 500 ? "Erreur du serveur" : "Requête invalide",
    });
  });

  return app;
}
