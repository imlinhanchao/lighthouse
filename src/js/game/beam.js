// Aim clamping and beam hit-testing.
import { world, lantern, aim } from '../core/state.js';
import { BEAM_HALF } from '../core/constants.js';

// ---------- Beam / aim ----------
function normalizeAim() {
  const dx = aim.x - lantern.x, dy = aim.y - lantern.y;
  const d = Math.hypot(dx, dy);
  const minD = 84;
  if (d < minD) {
    if (d < 0.001) { aim.x = lantern.x; aim.y = lantern.y - minD; }
    else { aim.x = lantern.x + (dx / d) * minD; aim.y = lantern.y + (dy / d) * minD; }
  }
}
function isInBeam(x, y, pad) {
  const dx = x - lantern.x, dy = y - lantern.y;
  const d2 = dx * dx + dy * dy;
  if (d2 > world.beamRangeSq) return false;
  const d = Math.sqrt(d2);
  if (d < 1) return true;
  const cosA = (dx * world.beamC + dy * world.beamS) / d;
  const half = BEAM_HALF + Math.atan2(pad || 0, d);
  return cosA >= Math.cos(half);
}

export { normalizeAim, isInBeam };
