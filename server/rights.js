// Les règles d'accès, utilisées par toutes les routes.
import { HttpError } from "./errors.js";

export function createRights(db) {
  const channelById = db.prepare("SELECT * FROM channels WHERE id = ?");
  const videoById = db.prepare("SELECT * FROM videos WHERE id = ?");
  const member = db.prepare("SELECT 1 FROM members WHERE channel_id = ? AND user_id = ?");

  // Charge la chaîne, directement ou à partir de la vidéo. 404 si elle n'existe pas.
  function load(req, res, next) {
    const id = Number(req.params.id) || 0;
    if (req.baseUrl.endsWith("/videos")) {
      req.video = videoById.get(id);
      if (!req.video) throw new HttpError(404, "Vidéo introuvable");
    }
    req.channel = channelById.get(req.video?.channel_id ?? id);
    if (!req.channel) throw new HttpError(404, "Chaîne introuvable");
    next();
  }

  // Chaîne publique : tout le monde. Chaîne privée : le propriétaire et les membres.
  function canWatch(req, res, next) {
    const { channel, user } = req;
    if (!channel.is_private) return next();
    if (!user) throw new HttpError(401, "Connexion obligatoire");
    if (channel.owner_id !== user.id && !member.get(channel.id, user.id)) {
      throw new HttpError(403, "Chaîne privée : accès refusé");
    }
    next();
  }

  function isOwner(req, res, next) {
    if (!req.user) throw new HttpError(401, "Connexion obligatoire");
    if (req.channel.owner_id !== req.user.id) {
      throw new HttpError(403, "Réservé au propriétaire de la chaîne");
    }
    next();
  }

  return { canWatch: [load, canWatch], isOwner: [load, isOwner] };
}
