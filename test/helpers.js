// Un serveur neuf pour chaque test, avec sa base et son dossier.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import request from "supertest";
import { createApp } from "../server/app.js";
import { readConfig } from "../server/config.js";
import { openDatabase } from "../server/db.js";
import { addDemoData } from "../server/demo.js";

export async function startApp(t, env = {}) {
  const dir = mkdtempSync(join(tmpdir(), "chaines-"));
  const config = readConfig({ DATA_DIR: dir, ...env });
  const db = openDatabase();
  await addDemoData(db, config);
  const app = createApp(db, config);
  t.after(() => {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  });

  // Un navigateur : il garde son cookie d'une requête à l'autre.
  async function as(name) {
    const agent = request.agent(app);
    if (name) {
      await agent.post("/api/auth/login").send({ email: `${name}@example.com`, password: "demo1234" }).expect(200);
    }
    return agent;
  }
  return { as, config, db };
}
