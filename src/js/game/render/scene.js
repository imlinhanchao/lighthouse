// Master render order for one frame.
import { world, runtime, game } from '../../core/state.js';
import { ctx } from '../../core/dom.js';
import { prefersReduced } from '../../core/math.js';
import { syncBeam } from '../layout.js';
import { drawSea, drawWaves, drawRocks, drawWakes, drawRain, drawForegroundFX } from './environment.js';
import { drawShips } from './ships.js';
import { drawBeam, drawDock, drawIslandAndLighthouse } from './structures.js';
import { drawRings, drawParticles, drawTexts } from './effects.js';

function render() {
  syncBeam();
  const t = runtime.clock;
  ctx.setTransform(world.DPR, 0, 0, world.DPR, 0, 0);
  ctx.clearRect(0, 0, world.W, world.H);
  ctx.save();
  if (game.shake > 0.001 && !prefersReduced) {
    const m = game.shake * game.shake * 15;
    ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
  }
  drawSea(t);
  drawWaves(t);
  drawRocks();
  drawWakes();
  drawShips(false);
  drawBeam(t);
  drawIslandAndLighthouse(t);
  drawDock(t, runtime.mode === 'title' ? 1 : runtime.mode === 'gameover' ? 0.2 : runtime.mode === 'dying' ? game.beamFade * 0.8 : 0.6 + 0.13 * game.lives);
  drawShips(true);
  drawRings();
  drawParticles();
  drawTexts();
  drawRain(t);
  ctx.restore();
  drawForegroundFX(t);
}

export { render };
