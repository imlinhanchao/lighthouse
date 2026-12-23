// Rock generation for each run.
import { world, lantern, dock } from '../core/state.js';
import { TAU, clamp, rand } from '../core/math.js';

// ---------- Rocks ----------
function makeRock(x, y, r) {
  const pts = [];
  const n = 10;
  const start = rand(0, TAU);
  for (let i = 0; i < n; i++) {
    const a = start + (i / n) * TAU + rand(-0.13, 0.13);
    const rr = r * rand(0.8, 1.05);
    pts.push({ x: Math.cos(a) * rr, y: Math.sin(a) * rr * 0.9 });
  }
  return { x, y, r, pts, seed: rand(0, 10) };
}
function makeRocks() {
  const rocks = [];
  const count = clamp(Math.round((world.W * world.H) / 92000), 8, 14);
  const scale = clamp(Math.min(world.W, world.H) / 780, 0.6, 1.12);
  const corridor = clamp(world.W * 0.2, 60, 170);
  const topLimit = Math.max(lantern.y * 0.2, world.H * 0.06);
  const bottomLimit = Math.min(dock.y - 130, world.H * 0.82);
  for (let i = 0; i < count; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    let placed = false;
    for (let attempt = 0; attempt < 120 && !placed; attempt++) {
      const r = rand(18, 35) * scale * (Math.random() < 0.18 ? 1.18 : 1);
      let xMin, xMax;
      if (side < 0) { xMin = r + 24; xMax = lantern.x - corridor - r - 14; }
      else { xMin = lantern.x + corridor + r + 14; xMax = world.W - r - 24; }
      if (xMax - xMin < 10) continue;
      const x = rand(xMin, xMax);
      const y = rand(Math.max(topLimit, r + 24), Math.max(bottomLimit, r + 30));
      if (Math.hypot(x - dock.x, y - dock.y) < 150 + r) continue;
      if (Math.hypot(x - lantern.x, y - lantern.y) < 150 + r) continue;
      let ok = true;
      for (const o of rocks) {
        if (Math.hypot(x - o.x, y - o.y) < (r + o.r) * 1.36 + 8) { ok = false; break; }
      }
      if (!ok) continue;
      rocks.push(makeRock(x, y, r));
      placed = true;
    }
  }
  rocks.sort((a, b) => a.y - b.y);
  return rocks;
}

export { makeRock, makeRocks };
