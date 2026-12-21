// Small wrapper around localStorage. Everything the app remembers stays on the user's own device.
// localStorage can throw (private browsing, storage full), so every call is guarded.

export function load(key) {
  try {
    const v = localStorage.getItem(key);
    return v == null ? null : JSON.parse(v);
  } catch {
    return null;
  }
}

export function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore: the app still works, it just won't remember */
  }
}

export function remove(key) {
  try {
    localStorage.removeItem(key);
  } catch {}
}
