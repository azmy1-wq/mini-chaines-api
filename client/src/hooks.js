import { useCallback, useEffect, useState } from "react";
import { api } from "./api.js";

// Charge une adresse, et recharge quand elle change ou quand on appelle reload().
export function useApi(path) {
  const [state, setState] = useState({ data: null, error: null });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    // Si l'adresse change avant la réponse, l'ancienne réponse est ignorée.
    let current = true;
    api(path)
      .then((data) => current && setState({ data, error: null }))
      .catch((error) => current && setState({ data: null, error: error.message }));
    return () => {
      current = false;
    };
  }, [path, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { ...state, reload };
}

// Envoie un formulaire : garde l'erreur et bloque le double envoi.
export function useSubmit(action) {
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setError(null);
    try {
      await action(Object.fromEntries(new FormData(form)), form);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return { submit, error, busy };
}
