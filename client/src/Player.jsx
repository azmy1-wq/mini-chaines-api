import { useEffect, useRef } from "react";
import { useApi } from "./hooks.js";

// Demande un lien de lecture, puis compte les secondes vraiment regardées.
export default function Player({ video, onViewed }) {
  const { data, error } = useApi(`/videos/${video.id}/play`);
  const watched = useRef(0);
  const last = useRef(0);

  function count(event) {
    const now = event.currentTarget.currentTime;
    const step = now - last.current;
    // Un grand écart veut dire que la personne a avancé dans la vidéo.
    if (step > 0 && step < 1.5) watched.current += step;
    last.current = now;
  }

  // Une seule vue est envoyée, à la fermeture du lecteur ou à la fin de la vidéo.
  function send() {
    const seconds = Math.round(watched.current);
    if (seconds < 1) return;
    watched.current = 0;
    fetch(`/api/videos/${video.id}/views`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ seconds }),
      keepalive: true,
    }).then(onViewed, () => {});
  }

  useEffect(() => send, []);

  if (error) return <p role="alert" className="error">{error}</p>;
  return (
    <section className="player">
      {data && <video src={data.url} controls autoPlay playsInline onTimeUpdate={count} onEnded={send} />}
      <h2>{video.title}</h2>
    </section>
  );
}
