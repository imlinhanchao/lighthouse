// URL helpers for OAuth redirects and cleanup of temporary auth params.
export function locationParams() {
  try { return new URLSearchParams(window.location.search); } catch (_) { return new URLSearchParams(); }
}
export function stripUrlParams(shouldRemove) {
  try {
    const u = new URL(window.location.href);
    let changed = false;
    for (const key of Array.from(u.searchParams.keys())) {
      if (shouldRemove(key)) { u.searchParams.delete(key); changed = true; }
    }
    if (changed) window.history.replaceState(null, '', u.pathname + u.search + u.hash);
  } catch (_) {}
}
export function buildReturnUrl(extra) {
  let u;
  try { u = new URL(window.location.href); } catch (_) { return '/'; }
  for (const key of Array.from(u.searchParams.keys())) {
    if (key.startsWith('openid.') || key === 'redirect' || key === 'auth' || key === 'board') u.searchParams.delete(key);
  }
  if (extra) for (const key of Object.keys(extra)) u.searchParams.set(key, extra[key]);
  u.hash = '';
  return u.toString();
}
