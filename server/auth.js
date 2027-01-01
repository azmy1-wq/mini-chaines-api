// Inscription, connexion et session.
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import jwt from "jsonwebtoken";
import { HttpError, readText } from "./errors.js";
import { checkPassword, hashPassword } from "./passwords.js";

const COOKIE = "session";
const HOURS = 8;

// Middleware : reconnaît l'utilisateur grâce au cookie. Sans cookie valable, il est anonyme.
export function readUser(db, secret) {
  const find = db.prepare("SELECT id, name, email FROM users WHERE id = ?");
  return (req, res, next) => {
    const token = req.headers.cookie?.match(/(?:^|; )session=([^;]+)/)?.[1];
    try {
      if (token) req.user = find.get(Number(jwt.verify(token, secret, { algorithms: ["HS256"] }).sub));
    } catch {
      // Jeton faux ou expiré : le visiteur reste anonyme.
    }
    next();
  };
}

// Middleware : refuse les visiteurs anonymes.
export function requireUser(req, res, next) {
  if (!req.user) throw new HttpError(401, "Connexion obligatoire");
  next();
}

export function authRoutes(db, config) {
  const router = Router();
  const cookie = { httpOnly: true, sameSite: "strict", secure: config.secureCookie };

  // Après trop d'échecs, la même adresse doit attendre quinze minutes.
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: config.loginAttempts,
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => res.status(429).json({ error: "Trop d'essais. Réessayez dans 15 minutes." }),
  });

  // Le cookie HttpOnly est invisible pour le JavaScript de la page.
  function openSession(res, user) {
    const token = jwt.sign({}, config.secret, { subject: String(user.id), expiresIn: `${HOURS}h` });
    res.cookie(COOKIE, token, { ...cookie, maxAge: HOURS * 3600 * 1000 });
    return { id: user.id, name: user.name, email: user.email };
  }

  router.post("/register", limiter, async (req, res) => {
    const name = readText(req.body?.name, "Le nom", 60);
    const email = readText(req.body?.email, "L'e-mail", 200).toLowerCase();
    const password = req.body?.password;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, "L'e-mail n'est pas valable");
    if (typeof password !== "string" || password.length < 8 || password.length > 200) {
      throw new HttpError(400, "Le mot de passe doit avoir au moins 8 caractères");
    }
    const hashed = await hashPassword(password);
    if (db.prepare("SELECT 1 FROM users WHERE email = ?").get(email)) {
      throw new HttpError(409, "Cet e-mail est déjà utilisé");
    }
    const { lastInsertRowid } = db
      .prepare("INSERT INTO users (name, email, password) VALUES (?, ?, ?)")
      .run(name, email, hashed);
    res.status(201).json(openSession(res, { id: Number(lastInsertRowid), name, email }));
  });

  // Vérifié quand le compte n'existe pas, pour que les deux cas durent le même temps.
  const unusedHash = hashPassword("compte inexistant");

  router.post("/login", limiter, async (req, res) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== "string" || typeof password !== "string") {
      throw new HttpError(400, "L'e-mail et le mot de passe sont obligatoires");
    }
    const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email.trim().toLowerCase());
    const valid = await checkPassword(password, user?.password ?? (await unusedHash));
    if (!user || !valid) throw new HttpError(401, "E-mail ou mot de passe incorrect");
    res.json(openSession(res, user));
  });

  router.post("/logout", (req, res) => res.clearCookie(COOKIE, cookie).status(204).end());

  router.get("/me", (req, res) => res.json(req.user ?? null));

  return router;
}
