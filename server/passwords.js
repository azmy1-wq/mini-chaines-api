// Les mots de passe sont hachés avec un sel. On ne peut pas les retrouver.
// scrypt est volontairement lent : la version asynchrone ne bloque pas les autres requêtes.
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const hash = promisify(scrypt);

export async function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${(await hash(password, salt, 32)).toString("hex")}`;
}

export async function checkPassword(password, stored) {
  const [salt, expected] = stored.split(":");
  return timingSafeEqual(Buffer.from(expected, "hex"), await hash(password, salt, 32));
}
