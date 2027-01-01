import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { startApp } from "./helpers.js";

test("la liste cache les chaînes privées aux autres", async (t) => {
  const { as } = await startApp(t);
  const count = async (name) => (await (await as(name)).get("/api/channels").expect(200)).body.length;
  assert.deepEqual([await count(), await count("visitor"), await count("member"), await count("owner")], [1, 1, 2, 2]);
});

test("chaîne privée : 401 anonyme, 403 non membre, 200 membre et propriétaire", async (t) => {
  const { as } = await startApp(t);
  for (const [name, status] of [[null, 401], ["visitor", 403], ["member", 200], ["owner", 200]]) {
    await (await as(name)).get("/api/channels/2/videos").expect(status);
  }
});

test("créer puis supprimer une chaîne supprime aussi ses fichiers", async (t) => {
  const { as, config } = await startApp(t);
  const owner = await as("owner");
  const { body } = await owner.post("/api/channels").send({ name: "Essai", isPrivate: true }).expect(201);
  await (await as("member")).get(`/api/channels/${body.id}/videos`).expect(403);
  await owner.delete("/api/channels/2").expect(204);
  await owner.get("/api/channels/2/videos").expect(404);
  assert.equal(readdirSync(join(config.dataDir, "videos")).length, 2);
});

test("seul le propriétaire gère la chaîne", async (t) => {
  const { as } = await startApp(t);
  for (const [name, status] of [[null, 401], ["member", 403]]) {
    const agent = await as(name);
    await agent.post("/api/channels/2/videos").send({ title: "Non", duration: 5 }).expect(status);
    await agent.get("/api/channels/2/members").expect(status);
    await agent.get("/api/channels/2/stats").expect(status);
    await agent.delete("/api/channels/2").expect(status);
  }
  await (await as()).post("/api/channels").send({ name: "Non" }).expect(401);
});

test("recherche et pagination", async (t) => {
  const { as } = await startApp(t);
  const owner = await as("owner");
  const found = await owner.get("/api/channels/2/videos?search=TABLE").expect(200);
  assert.deepEqual(found.body.videos.map((v) => v.title), ["Table ronde"]);
  const second = await owner.get("/api/channels/2/videos?limit=2&page=2").expect(200);
  assert.deepEqual([second.body.total, second.body.videos.length], [3, 1]);
  await owner.get("/api/channels/2/videos?limit=1000").expect(400);
  // % est cherché comme un caractère, pas comme « tout ».
  assert.equal((await owner.get("/api/channels/2/videos?search=%25")).body.total, 0);
});

test("ajouter puis retirer un membre change son accès", async (t) => {
  const { as } = await startApp(t);
  const owner = await as("owner");
  const visitor = await as("visitor");
  const { body } = await owner.post("/api/channels/2/members").send({ email: "visitor@example.com" }).expect(201);
  await visitor.get("/api/channels/2/videos").expect(200);
  await owner.delete(`/api/channels/2/members/${body.id}`).expect(204);
  await visitor.get("/api/channels/2/videos").expect(403);
  await owner.post("/api/channels/2/members").send({ email: "rien@example.com" }).expect(404);
});

test("une injection SQL est gardée comme un simple texte", async (t) => {
  const { as } = await startApp(t);
  const owner = await as("owner");
  const title = "'); DROP TABLE videos; --";
  await owner.post("/api/channels/1/videos").send({ title, duration: 5 }).expect(201);
  assert.equal((await owner.get("/api/channels/1/videos")).body.videos[0].title, title);
});

test("les statistiques comptent les vues et gardent les vidéos sans vue", async (t) => {
  const { as } = await startApp(t);
  const owner = await as("owner");
  const { body: video } = await owner.post("/api/channels/1/videos").send({ title: "Neuve", duration: 10 }).expect(201);
  let stats = (await owner.get("/api/channels/1/stats").expect(200)).body;
  const before = stats.views;
  assert.equal(stats.videos.at(-1).views, 0);
  // 9999 secondes annoncées, mais la vidéo en dure 10.
  await owner.post(`/api/videos/${video.id}/views`).send({ seconds: 9999 }).expect(204);
  stats = (await owner.get("/api/channels/1/stats")).body;
  assert.equal(stats.views, before + 1);
  assert.equal(stats.videos.find((v) => v.id === video.id).seconds, 10);
});

test("adresse inconnue : 404, JSON mal écrit : 400", async (t) => {
  const { as } = await startApp(t);
  const agent = await as();
  await agent.get("/api/rien").expect(404);
  await agent.post("/api/auth/login").set("Content-Type", "application/json").send("{oups").expect(400);
});
