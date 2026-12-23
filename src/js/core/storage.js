// Safe localStorage wrapper: private mode / file:// failures degrade silently.
export function readStore(key, fallback) {
  try { const v = localStorage.getItem(key); return v == null ? fallback : v; } catch (_) { return fallback; }
}
export function writeStore(key, value) {
  try { localStorage.setItem(key, String(value)); } catch (_) { /* private mode or file:// */ }
}
