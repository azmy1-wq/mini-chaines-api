// Une erreur prévue : son code HTTP et un message pour l'utilisateur.
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Lit un texte obligatoire dans le corps de la requête.
export function readText(value, name, max = 100) {
  if (typeof value !== "string" || !value.trim()) throw new HttpError(400, `${name} est obligatoire`);
  if (value.trim().length > max) throw new HttpError(400, `${name} : ${max} caractères au maximum`);
  return value.trim();
}

// Lit un nombre entier compris entre deux limites.
export function readInteger(value, name, min, max) {
  const number = Number(value);
  if (value === null || value === "" || !Number.isInteger(number) || number < min || number > max) {
    throw new HttpError(400, `${name} doit être un entier entre ${min} et ${max}`);
  }
  return number;
}
