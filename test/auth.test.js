import assert from "node:assert/strict";
import { test } from "node:test";
import { startApp } from "./helpers.js";

const account = { name: "Amine", email: "amine@example.com", password: "motdepasse" };

test("inscription : la session est ouverte et le mot de passe n'est jamais renvoyé", async (t) => {
  const { as, db } = await startApp(t);
  const agent = await as();
  const res = await agent.post("/api/auth/register").send(account).expect(201);
  assert.match(res.headers["set-cookie"][0], /HttpOnly; SameSite=Strict/);
  assert.deepEqual(Object.keys(res.body), ["id", "name", "email"]);
  assert.equal((await agent.get("/api/auth/me")).body.name, "Amine");
  const saved = db.prepare("SELECT password FROM users WHERE email = ?").get(account.email);
  assert.ok(!saved.password.includes(account.password));
});

test("inscription : un e-mail déjà pris renvoie 409, une saisie fausse renvoie 400", async (t) => {
  const { as } = await startApp(t);
  const agent = await as();
  await agent.post("/api/auth/register").send({ ...account, email: "OWNER@example.com" }).expect(409);
  await agent.post("/api/auth/register").send({ ...account, password: "court" }).expect(400);
  await agent.post("/api/auth/register").send({ ...account, email: "faux" }).expect(400);
  await agent.post("/api/auth/register").expect(400);
});

test("connexion : même message si le compte n'existe pas ou si le mot de passe est faux", async (t) => {
  const { as } = await startApp(t);
  const agent = await as();
  const wrong = await agent.post("/api/auth/login").send({ email: "owner@example.com", password: "faux" }).expect(401);
  const unknown = await agent.post("/api/auth/login").send({ email: "rien@example.com", password: "faux" }).expect(401);
  assert.equal(wrong.body.error, unknown.body.error);
});

test("connexion : trop d'échecs renvoient 429", async (t) => {
  const { as } = await startApp(t, { LOGIN_ATTEMPTS: "2" });
  const agent = await as();
  const attempt = { email: "owner@example.com", password: "faux" };
  await agent.post("/api/auth/login").send(attempt).expect(401);
  await agent.post("/api/auth/login").send(attempt).expect(401);
  await agent.post("/api/auth/login").send(attempt).expect(429);
});

test("déconnexion et faux jeton : le visiteur redevient anonyme", async (t) => {
  const { as } = await startApp(t);
  const agent = await as("owner");
  await agent.post("/api/auth/logout").expect(204);
  assert.equal((await agent.get("/api/auth/me")).body, null);
  const other = await as();
  assert.equal((await other.get("/api/auth/me").set("Cookie", "session=faux")).body, null);
});
