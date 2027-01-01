// Les liens de lecture signés : ils marchent quinze minutes, pour une seule vidéo.
// Une signature évite de garder les liens en base : changer l'adresse la rend fausse.
import { createHmac, timingSafeEqual } from "node:crypto";

const MINUTES = 15;

function sign(secret, videoId, expires) {
  return createHmac("sha256", secret).update(`lecture:${videoId}:${expires}`).digest("base64url");
}

export function createLink(secret, videoId, now = Date.now()) {
  const expires = Math.floor(now / 1000) + MINUTES * 60;
  return `/api/stream/${videoId}?expires=${expires}&signature=${sign(secret, videoId, expires)}`;
}

export function isValidLink(secret, videoId, { expires, signature }, now = Date.now()) {
  if (typeof signature !== "string" || !(Number(expires) > now / 1000)) return false;
  const expected = Buffer.from(sign(secret, videoId, expires));
  const received = Buffer.from(signature);
  return received.length === expected.length && timingSafeEqual(received, expected);
}
