import { api } from "./api.js";
import { useSubmit } from "./hooks.js";

// Le navigateur lit la durée dans le fichier, sans l'envoyer.
function readDuration(file) {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    const url = URL.createObjectURL(file);
    const finish = (action, value) => {
      URL.revokeObjectURL(url);
      action(value);
    };
    video.preload = "metadata";
    video.onloadedmetadata = () =>
      Number.isFinite(video.duration)
        ? finish(resolve, Math.max(1, Math.round(video.duration)))
        : finish(reject, new Error("La durée de cette vidéo est illisible"));
    video.onerror = () => finish(reject, new Error("Ce fichier n'est pas une vidéo lisible"));
    video.src = url;
  });
}

export default function Upload({ channel, onDone }) {
  const { submit, error, busy } = useSubmit(async ({ title, file }, form) => {
    const duration = await readDuration(file);
    const video = await api(`/channels/${channel.id}/videos`, { method: "POST", body: { title, duration } });
    try {
      await api(`/videos/${video.id}/file`, { method: "PUT", file });
    } catch (e) {
      // Sans fichier, la fiche ne sert à rien.
      await api(`/videos/${video.id}`, { method: "DELETE" });
      throw e;
    }
    form.reset();
    onDone();
  });
  return (
    <form className="panel row" onSubmit={submit}>
      <label>Titre<input name="title" required maxLength={120} /></label>
      <label>Fichier MP4 ou WebM<input name="file" type="file" accept="video/mp4,video/webm" required /></label>
      <button disabled={busy}>{busy ? "Envoi en cours" : "Ajouter la vidéo"}</button>
      {error && <p role="alert" className="error">{error}</p>}
    </form>
  );
}
