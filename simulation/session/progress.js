// Keep the selected name for the duration of a run. A profile switch in a
// different tab must not redirect a running simulation's saves.
export function createProgressStore(id, { legacyKey, storage, onError } = {}) {
  let key;
  let warned = false;
  const pending = new Map();
  const local = () => storage ?? globalThis.localStorage;
  function unavailable() {
    if (!warned) onError?.("Browser storage is unavailable. Progress lasts until you reload or leave this page.");
    warned = true;
  }
  return {
    select(username) {
      key = username ? "adat-gawai-progress-v1:" + id + ":" + username : null;
      if (!key || !legacyKey || pending.has(key)) return;
      try {
        const data = local().getItem(legacyKey);
        if (data !== null && local().getItem(key) === null) {
          // The older Oran and Serian slots predate per-player saves.
          local().setItem(key, data);
          local().removeItem(legacyKey);
        }
      } catch { unavailable(); }
    },
    read() {
      if (!key) return null;
      if (pending.has(key)) return JSON.parse(pending.get(key));
      try { return JSON.parse(local().getItem(key)); }
      catch (error) {
        if (!(error instanceof SyntaxError)) unavailable();
        return null;
      }
    },
    write(value) {
      if (!key) return;
      const data = JSON.stringify(value);
      try {
        if (value === null) local().removeItem(key);
        else local().setItem(key, data);
        pending.delete(key);
      } catch {
        pending.set(key, data);
        unavailable();
      }
    }
  };
}

// Papau and Panggah replay accepted decisions through their own rule engines.
// Save only the actions, never scene objects, DOM state or animation timers.
export function replayDecisions(actions, apply) {
  if (!Array.isArray(actions) || !actions.length || actions[0]?.type !== "BEGIN") return false;
  try {
    return actions.every(action => typeof action?.type === "string" && apply(action));
  } catch { return false; }
}
