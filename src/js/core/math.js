// Pure math and drawing helpers (no game state).
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = (arr) => arr[(Math.random() * arr.length) | 0];
export const mod = (v, m) => ((v % m) + m) % m;
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const angleTowards = (cur, target, t) => cur + wrapAngle(target - cur) * t;
export const fmt = (n) => Math.round(n).toLocaleString('en-US');
export function roundRect(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
export const prefersReduced = (() => {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (_) { return false; }
})();
