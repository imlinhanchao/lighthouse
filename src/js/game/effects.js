// Rings, floating text and particle/effect updates.
import { game, dock } from '../core/state.js';

// ---------- Effects helpers ----------
function addRing(x, y, r, vr, life, color, width) {
  game.rings.push({ x, y, r, vr, life, maxLife: life, color, width: width || 2 });
}
function addText(x, y, text, color, size) {
  for (let pass = 0; pass < 4; pass++) {
    const clash = game.texts.find((t) => Math.abs(t.x - x) < 76 && Math.abs(t.y - y) < 26);
    if (!clash) break;
    y = clash.y - 26;
  }
  y = Math.max(y, 86);
  game.texts.push({ x, y, text, color, size, life: 1.25, maxLife: 1.25, vy: -42 });
}

function updateEffects(dt) {
  for (let i = game.wakes.length - 1; i >= 0; i--) {
    const w = game.wakes[i];
    w.life -= dt;
    if (w.life <= 0) { game.wakes.splice(i, 1); continue; }
    w.x += w.vx * dt; w.y += w.vy * dt; w.size += dt * 5;
  }
  for (let i = game.particles.length - 1; i >= 0; i--) {
    const p = game.particles[i];
    p.life -= dt;
    if (p.life <= 0) { game.particles.splice(i, 1); continue; }
    if (p.kind === 'homing') {
      const dx = dock.x - p.x, dy = dock.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < 26) { p.life = Math.min(p.life, 0.04); }
      else {
        p.vx += (dx / d) * 1500 * dt; p.vy += (dy / d) * 1500 * dt;
        const sp = Math.hypot(p.vx, p.vy), mx = p.maxSpeed || 620;
        if (sp > mx) { p.vx *= mx / sp; p.vy *= mx / sp; }
      }
    } else {
      p.vy += (p.gravity || 0) * dt;
      const dragF = Math.exp(-(p.drag || 0) * dt);
      p.vx *= dragF; p.vy *= dragF;
    }
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.rot = (p.rot || 0) + (p.vr || 0) * dt;
  }
  for (let i = game.rings.length - 1; i >= 0; i--) {
    const r = game.rings[i];
    r.life -= dt;
    if (r.life <= 0) { game.rings.splice(i, 1); continue; }
    r.r += r.vr * dt;
  }
  for (let i = game.texts.length - 1; i >= 0; i--) {
    const t = game.texts[i];
    t.life -= dt;
    if (t.life <= 0) { game.texts.splice(i, 1); continue; }
    t.y += t.vy * dt; t.vy *= Math.exp(-1.5 * dt);
  }
  game.shake = Math.max(0, game.shake - dt * 1.95);
  game.redFlash = Math.max(0, game.redFlash - dt * 2.7);
  game.lampPulse = Math.max(0, game.lampPulse - dt * 1.9);
  game.lightning = Math.max(0, game.lightning - dt * 2.7);
}

export { addRing, addText, updateEffects };
