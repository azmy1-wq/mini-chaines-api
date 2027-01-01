import { time } from "./Channel.jsx";
import { useApi } from "./hooks.js";

// Les sept derniers jours, y compris ceux sans aucune vue.
function lastDays(days) {
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(Date.now() - (6 - i) * 86400000);
    const day = date.toISOString().slice(0, 10);
    return {
      day,
      label: date.toLocaleDateString("fr", { weekday: "short", timeZone: "UTC" }),
      views: days.find((d) => d.day === day)?.views ?? 0,
    };
  });
}

export default function Stats({ channel }) {
  const { data, error } = useApi(`/channels/${channel.id}/stats`);
  if (error) return <p role="alert" className="error">{error}</p>;
  if (!data) return null;
  const week = lastDays(data.days);
  const highest = Math.max(1, ...week.map((d) => d.views));

  return (
    <>
      <dl className="totals">
        <div><dt>Vues</dt><dd>{data.views}</dd></div>
        <div><dt>Temps regardé</dt><dd>{time(data.seconds)}</dd></div>
        <div><dt>Durée moyenne par vue</dt><dd>{data.views ? time(Math.round(data.seconds / data.views)) : "0:00"}</dd></div>
      </dl>
      <h2>Vues des sept derniers jours</h2>
      <ol className="chart">
        {week.map((d) => (
          <li key={d.day}>
            <span>{d.views}</span>
            <i style={{ height: `${(d.views / highest) * 120}px` }} />
            <small>{d.label}</small>
          </li>
        ))}
      </ol>
      <h2>Par vidéo</h2>
      <table>
        <thead><tr><th>Titre</th><th>Vues</th><th>Temps regardé</th></tr></thead>
        <tbody>
          {data.videos.map((v) => (
            <tr key={v.id}><td>{v.title}</td><td>{v.views}</td><td>{time(v.seconds)}</td></tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
