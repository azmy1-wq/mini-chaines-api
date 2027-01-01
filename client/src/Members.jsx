import { api } from "./api.js";
import { useApi, useSubmit } from "./hooks.js";

export default function Members({ channel }) {
  const path = `/channels/${channel.id}/members`;
  const { data, error: loadError, reload } = useApi(path);
  const { submit, error, busy } = useSubmit(async ({ email }, form) => {
    await api(path, { method: "POST", body: { email } });
    form.reset();
    reload();
  });

  async function remove(member) {
    await api(`${path}/${member.id}`, { method: "DELETE" });
    reload();
  }

  return (
    <>
      <p className="note">
        {channel.isPrivate ? "Seuls vous et ces membres voyez la chaîne." : "La chaîne est publique : tout le monde peut la voir."}
      </p>
      <form className="panel row" onSubmit={submit}>
        <label>E-mail du compte<input name="email" type="email" required /></label>
        <button disabled={busy}>Ajouter</button>
        {error && <p role="alert" className="error">{error}</p>}
      </form>
      {loadError && <p role="alert" className="error">{loadError}</p>}
      {data?.length === 0 && <p className="empty">Aucun membre pour le moment.</p>}
      <ul className="members">
        {data?.map((member) => (
          <li key={member.id}>
            <span><b>{member.name}</b><small>{member.email}</small></span>
            <button className="quiet" aria-label={`Retirer ${member.name}`} onClick={() => remove(member)}>Retirer</button>
          </li>
        ))}
      </ul>
    </>
  );
}
