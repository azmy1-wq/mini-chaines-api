import { useEffect, useState } from "react";
import { api } from "./api.js";
import Channel from "./Channel.jsx";
import { useApi, useSubmit } from "./hooks.js";
import Login from "./Login.jsx";

// La chaîne ouverte est gardée dans l'adresse : #2. Le bouton Retour fonctionne.
const openedChannel = () => Number(location.hash.slice(1)) || null;

export default function App() {
  const session = useApi("/auth/me");
  const list = useApi("/channels");
  const [opened, setOpened] = useState(openedChannel);
  const [dialog, setDialog] = useState(null);

  useEffect(() => {
    const update = () => setOpened(openedChannel());
    addEventListener("hashchange", update);
    return () => removeEventListener("hashchange", update);
  }, []);

  function refresh() {
    session.reload();
    list.reload();
    setDialog(null);
  }

  async function logout() {
    await api("/auth/logout", { method: "POST" });
    location.hash = "";
    refresh();
  }

  const user = session.data;
  const channels = list.data ?? [];
  const channel = channels.find((c) => c.id === opened);

  return (
    <>
      <header className="bar">
        <a href="#" className="brand">Chaînes vidéo</a>
        {user ? (
          <div className="session">
            <span>{user.name}</span>
            <button className="quiet" onClick={logout}>Déconnexion</button>
          </div>
        ) : (
          <button onClick={() => setDialog("login")}>Connexion</button>
        )}
      </header>

      {dialog === "login" && <Login onDone={refresh} onClose={() => setDialog(null)} />}

      <main>
        {channel ? (
          <Channel key={`${channel.id}-${user?.id}`} channel={channel} onChange={list.reload} />
        ) : opened && list.data ? (
          <section className="empty">
            <h1>Cette chaîne n'est pas disponible</h1>
            <p>Elle est privée ou elle n'existe plus. Connectez-vous avec un compte membre.</p>
            <a href="#">Voir les chaînes</a>
          </section>
        ) : (
          <>
            <div className="title-row">
              <div>
                <h1>{user ? "Vos chaînes" : "Chaînes publiques"}</h1>
                <p>{user ? "Les chaînes publiques et celles où vous êtes membre." : "Connectez-vous pour voir vos chaînes privées."}</p>
              </div>
              {user && dialog !== "channel" && (
                <button onClick={() => setDialog("channel")}>Créer une chaîne</button>
              )}
            </div>
            {dialog === "channel" && <NewChannel onDone={refresh} onClose={() => setDialog(null)} />}
            {list.error && <p role="alert" className="error">{list.error}</p>}
            <ul className="channels">
              {channels.map((c) => (
                <li key={c.id}>
                  <a href={`#${c.id}`}>
                    <h2>{c.name}</h2>
                    <p>{c.description}</p>
                    <p className="meta">
                      {c.isPrivate ? "Privée" : "Publique"}, {c.videos} vidéo{c.videos > 1 ? "s" : ""}, par {c.isOwner ? "vous" : c.owner}
                    </p>
                  </a>
                </li>
              ))}
            </ul>
          </>
        )}
      </main>
    </>
  );
}

function NewChannel({ onDone, onClose }) {
  const { submit, error, busy } = useSubmit(async ({ name, description, isPrivate }) => {
    const channel = await api("/channels", {
      method: "POST",
      body: { name, description, isPrivate: isPrivate === "on" },
    });
    onDone();
    location.hash = channel.id;
  });
  return (
    <form className="panel" onSubmit={submit}>
      <label>Nom<input name="name" required maxLength={60} autoFocus /></label>
      <label>Description<input name="description" maxLength={300} /></label>
      <label className="check"><input type="checkbox" name="isPrivate" /> Chaîne privée</label>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="actions">
        <button disabled={busy}>Créer</button>
        <button type="button" className="quiet" onClick={onClose}>Annuler</button>
      </div>
    </form>
  );
}
