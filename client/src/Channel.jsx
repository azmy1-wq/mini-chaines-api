import { useState } from "react";
import { api } from "./api.js";
import { useApi } from "./hooks.js";
import Members from "./Members.jsx";
import Player from "./Player.jsx";
import Stats from "./Stats.jsx";
import Upload from "./Upload.jsx";

const PAGE = 6;
export const time = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export default function Channel({ channel, onChange }) {
  const [tab, setTab] = useState("videos");
  const tabs = [["videos", "Vidéos"], ["members", "Membres"], ["stats", "Statistiques"]];

  async function remove() {
    if (!confirm(`Supprimer la chaîne « ${channel.name} » et toutes ses vidéos ?`)) return;
    await api(`/channels/${channel.id}`, { method: "DELETE" });
    location.hash = "";
    onChange();
  }

  return (
    <>
      <a href="#" className="back">Toutes les chaînes</a>
      <div className="title-row">
        <div>
          <h1>{channel.name}</h1>
          <p>{channel.description}</p>
        </div>
        {channel.isOwner && <button className="quiet" onClick={remove}>Supprimer la chaîne</button>}
      </div>
      {channel.isOwner && (
        <nav className="tabs">
          {tabs.map(([id, label]) => (
            <button key={id} aria-current={tab === id ? "page" : undefined} onClick={() => setTab(id)}>{label}</button>
          ))}
        </nav>
      )}
      {tab === "videos" && <Videos channel={channel} onChange={onChange} />}
      {tab === "members" && <Members channel={channel} />}
      {tab === "stats" && <Stats channel={channel} />}
    </>
  );
}

function Videos({ channel, onChange }) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [playing, setPlaying] = useState(null);
  const query = new URLSearchParams({ search, page, limit: PAGE });
  const { data, error, reload } = useApi(`/channels/${channel.id}/videos?${query}`);

  function refresh() {
    reload();
    onChange();
  }

  async function remove(video) {
    if (!confirm(`Supprimer « ${video.title} » ?`)) return;
    await api(`/videos/${video.id}`, { method: "DELETE" });
    if (playing?.id === video.id) setPlaying(null);
    setPage(1);
    refresh();
  }

  if (error) return <p role="alert" className="error">{error}</p>;
  const pages = Math.ceil((data?.total ?? 0) / PAGE);

  return (
    <>
      {playing && <Player key={playing.id} video={playing} onViewed={reload} />}
      {channel.isOwner && <Upload channel={channel} onDone={refresh} />}
      <input
        type="search"
        className="search"
        placeholder="Chercher un titre"
        aria-label="Chercher un titre"
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setPage(1);
        }}
      />
      {data?.total === 0 && <p className="empty">{search ? "Aucun titre ne correspond." : "Aucune vidéo pour le moment."}</p>}
      <ul className="videos">
        {data?.videos.map((video) => (
          <li key={video.id} className={playing?.id === video.id ? "on" : ""}>
            <button className="play" disabled={!video.ready} onClick={() => setPlaying(video)}>
              <span className="mark" aria-hidden="true" />
              <span>
                <b>{video.title}</b>
                <small>{video.ready ? `${time(video.duration)}, ${video.views} vue${video.views > 1 ? "s" : ""}` : "Fichier non envoyé"}</small>
              </span>
            </button>
            {channel.isOwner && <button className="quiet" aria-label={`Supprimer ${video.title}`} onClick={() => remove(video)}>Supprimer</button>}
          </li>
        ))}
      </ul>
      {pages > 1 && (
        <div className="pages">
          <button className="quiet" disabled={page === 1} onClick={() => setPage(page - 1)}>Précédent</button>
          <span>Page {page} sur {pages}</span>
          <button className="quiet" disabled={page === pages} onClick={() => setPage(page + 1)}>Suivant</button>
        </div>
      )}
    </>
  );
}
