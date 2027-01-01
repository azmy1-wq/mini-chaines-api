// Tous les appels au serveur passent ici. Le navigateur envoie le cookie lui-même.
export async function api(path, { method = "GET", body, file } = {}) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: file
      ? { "Content-Type": "application/octet-stream" }
      : body && { "Content-Type": "application/json" },
    body: file ?? (body && JSON.stringify(body)),
  });
  if (res.status === 204) return null;
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}
