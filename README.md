# Chaînes vidéo

Une plateforme de chaînes vidéo, publiques ou privées. Le propriétaire envoie ses vidéos, choisit qui peut les regarder et suit les vues. Le serveur est en Node.js avec Express, l'interface en React.

![Une vidéo en lecture dans une chaîne privée](docs/lecture.png)

## Démarrer

Il faut [Node.js](https://nodejs.org) 22.13 ou plus récent.

```bash
npm install
npm run demo
```

Ouvrir <http://localhost:3000>. Trois comptes d'exemple existent, avec le mot de passe `demo1234` :

| Compte | Ce qu'il voit |
|---|---|
| `owner@example.com` | Propriétaire des deux chaînes : envoi, membres, statistiques |
| `member@example.com` | Membre de la chaîne privée : il regarde les vidéos |
| `visitor@example.com` | Il voit seulement la chaîne publique |

Avec Docker : `docker compose up --build`.

## Fonctionnalités

- **Comptes :** inscription, connexion, limite après trop d'échecs
- **Chaînes :** publiques ou privées, avec une liste de membres
- **Vidéos :** envoi MP4 ou WebM, lecture, recherche par titre, pagination
- **Statistiques :** vues, temps regardé, sept derniers jours

![Statistiques d'une chaîne](docs/statistiques.png)

## Comment une vidéo privée est protégée

```mermaid
sequenceDiagram
  participant N as Navigateur
  participant S as Serveur
  N->>S: GET /api/videos/3/play (cookie de session)
  S->>S: Propriétaire ou membre ?
  alt non
    S-->>N: 401 ou 403
  else oui
    S-->>N: Lien signé, valable 15 minutes
    N->>S: GET /api/stream/3?expires=…&signature=…
    S->>S: Signature correcte et non expirée ?
    S-->>N: 206, seulement la partie demandée
  end
```

Le lien ne marche que pour une vidéo et pendant quinze minutes. Pendant ce temps, une personne qui reçoit le lien peut l'ouvrir : c'est la limite de cette méthode.

## API

| Route | Accès |
|---|---|
| `POST /api/auth/register`, `/login`, `/logout` · `GET /api/auth/me` | Tous |
| `GET /api/channels` | Tous : chacun voit ses chaînes et les chaînes publiques |
| `POST /api/channels` | Connecté |
| `DELETE /api/channels/:id` | Propriétaire |
| `GET /api/channels/:id/videos?search=&page=&limit=` | Droit de regarder |
| `POST /api/channels/:id/videos` | Propriétaire |
| `GET`, `POST /api/channels/:id/members` · `DELETE …/members/:userId` | Propriétaire |
| `GET /api/channels/:id/stats` | Propriétaire |
| `PUT /api/videos/:id/file` · `DELETE /api/videos/:id` | Propriétaire |
| `GET /api/videos/:id/play` · `POST /api/videos/:id/views` | Droit de regarder |
| `GET /api/stream/:id` | Lien signé |

Les erreurs ont toujours la même forme : `{ "error": "message" }`.

## Choix techniques

| Sujet | Choix | Raison |
|---|---|---|
| Session | JWT dans un cookie `HttpOnly` et `SameSite=Strict` | Le JavaScript de la page ne peut pas le lire, et un autre site ne peut pas l'utiliser |
| Mots de passe | scrypt avec sel, version asynchrone | Lent pour un attaquant, sans bloquer les autres requêtes |
| Envoi d'une vidéo | Flux (stream) vers le disque | La mémoire ne dépend pas de la taille du fichier |
| Format | Lecture des premiers octets | Le nom et le type annoncés peuvent être faux |
| Base | SQLite, intégrée à Node.js | Rien à installer. Le module est encore expérimental, d'où un avertissement au démarrage |

## Tests

```bash
npm test
```

22 tests vérifient les droits de chaque rôle, les liens modifiés ou expirés, les faux fichiers, les fichiers trop lourds, la pagination, les statistiques et une tentative d'injection SQL.

## Organisation

| Dossier | Contenu |
|---|---|
| `server/` | `app.js` assemble, `auth.js` connecte, `rights.js` décide des droits, `channels.js` et `videos.js` portent les routes, `links.js` signe les liens, `storage.js` range les fichiers |
| `client/src/` | Un fichier par écran, `api.js` pour les appels, `hooks.js` pour le chargement et les formulaires |
| `test/` | Un fichier par domaine |

Pour développer, lancer `npm run dev:server` et `npm run dev:client` dans deux terminaux, puis ouvrir <http://localhost:5173>.

## Limites et suite

- Une vidéo garde son format d'origine. La suite serait une conversion en plusieurs qualités (HLS) par un programme séparé.
- Les fichiers sont sur le disque du serveur. À grande échelle, ils iraient dans un stockage comme Amazon S3, derrière un CDN.
- Il n'y a pas de diffusion en direct, ni de mot de passe oublié.
