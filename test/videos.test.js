import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { createLink, isValidLink } from "../server/links.js";
import { startApp } from "./helpers.js";

const sample = readFileSync(new URL("../server/samples/bleu.mp4", import.meta.url));
const send = (agent, id, data) =>
  agent.put(`/api/videos/${id}/file`).set("Content-Type", "application/octet-stream").send(data);

test("envoyer une vidéo, puis la lire avec le lien signé", async (t) => {
  const { as } = await startApp(t);
  const owner = await as("owner");
  const { body: video } = await owner.post("/api/channels/2/videos").send({ title: "Neuve", duration: 8 }).expect(201);
  await owner.get(`/api/videos/${video.id}/play`).expect(409);
  await send(owner, video.id, sample).expect(200);
  const { body } = await owner.get(`/api/videos/${video.id}/play`).expect(200);
  const res = await (await as()).get(body.url).expect(200);
  assert.equal(res.headers["content-type"], "video/mp4");
  assert.equal(Number(res.headers["content-length"]), sample.length);
});

test("le lecteur peut demander seulement une partie du fichier (206)", async (t) => {
  const { as } = await startApp(t);
  const agent = await as();
  const { body } = await agent.get("/api/videos/1/play").expect(200);
  const res = await agent.get(body.url).set("Range", "bytes=100-199").expect(206);
  assert.equal(res.headers["content-length"], "100");
});

test("le lien de lecture suit les droits de la chaîne", async (t) => {
  const { as } = await startApp(t);
  await (await as()).get("/api/videos/3/play").expect(401);
  await (await as("visitor")).get("/api/videos/3/play").expect(403);
  await (await as("member")).get("/api/videos/3/play").expect(200);
});

test("un lien modifié, expiré ou sans signature est refusé", async (t) => {
  const { as, config } = await startApp(t);
  const agent = await as();
  const { body } = await agent.get("/api/videos/1/play");
  await agent.get(body.url.replace("/stream/1?", "/stream/3?")).expect(403);
  await agent.get(body.url.replace(/expires=\d+/, "expires=9999999999")).expect(403);
  await agent.get("/api/stream/1").expect(403);
  const old = new URLSearchParams(createLink(config.secret, 1, 0).split("?")[1]);
  assert.equal(isValidLink(config.secret, 1, Object.fromEntries(old)), false);
  assert.equal(isValidLink(config.secret, 1, Object.fromEntries(old), 1000), true);
});

test("un faux fichier (415) ou trop lourd (413) ne laisse rien sur le disque", async (t) => {
  const { as, config } = await startApp(t, { MAX_UPLOAD_MB: "0.001" });
  const owner = await as("owner");
  const files = () => readdirSync(join(config.dataDir, "videos")).length;
  const before = files();
  await send(owner, 1, Buffer.from("ceci n'est pas une vidéo")).expect(415);
  await send(owner, 1, Buffer.alloc(0)).expect(415);
  await send(owner, 1, Buffer.alloc(5000)).expect(413);
  assert.equal(files(), before);
  await owner.get("/api/videos/1/play").expect(200);
});

test("remplacer ou supprimer une vidéo supprime l'ancien fichier", async (t) => {
  const { as, config } = await startApp(t);
  const owner = await as("owner");
  const files = () => readdirSync(join(config.dataDir, "videos")).length;
  await send(owner, 1, sample).expect(200);
  assert.equal(files(), 5);
  await owner.delete("/api/videos/1").expect(204);
  assert.equal(files(), 4);
  await owner.get("/api/videos/1/play").expect(404);
  await (await as("member")).delete("/api/videos/3").expect(403);
});

test("une vue sur une chaîne privée demande le droit de regarder", async (t) => {
  const { as } = await startApp(t);
  await (await as("visitor")).post("/api/videos/3/views").send({ seconds: 5 }).expect(403);
  await (await as("member")).post("/api/videos/3/views").send({ seconds: 0 }).expect(400);
  await (await as("member")).post("/api/videos/3/views").send({ seconds: 5 }).expect(204);
});
