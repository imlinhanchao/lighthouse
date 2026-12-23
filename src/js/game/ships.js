// Ship spawning and per-frame movement / collision logic.
import { world, runtime, game, dock, lantern } from '../core/state.js';
import { TAU, clamp, rand, wrapAngle } from '../core/math.js';
import { isInBeam } from './beam.js';

// ---------- Ships ----------
function spawnShip(isDemo) {
  const ss = clamp(Math.min(world.W, world.H) / 760, 0.8, 1.3);
  const diff = isDemo ? 0 : game.rescued;
  const isGalleon = !isDemo && diff >= 5 && Math.random() < 0.28;
  let sx, sy, wx, wy;
  const roll = Math.random();
  if (roll < 0.56) {
    sx = rand(0.06 * world.W, 0.94 * world.W); sy = -48;
    wx = clamp(sx + rand(-0.36 * world.W, 0.36 * world.W), 0.06 * world.W, 0.94 * world.W);
    wy = rand(0.14 * world.H, 0.52 * world.H);
  } else if (roll < 0.78) {
    sx = -48; sy = rand(0.08 * world.H, 0.52 * world.H);
    wx = rand(0.22 * world.W, 0.72 * world.W);
    wy = clamp(sy + rand(-0.12 * world.H, 0.24 * world.H), 0.08 * world.H, 0.58 * world.H);
  } else {
    sx = world.W + 48; sy = rand(0.08 * world.H, 0.52 * world.H);
    wx = rand(0.28 * world.W, 0.78 * world.W);
    wy = clamp(sy + rand(-0.12 * world.H, 0.24 * world.H), 0.08 * world.H, 0.58 * world.H);
  }
  const angle = Math.atan2(wy - sy, wx - sx);
  const s = {
    id: game.nextId++, demo: !!isDemo, type: isGalleon ? 'galleon' : 'skiff',
    x: sx, y: sy, angle, speed: 0, baseSpeed: 0, guideSpeed: 0, turnRate: 1,
    seed: rand(0, TAU), entered: false, dead: false, lit: false, wakeTimer: rand(0, 0.08),
    len: 0, wid: 0, points: 100, age: 0,
  };
  if (isGalleon) {
    s.len = clamp(Math.min(world.W, world.H) * 0.105, 56, 82);
    s.wid = s.len * 0.37;
    s.baseSpeed = rand(29, 35) * ss + Math.min(7, diff * 0.18);
    s.guideSpeed = 86 * ss;
    s.turnRate = 1.34;
    s.points = 250;
  } else {
    s.len = clamp(Math.min(world.W, world.H) * 0.064, 34, 49);
    s.wid = s.len * 0.34;
    s.baseSpeed = rand(42, 52) * ss + Math.min(12, diff * 0.32);
    s.guideSpeed = rand(132, 148) * ss;
    s.turnRate = rand(2.9, 3.4);
    s.points = 100;
  }
  if (isDemo) {
    s.baseSpeed = rand(26, 38) * ss;
    s.guideSpeed = s.baseSpeed;
    s.turnRate = 1.6;
    s.points = 0;
  }
  s.speed = s.baseSpeed;
  game.ships.push(s);
  if (!isDemo) {
    game.rings.push({ x: clamp(sx, 12, world.W - 12), y: clamp(sy, 12, world.H - 12), r: 2, vr: 26, life: 0.55, maxLife: 0.55, color: '160,215,220', width: 1 });
  }
  return s;
}

// Moves a ship. Returns null, or for live runs an event:
// {type:'saved'} | {type:'wreck', rock} | {type:'lost'}
function stepShip(s, dt, isDemo) {
  const lit = isInBeam(s.x, s.y, s.wid * 0.3);
  s.lit = lit;
  const guided = lit && !isDemo;
  if (guided) {
    let want = Math.atan2(dock.y - s.y, dock.x - s.x);
    // In the light the crew can see: bend the course around any rock lying ahead.
    let bend = 0;
    for (const r of game.rocks) {
      const rx = r.x - s.x, ry = r.y - s.y;
      const d = Math.hypot(rx, ry) || 1;
      const clear = r.r + 22 + s.len * 0.52;
      if (d < clear + 54) {
        const rel = wrapAngle(Math.atan2(ry, rx) - want);
        if (Math.abs(rel) < 1.3) {
          const w = (1 - d / (clear + 54)) * 0.98;
          const side = rel >= 0 ? -1 : 1;
          if (Math.abs(w) > Math.abs(bend)) bend = side * w;
        }
      }
    }
    want = wrapAngle(want + bend);
    const maxTurn = s.turnRate * dt;
    s.angle += clamp(wrapAngle(want - s.angle), -maxTurn, maxTurn);
    s.speed += (s.guideSpeed - s.speed) * Math.min(1, dt * 1.9);
  } else {
    s.speed += (s.baseSpeed - s.speed) * Math.min(1, dt * 0.9);
    if (isDemo) s.angle += Math.sin(runtime.clock * 0.33 + s.seed) * dt * 0.14;
    else {
      s.angle += Math.sin(runtime.clock * 0.24 + s.seed) * dt * 0.07;
      // Aimless ships level out and drift toward a side before they reach the island.
      if (s.y > world.H * 0.5 && Math.sin(s.angle) > 0) {
        const wantA = s.x < lantern.x ? Math.PI : 0;
        s.angle += clamp(wrapAngle(wantA - s.angle), -dt * 0.9, dt * 0.9);
      }
      // Wandering ships only glimpse rocks late; in the dark they can still be claimed.
      for (const r of game.rocks) {
        const rdx = s.x - r.x, rdy = s.y - r.y;
        const rd = Math.hypot(rdx, rdy) || 1;
        const clear = r.r + 26 + s.len * 0.42;
        if (rd < clear) {
          const toRock = wrapAngle(Math.atan2(-rdy, -rdx) - s.angle);
          if (Math.abs(toRock) < 2.0) {
            const diff = wrapAngle(Math.atan2(rdy, rdx) - s.angle);
            const turn = clamp(diff, -0.85, 0.85) * (1 - rd / clear);
            s.angle += turn * dt * 2.1;
          }
        }
      }
    }
  }
  // A gentle current so drifting ships never look frozen.
  const curX = Math.sin(s.y * 0.005 + runtime.clock * 0.18) * 5.5;
  const curY = Math.cos(s.x * 0.004 + runtime.clock * 0.13) * 4.2;
  s.x += (Math.cos(s.angle) * s.speed + curX) * dt;
  s.y += (Math.sin(s.angle) * s.speed + curY) * dt;
  s.age += dt;

  s.wakeTimer -= dt;
  if (s.wakeTimer <= 0) {
    s.wakeTimer = isDemo ? 0.14 : 0.065;
    const back = -s.len * 0.46;
    const px = s.x + Math.cos(s.angle) * back + rand(-1.5, 1.5);
    const py = s.y + Math.sin(s.angle) * back + rand(-1.5, 1.5);
    game.wakes.push({
      x: px, y: py, vx: -Math.cos(s.angle) * 8 + rand(-5, 5), vy: -Math.sin(s.angle) * 8 + rand(-5, 5),
      size: rand(1.4, 2.8) * (s.len / 46), life: rand(0.65, 1.05), maxLife: 1.05, gold: lit,
    });
  }

  if (!s.entered && s.x > -22 && s.x < world.W + 22 && s.y > -22 && s.y < world.H + 22) s.entered = true;
  if (isDemo) {
    if (s.entered && (s.x < -72 || s.x > world.W + 72 || s.y < -72 || s.y > world.H + 72)) s.dead = true;
    return null;
  }
  if (!s.entered) return null;

  // Rocks claim ships wandering in the dark. A ship held in the beam is safe.
  if (!lit) {
    for (const r of game.rocks) {
      const dx = s.x - r.x, dy = s.y - r.y;
      const rr = r.r * 0.72 + s.wid * 0.56;
      if (dx * dx + dy * dy < rr * rr) return { type: 'wreck', rock: r };
    }
  }
  // Harbor mouth
  const hx = dock.x - s.x, hy = dock.y - s.y;
  const hr = 18 + s.len * 0.18;
  if (hx * hx + hy * hy < hr * hr) return { type: 'saved' };
  // Drifted away
  if (s.x < -72 || s.x > world.W + 72 || s.y < -72 || s.y > world.H + 72) return { type: 'lost' };
  return null;
}

export { spawnShip, stepShip };
