// Ship rendering (hull, sails, lantern glow) and foreground harbor layering.
import { world, runtime, game, dock } from '../../core/state.js';
import { ctx } from '../../core/dom.js';
import { TAU } from '../../core/math.js';

function drawShip(s) {
  const L = s.len, Wd = s.wid, lit = s.lit, gal = s.type === 'galleon';
  // Halo: warm gold when held in the beam, sea-glass teal for a dark lantern.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const gr = L * (gal ? 1.7 : 1.55);
  const halo = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, gr);
  if (lit) {
    halo.addColorStop(0, 'rgba(255,205,120,0.27)');
    halo.addColorStop(0.5, 'rgba(255,185,95,0.09)');
    halo.addColorStop(1, 'rgba(255,170,80,0)');
  } else {
    const pulse = 0.6 + 0.4 * Math.sin(runtime.clock * 2.6 + s.seed);
    halo.addColorStop(0, 'rgba(125,214,222,' + (0.13 + 0.06 * pulse).toFixed(3) + ')');
    halo.addColorStop(0.5, 'rgba(110,195,210,' + (0.05 + 0.03 * pulse).toFixed(3) + ')');
    halo.addColorStop(1, 'rgba(100,180,196,0)');
  }
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(s.x, s.y, gr, 0, TAU); ctx.fill();
  ctx.restore();
  if (!lit) {
    const pr = L * (0.58 + 0.5 * ((runtime.clock * 0.42 + s.seed) % 1));
    const pa = 0.2 * (1 - ((runtime.clock * 0.42 + s.seed) % 1));
    ctx.save();
    ctx.strokeStyle = 'rgba(140,212,222,' + pa.toFixed(3) + ')';
    ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.arc(s.x, s.y, pr, 0, TAU); ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);

  // Hull
  ctx.beginPath();
  ctx.moveTo(L * 0.52, 0);
  ctx.bezierCurveTo(L * 0.36, -Wd * 0.55, L * 0.02, -Wd * 0.62, -L * 0.26, -Wd * 0.56);
  ctx.quadraticCurveTo(-L * 0.52, -Wd * 0.42, -L * 0.5, 0);
  ctx.quadraticCurveTo(-L * 0.52, Wd * 0.42, -L * 0.26, Wd * 0.56);
  ctx.bezierCurveTo(L * 0.02, Wd * 0.62, L * 0.36, Wd * 0.55, L * 0.52, 0);
  ctx.closePath();
  if (lit) {
    ctx.fillStyle = gal ? '#f0d5a3' : '#eddab4';
    ctx.strokeStyle = 'rgba(255,232,176,0.95)';
  } else {
    ctx.fillStyle = '#28495a';
    ctx.strokeStyle = 'rgba(162,218,228,0.82)';
  }
  ctx.fill();
  ctx.lineWidth = 1.35;
  ctx.stroke();

  // Inset deck shadow / keel line
  ctx.beginPath();
  ctx.moveTo(L * 0.33, 0);
  ctx.quadraticCurveTo(0, -Wd * 0.2, -L * 0.35, 0);
  ctx.quadraticCurveTo(0, Wd * 0.2, L * 0.33, 0);
  ctx.fillStyle = lit ? 'rgba(92,60,28,0.16)' : 'rgba(0,0,0,0.2)';
  ctx.fill();

  // Sails
  const sailFill = lit ? (gal ? '#ffd9a8' : '#fff2d6') : '#3d6172';
  const sailEdge = lit ? 'rgba(255,240,205,0.85)' : 'rgba(176,222,230,0.62)';
  if (gal) {
    // aft sail
    ctx.beginPath();
    ctx.moveTo(-L * 0.3, -1);
    ctx.quadraticCurveTo(-L * 0.2, -Wd * 1.08, 0.0, -Wd * 0.12);
    ctx.quadraticCurveTo(-L * 0.14, -Wd * 0.26, -L * 0.3, -1);
    ctx.closePath();
    ctx.fillStyle = lit ? '#f2c188' : '#345a6b';
    ctx.fill();
    ctx.strokeStyle = sailEdge; ctx.lineWidth = 1; ctx.stroke();
    // fore sail
    ctx.beginPath();
    ctx.moveTo(L * 0.04, -1);
    ctx.quadraticCurveTo(L * 0.16, -Wd * 1.36, L * 0.4, -Wd * 0.14);
    ctx.quadraticCurveTo(L * 0.2, -Wd * 0.3, L * 0.04, -1);
    ctx.closePath();
    ctx.fillStyle = sailFill;
    ctx.fill();
    ctx.strokeStyle = sailEdge; ctx.stroke();
    // masts
    ctx.fillStyle = lit ? '#7a4b22' : '#0a1820';
    ctx.beginPath(); ctx.arc(-L * 0.15, -Wd * 0.14, 2.1, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(L * 0.18, -Wd * 0.18, 2.3, 0, TAU); ctx.fill();
    // coral gunwale accent
    ctx.strokeStyle = lit ? 'rgba(214,110,78,0.9)' : 'rgba(124,80,74,0.65)';
    ctx.lineWidth = Math.max(1.2, L * 0.024);
    ctx.beginPath();
    ctx.moveTo(-L * 0.34, -Wd * 0.42);
    ctx.quadraticCurveTo(0, -Wd * 0.52, L * 0.32, -Wd * 0.34);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(-L * 0.16, 0);
    ctx.quadraticCurveTo(-L * 0.02, -Wd * 1.38, L * 0.3, -Wd * 0.16);
    ctx.quadraticCurveTo(L * 0.04, -Wd * 0.3, -L * 0.16, 0);
    ctx.closePath();
    ctx.fillStyle = sailFill;
    ctx.fill();
    ctx.strokeStyle = sailEdge; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = lit ? '#7a4b22' : '#0a1820';
    ctx.beginPath(); ctx.arc(L * 0.06, -Wd * 0.16, 1.9, 0, TAU); ctx.fill();
  }

  // Stern lantern
  const lx0 = -L * 0.36;
  const glowR = L * 0.34;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const lg = ctx.createRadialGradient(lx0, 0, 0, lx0, 0, glowR);
  if (lit) {
    lg.addColorStop(0, 'rgba(255,236,180,0.8)');
    lg.addColorStop(0.4, 'rgba(255,196,100,0.32)');
    lg.addColorStop(1, 'rgba(255,180,80,0)');
  } else {
    lg.addColorStop(0, 'rgba(165,236,232,0.8)');
    lg.addColorStop(0.45, 'rgba(120,210,214,0.3)');
    lg.addColorStop(1, 'rgba(90,170,190,0)');
  }
  ctx.fillStyle = lg;
  ctx.beginPath(); ctx.arc(lx0, 0, glowR, 0, TAU); ctx.fill();
  ctx.restore();
  ctx.fillStyle = lit ? '#fff3d0' : 'rgba(155,228,222,0.9)';
  ctx.beginPath(); ctx.arc(lx0, 0, lit ? 2.6 : 2.1, 0, TAU); ctx.fill();

  ctx.restore();
}

function isHarborFront(s) {
  return s.y > world.H * 0.835 && Math.abs(s.x - dock.x) < world.islandHalf * 0.95;
}
function drawShips(front) {
  for (const s of game.ships) if (isHarborFront(s) === front) drawShip(s);
}

export { drawShip, isHarborFront, drawShips };
