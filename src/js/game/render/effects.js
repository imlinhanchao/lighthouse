// Rings, particles and floating score / status text rendering.
import { game } from '../../core/state.js';
import { ctx } from '../../core/dom.js';
import { TAU, clamp } from '../../core/math.js';
import { SANS } from '../../core/constants.js';

function drawRings() {
  if (!game.rings.length) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const r of game.rings) {
    const a = clamp(r.life / r.maxLife, 0, 1);
    ctx.strokeStyle = 'rgba(' + r.color + ',' + (a * 0.8).toFixed(3) + ')';
    ctx.lineWidth = Math.max(0.7, r.width * (0.35 + a * 0.65));
    ctx.beginPath();
    ctx.arc(r.x, r.y, Math.max(0.5, r.r), 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
}

function drawParticles() {
  if (!game.particles.length) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const p of game.particles) {
    const a = clamp(p.life / p.maxLife, 0, 1);
    if (p.kind === 'spark') {
      ctx.fillStyle = 'rgba(' + p.color + ',' + (a * 0.95).toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.4, p.size * (0.45 + 0.55 * a)), 0, TAU);
      ctx.fill();
    } else if (p.kind === 'homing') {
      const sp = Math.hypot(p.vx, p.vy) || 1;
      const tail = Math.min(16, 5 + sp * 0.022);
      ctx.strokeStyle = 'rgba(' + p.color + ',' + (a * 0.75).toFixed(3) + ')';
      ctx.lineWidth = Math.max(1, p.size * 0.9);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - (p.vx / sp) * tail, p.y - (p.vy / sp) * tail);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,246,214,' + (a * 0.9).toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.6, p.size * 0.62), 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();

  // Solid debris
  ctx.save();
  for (const p of game.particles) {
    if (p.kind !== 'debris') continue;
    const a = clamp(p.life / p.maxLife, 0, 1);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot || 0);
    ctx.globalAlpha = Math.min(1, a * 1.4);
    ctx.fillStyle = 'rgb(' + p.color + ')';
    ctx.fillRect(-p.size, -p.size * 0.45, p.size * 2, p.size * 0.9);
    ctx.restore();
  }
  ctx.restore();
}

function drawTexts() {
  if (!game.texts.length) return;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const tx of game.texts) {
    const a = clamp(tx.life / tx.maxLife, 0, 1);
    const fade = Math.min(1, a * 2.6);
    const pop = 1 + 0.16 * Math.max(0, (a - 0.82) / 0.18);
    ctx.save();
    ctx.translate(tx.x, tx.y);
    ctx.scale(pop, pop);
    ctx.font = '700 ' + tx.size + 'px ' + SANS;
    ctx.shadowColor = 'rgba(2,8,12,0.9)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 2;
    ctx.globalAlpha = fade;
    ctx.fillStyle = tx.color;
    ctx.fillText(tx.text, 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

export { drawRings, drawParticles, drawTexts };
