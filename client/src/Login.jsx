import { useEffect, useRef, useState } from "react";
import { api } from "./api.js";
import { useSubmit } from "./hooks.js";

export default function Login({ onDone, onClose }) {
  const [isNew, setIsNew] = useState(false);
  const dialog = useRef(null);
  const { submit, error, busy } = useSubmit(async (fields) => {
    await api(isNew ? "/auth/register" : "/auth/login", { method: "POST", body: fields });
    onDone();
  });

  // showModal garde le clavier dans la fenêtre et ferme avec Échap.
  useEffect(() => dialog.current.showModal(), []);

  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="login-title">
      <form onSubmit={submit}>
        <h2 id="login-title">{isNew ? "Créer un compte" : "Connexion"}</h2>
        {isNew && <label>Nom<input name="name" required maxLength={60} autoComplete="name" /></label>}
        <label>E-mail<input name="email" type="email" required autoComplete="email" /></label>
        <label>
          Mot de passe
          <input name="password" type="password" required minLength={isNew ? 8 : undefined} autoComplete={isNew ? "new-password" : "current-password"} />
        </label>
        {error && <p role="alert" className="error">{error}</p>}
        <div className="actions">
          <button disabled={busy}>{isNew ? "Créer le compte" : "Se connecter"}</button>
          <button type="button" className="quiet" onClick={onClose}>Annuler</button>
        </div>
        <button type="button" className="link" onClick={() => setIsNew(!isNew)}>
          {isNew ? "J'ai déjà un compte" : "Créer un compte"}
        </button>
      </form>
    </dialog>
  );
}
