// Viewport layout, beam cache and ambient decorative layers.
import { world, runtime, game, aim, lantern, dock } from '../core/state.js';
import { canvas } from '../core/dom.js';
import { TAU, clamp, rand } from '../core/math.js';

// ---------- Layout ----------
function syncBeam() {
  world.beamC = Math.cos(game.beamAngle);
  world.beamS = Math.sin(game.beamAngle);
  world.beamRangeSq = world.beamRange * world.beamRange;
}

function resize() {
  const nw = Math.max(1, window.innerWidth);
  const nh = Math.max(1, window.innerHeight);
  const nd = Math.min(2, window.devicePixelRatio || 1);
  if (nw === world.W && nh === world.H && nd === world.DPR) return;
  runtime.pausedDirty = true;
  const oldW = world.W, oldH = world.H;
  world.W = nw; world.H = nh; world.DPR = nd;
  canvas.width = Math.round(world.W * world.DPR);
  canvas.height = Math.round(world.H * world.DPR);
  lantern.x = world.W * 0.5;
  lantern.y = world.H * 0.60;
  dock.x = world.W * 0.5;
  dock.y = world.H * 0.895;
  world.islandHalf = clamp(world.W * 0.17, 104, 215);
  world.beamRange = Math.hypot(world.W * 0.5, Math.max(lantern.y, world.H - lantern.y)) * 1.12;
  if (oldW > 0 && oldH > 0 && (oldW !== world.W || oldH !== world.H)) {
    const sx = world.W / oldW, sy = world.H / oldH, ss = Math.min(sx, sy);
    for (const s of game.ships) {
      s.x *= sx; s.y *= sy; s.len *= ss; s.wid *= ss; s.baseSpeed *= ss; s.guideSpeed *= ss;
    }
    for (const r of game.rocks) {
      r.x *= sx; r.y *= sy; r.r *= ss;
      for (const p of r.pts) { p.x *= ss; p.y *= ss; }
    }
    for (const p of game.particles) { p.x *= sx; p.y *= sy; p.vx *= ss; p.vy *= ss; p.size *= ss; }
    for (const r of game.rings) { r.x *= sx; r.y *= sy; r.r *= ss; r.vr *= ss; }
    for (const t of game.texts) { t.x *= sx; t.y *= sy; t.size *= ss; t.vy *= ss; }
    for (const w of game.wakes) { w.x *= sx; w.y *= sy; w.size *= ss; }
    aim.x *= sx; aim.y *= sy;
  }
  world.waves = makeWaves();
  world.rain = makeRain();
  world.clouds = makeClouds();
  syncBeam();
}

function makeWaves() {
  const list = [];
  const n = clamp(Math.round((world.W * world.H) / 16500), 34, 90);
  const scale = clamp(Math.min(world.W, world.H) / 760, 0.7, 1.15);
  for (let i = 0; i < n; i++) {
    list.push({
      x: Math.random() * world.W,
      y: rand(world.H * 0.035, world.H * 0.93),
      len: rand(14, 58) * scale,
      speed: rand(7, 22) * (Math.random() < 0.5 ? -1 : 1),
      phase: rand(0, TAU),
      amp: rand(1, 3.2) * scale,
      freq: rand(0.7, 1.4),
      alpha: rand(0.45, 1),
    });
  }
  return list;
}
function makeClouds() {
  const R = Math.max(world.W, world.H);
  return [
    { x: world.W * 0.16, y: world.H * 0.14, r: R * 0.34, speed: 5, alpha: 0.15, squash: 0.72 },
    { x: world.W * 0.82, y: world.H * 0.36, r: R * 0.4, speed: -4, alpha: 0.12, squash: 0.78 },
    { x: world.W * 0.45, y: world.H * 0.84, r: R * 0.3, speed: 3, alpha: 0.16, squash: 0.68 },
    { x: world.W * 0.06, y: world.H * 0.6, r: R * 0.26, speed: 4, alpha: 0.1, squash: 0.8 },
  ];
}
function makeRain() {
  const list = [];
  const n = clamp(Math.round((world.W * world.H) / 8600), 55, 165);
  for (let i = 0; i < n; i++) {
    list.push({
      x: Math.random() * (world.W + 240),
      y: Math.random() * (world.H + 200),
      len: rand(9, 21),
      speed: rand(640, 960),
      alpha: rand(0.045, 0.13),
      lw: rand(0.6, 1.15),
    });
  }
  return list;
}

export { syncBeam, resize, makeWaves, makeClouds, makeRain };
