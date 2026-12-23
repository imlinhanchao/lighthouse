// Background rendering: sea, waves, clouds, rocks, wakes, rain and screen FX.
import { world, runtime, game, lantern } from '../../core/state.js';
import { ctx } from '../../core/dom.js';
import { TAU, mod, clamp } from '../../core/math.js';
import { isInBeam } from '../beam.js';

function drawSea(t) {
  const g = ctx.createLinearGradient(0, 0, 0, world.H);
  g.addColorStop(0, '#061823');
  g.addColorStop(0.52, '#071d28');
  g.addColorStop(1, '#050f17');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, world.W, world.H);

  // Cool moon-glow from the upper left.
  let rg = ctx.createRadialGradient(world.W * 0.16, world.H * 0.04, 0, world.W * 0.16, world.H * 0.04, Math.max(world.W, world.H) * 0.72);
  rg.addColorStop(0, 'rgba(70,145,155,0.24)');
  rg.addColorStop(0.45, 'rgba(42,105,120,0.1)');
  rg.addColorStop(1, 'rgba(20,60,75,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, world.W, world.H);

  // Warm harbor glow on the water around the island.
  const lampLevel = runtime.mode === 'title' ? 1 : runtime.mode === 'gameover' ? 0.18 : runtime.mode === 'dying' ? clamp(game.beamFade, 0, 1) * 0.8 : 0.35 + 0.2 * game.lives;
  rg = ctx.createRadialGradient(lantern.x, world.H * 0.88, 0, lantern.x, world.H * 0.88, Math.min(world.W, world.H) * 0.74);
  rg.addColorStop(0, 'rgba(255,168,82,' + (0.085 * lampLevel).toFixed(3) + ')');
  rg.addColorStop(0.5, 'rgba(255,150,70,' + (0.03 * lampLevel).toFixed(3) + ')');
  rg.addColorStop(1, 'rgba(255,140,60,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, world.W, world.H);

  // Slow storm clouds drifting beneath the surface view.
  const span = world.W + 600;
  for (const c of world.clouds) {
    const x = mod(c.x + t * c.speed + c.r, span) - c.r - 300;
    ctx.save();
    ctx.translate(x, c.y);
    ctx.scale(1.28, c.squash);
    const cg = ctx.createRadialGradient(0, 0, 0, 0, 0, c.r);
    cg.addColorStop(0, 'rgba(1,7,11,' + c.alpha + ')');
    cg.addColorStop(0.55, 'rgba(1,7,11,' + (c.alpha * 0.55).toFixed(3) + ')');
    cg.addColorStop(1, 'rgba(1,7,11,0)');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.arc(0, 0, c.r, 0, TAU); ctx.fill();
    ctx.restore();
  }
}

function drawWaves(t) {
  ctx.save();
  ctx.lineCap = 'round';
  for (const w of world.waves) {
    const span = world.W + w.len * 2 + 40;
    const x = mod(w.x + t * w.speed, span) - w.len - 20;
    const bob = Math.sin(t * w.freq + w.phase) * w.amp;
    const lit = isInBeam(x + w.len * 0.5, w.y + bob, 0);
    ctx.beginPath();
    ctx.moveTo(x, w.y + bob * 0.35);
    ctx.quadraticCurveTo(x + w.len * 0.5, w.y + bob - w.amp * 0.9, x + w.len, w.y + bob * 0.25);
    ctx.strokeStyle = lit
      ? 'rgba(255,218,150,' + (0.2 * w.alpha).toFixed(3) + ')'
      : 'rgba(150,214,216,' + (0.085 * w.alpha).toFixed(3) + ')';
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }
  ctx.restore();
}

function drawRocks() {
  for (const rock of game.rocks) {
    const lit = isInBeam(rock.x, rock.y, rock.r * 0.5);
    const r = rock.r;
    ctx.save();
    ctx.translate(rock.x, rock.y);
    // Dark cushion and foam arcs at the waterline.
    ctx.beginPath();
    ctx.ellipse(0, r * 0.44, r * 1.15, r * 0.46, 0, 0, TAU);
    ctx.fillStyle = 'rgba(2,8,12,0.5)';
    ctx.fill();
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(1.1, r * 0.055);
    ctx.strokeStyle = lit ? 'rgba(255,220,155,0.4)' : 'rgba(165,216,222,0.22)';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.42, r * 1.17, r * 0.47, 0, Math.PI * 0.06, Math.PI * 0.94);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(165,216,222,0.1)';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.3, r * 0.98, r * 0.39, 0, Math.PI * 1.08, Math.PI * 1.84);
    ctx.stroke();
    // Rock body.
    ctx.beginPath();
    rock.pts.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
    ctx.closePath();
    const g = ctx.createLinearGradient(-r * 0.7, -r * 0.85, r * 0.6, r * 0.9);
    if (lit) { g.addColorStop(0, '#74674f'); g.addColorStop(0.42, '#3a4546'); g.addColorStop(1, '#0b1821'); }
    else { g.addColorStop(0, '#304b56'); g.addColorStop(0.45, '#1a303b'); g.addColorStop(1, '#08151d'); }
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = lit ? 'rgba(255,224,170,0.46)' : 'rgba(140,188,198,0.28)';
    ctx.lineWidth = 1.15;
    ctx.stroke();
    // Lit cap.
    const cg = ctx.createRadialGradient(-r * 0.28, -r * 0.38, 0, -r * 0.28, -r * 0.38, r * 0.62);
    cg.addColorStop(0, lit ? 'rgba(255,230,180,0.2)' : 'rgba(205,235,238,0.11)');
    cg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.arc(-r * 0.28, -r * 0.38, r * 0.62, 0, TAU); ctx.fill();
    ctx.restore();
  }
}

function drawWakes() {
  ctx.save();
  for (const w of game.wakes) {
    const a = clamp(w.life / w.maxLife, 0, 1);
    ctx.strokeStyle = w.gold
      ? 'rgba(255,220,150,' + (a * 0.3).toFixed(3) + ')'
      : 'rgba(170,220,226,' + (a * 0.24).toFixed(3) + ')';
    ctx.lineWidth = Math.max(0.8, w.size * 0.55);
    ctx.beginPath(); ctx.arc(w.x, w.y, w.size, 0, TAU); ctx.stroke();
  }
  ctx.restore();
}

function drawRain(t) {
  if (!world.rain.length) return;
  ctx.save();
  ctx.lineCap = 'round';
  const spanX = world.W + 240, spanY = world.H + 200;
  const wx = -0.17;
  for (const d of world.rain) {
    const x = mod(d.x + t * d.speed * wx, spanX) - 120;
    const y = mod(d.y + t * d.speed, spanY) - 100;
    const tx = x - wx * d.len;
    const ty = y - d.len;
    const lit = isInBeam(x, y, 0);
    ctx.strokeStyle = lit
      ? 'rgba(255,230,180,' + Math.min(0.34, d.alpha * 3.1).toFixed(3) + ')'
      : 'rgba(186,224,234,' + d.alpha.toFixed(3) + ')';
    ctx.lineWidth = d.lw;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(x, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawForegroundFX(t) {
  // Lightning flash
  if (game.lightning > 0.01) {
    const fl = game.lightning * (0.6 + 0.4 * Math.abs(Math.sin(t * 34)));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(160,205,240,' + (fl * 0.2).toFixed(3) + ')';
    ctx.fillRect(0, 0, world.W, world.H);
    ctx.restore();
  }
  // Red mistake flash
  if (game.redFlash > 0.01) {
    ctx.save();
    ctx.fillStyle = 'rgba(255,86,64,' + (game.redFlash * 0.13).toFixed(3) + ')';
    ctx.fillRect(0, 0, world.W, world.H);
    ctx.restore();
  }
  // Vignette
  const vg = ctx.createRadialGradient(world.W * 0.5, world.H * 0.5, Math.min(world.W, world.H) * 0.3, world.W * 0.5, world.H * 0.5, Math.max(world.W, world.H) * 0.78);
  vg.addColorStop(0, 'rgba(2,7,11,0)');
  vg.addColorStop(0.62, 'rgba(2,7,11,0.26)');
  vg.addColorStop(1, 'rgba(2,7,11,0.72)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, world.W, world.H);
  if (runtime.mode === 'gameover') {
    ctx.fillStyle = 'rgba(2,8,12,0.28)';
    ctx.fillRect(0, 0, world.W, world.H);
  }
}

export { drawSea, drawWaves, drawRocks, drawWakes, drawRain, drawForegroundFX };
