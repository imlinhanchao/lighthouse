// requestAnimationFrame driver with pause throttling.
import { runtime } from '../core/state.js';
import { clamp } from '../core/math.js';
import { update } from './simulation.js';
import { render } from './render/scene.js';

let frame = null;
function step(now) {
  const raw = (now - runtime.lastTime) / 1000;
  runtime.lastTime = now;
  const dt = clamp(Number.isFinite(raw) ? raw : 0.016, 0.001, 0.05);
  if (runtime.mode !== 'paused') {
    runtime.clock += dt;
    update(dt);
    render();
  } else if (runtime.pausedDirty) {
    runtime.pausedDirty = false;
    render();
  }
  requestAnimationFrame(step);
}

export function startLoop() {
  runtime.lastTime = performance.now();
  requestAnimationFrame(step);
}
