// Le point de départ : lit la configuration, ouvre la base et écoute.
import { join } from "node:path";
import { createApp } from "./app.js";
import { readConfig } from "./config.js";
import { openDatabase } from "./db.js";
import { addDemoData } from "./demo.js";

const config = readConfig();
const db = openDatabase(join(config.dataDir, "chaines.db"));
if (process.argv.includes("--demo")) await addDemoData(db, config);

const server = createApp(db, config).listen(config.port, (error) => {
  if (error) throw error;
  console.log(`Application prête : http://localhost:${config.port}`);
});

// Docker envoie SIGTERM : on finit les requêtes en cours avant de s'arrêter.
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
    server.closeIdleConnections();
    setTimeout(() => process.exit(0), 5000).unref();
  });
}
