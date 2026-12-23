// Beam, dock, island and lighthouse rendering.
import { world, runtime, game, lantern, dock, aim } from '../../core/state.js';
import { ctx } from '../../core/dom.js';
import { TAU, clamp, roundRect } from '../../core/math.js';

function drawBeam(t) {
  if (game.beamFade <= 0.004) return;
  let level;
  if (runtime.mode === 'title') level = 1;
  else if (runtime.mode === 'playing') level = 0.63 + 0.125 * game.lives;
  else if (runtime.mode === 'dying') level = game.beamFade * 0.78;
  else level = 0;
  if (level <= 0.01) return;
  const flick = 0.94 + 0.045 * Math.sin(t * 7.3) + 0.03 * Math.sin(t * 13.1 + 1.7) + 0.11 * game.lampPulse;
  const a = level * flick;
  const ox = lantern.x, oy = lantern.y, R = world.beamRange, ang = game.beamAngle;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  const cone = (half, a0, a1, a2) => {
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.arc(ox, oy, R, ang - half, ang + half);
    ctx.closePath();
    const g = ctx.createRadialGradient(ox, oy, 6, ox, oy, R);
    g.addColorStop(0, 'rgba(255,224,154,' + Math.min(1, a0 * a).toFixed(4) + ')');
    g.addColorStop(0.28, 'rgba(255,202,116,' + Math.min(1, a1 * a).toFixed(4) + ')');
    g.addColorStop(0.72, 'rgba(255,178,88,' + Math.min(1, a2 * a).toFixed(4) + ')');
    g.addColorStop(1, 'rgba(255,170,80,0)');
    ctx.fillStyle = g;
    ctx.fill();
  };
  cone(0.26, 0.05, 0.034, 0.011);
  cone(0.165, 0.09, 0.06, 0.022);
  cone(0.085, 0.135, 0.08, 0.03);

  // Bright thread of light leaving the lantern.
  const cg = ctx.createLinearGradient(ox, oy, ox + Math.cos(ang) * R * 0.6, oy + Math.sin(ang) * R * 0.6);
  cg.addColorStop(0, 'rgba(255,242,204,' + (0.34 * a).toFixed(3) + ')');
  cg.addColorStop(1, 'rgba(255,222,164,0)');
  ctx.strokeStyle = cg;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(ox, oy);
  ctx.lineTo(ox + Math.cos(ang) * R * 0.6, oy + Math.sin(ang) * R * 0.6);
  ctx.stroke();

  // Pool of focus around the aimed point.
  if (runtime.mode === 'playing') {
    const d = clamp(Math.hypot(aim.x - lantern.x, aim.y - lantern.y), 120, R * 0.95);
    const px = ox + Math.cos(ang) * d, py = oy + Math.sin(ang) * d;
    const pg = ctx.createRadialGradient(px, py, 0, px, py, 115);
    pg.addColorStop(0, 'rgba(255,224,156,' + (0.1 * a).toFixed(3) + ')');
    pg.addColorStop(0.5, 'rgba(255,204,120,' + (0.045 * a).toFixed(3) + ')');
    pg.addColorStop(1, 'rgba(255,196,110,0)');
    ctx.fillStyle = pg;
    ctx.beginPath(); ctx.arc(px, py, 115, 0, TAU); ctx.fill();
  }

  // Drifting glints inside the light.
  const tanH = Math.tan(0.155);
  for (let i = 0; i < 16; i++) {
    const u = (t * 0.045 + i * 0.618033) % 1;
    const d = 130 + u * u * R * 0.82;
    const lat = Math.sin(i * 12.9 + t * 0.9) * Math.sin(u * Math.PI) * tanH * d * 0.82;
    const gx = ox + Math.cos(ang) * d - Math.sin(ang) * lat;
    const gy = oy + Math.sin(ang) * d + Math.cos(ang) * lat;
    const tw = 0.5 + 0.5 * Math.sin(t * 2.4 + i * 2.13);
    const ga = (0.1 + 0.3 * tw) * a * (1 - u * 0.55);
    ctx.fillStyle = 'rgba(255,236,190,' + ga.toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(gx, gy, 1.1 + (i % 3) * 0.45, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function drawDock(t, lampLevel) {
  const x = dock.x, y = dock.y;
  ctx.save();
  ctx.translate(x, y);

  // Low wooden jetty reaching out from the island into the harbor pool.
  const pierRx = clamp(world.islandHalf * 0.27, 34, 52), pierRy = clamp(world.islandHalf * 0.07, 9, 14);
  ctx.beginPath();
  ctx.ellipse(0, 2, pierRx + 6, pierRy + 4, 0, 0, TAU);
  ctx.fillStyle = 'rgba(2,8,12,0.5)';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, 0, pierRx, pierRy, 0, 0, TAU);
  const pg = ctx.createLinearGradient(-pierRx, -pierRy, pierRx, pierRy);
  pg.addColorStop(0, '#3d2c20');
  pg.addColorStop(0.5, '#2a1f19');
  pg.addColorStop(1, '#171310');
  ctx.fillStyle = pg;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,206,132,' + (0.22 + 0.35 * lampLevel).toFixed(3) + ')';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(8,6,5,0.5)';
  ctx.lineWidth = 1;
  for (let i = -3; i <= 3; i++) {
    const ox = (i / 3.6) * pierRx;
    const ry = pierRy * Math.sqrt(Math.max(0, 1 - (ox / pierRx) * (ox / pierRx)));
    ctx.beginPath(); ctx.moveTo(ox, -ry + 2); ctx.lineTo(ox, ry - 2); ctx.stroke();
  }
  for (const side of [-1, 1]) {
    const px = side * pierRx * 0.78, py = -pierRy * 0.55;
    ctx.strokeStyle = '#1c1410';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(px, py + 7); ctx.lineTo(px, py - 8); ctx.stroke();
    ctx.fillStyle = 'rgba(255,220,156,' + (0.3 + 0.7 * lampLevel).toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(px, py - 10, 2.4, 0, TAU); ctx.fill();
  }

  // The golden harbor light itself.
  ctx.globalCompositeOperation = 'lighter';
  const rg = ctx.createRadialGradient(0, 0, 0, 0, 0, 86);
  rg.addColorStop(0, 'rgba(255,206,120,' + (0.24 * lampLevel).toFixed(3) + ')');
  rg.addColorStop(0.45, 'rgba(255,184,92,' + (0.09 * lampLevel).toFixed(3) + ')');
  rg.addColorStop(1, 'rgba(255,170,80,0)');
  ctx.fillStyle = rg;
  ctx.beginPath(); ctx.arc(0, 0, 86, 0, TAU); ctx.fill();
  if (runtime.mode === 'playing' || runtime.mode === 'title' || runtime.mode === 'paused') {
    const pr = (pierRx * 0.46) + Math.sin(t * 2.2) * 2.4;
    ctx.strokeStyle = 'rgba(255,218,152,' + (0.42 * lampLevel).toFixed(3) + ')';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(0, 0, pr, pr * 0.42, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,224,164,' + (0.16 * lampLevel).toFixed(3) + ')';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(0, 0, pr * 1.55, pr * 0.65, 0, 0, TAU); ctx.stroke();
  }
  const cg = ctx.createRadialGradient(0, 0, 0, 0, 0, 26);
  cg.addColorStop(0, 'rgba(255,242,208,' + (0.34 * lampLevel).toFixed(3) + ')');
  cg.addColorStop(1, 'rgba(255,200,110,0)');
  ctx.fillStyle = cg;
  ctx.beginPath(); ctx.ellipse(0, 0, 26, 11, 0, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawIslandAndLighthouse(t) {
  const lx = lantern.x, ly = lantern.y, ib = world.islandHalf;
  const lampLevel = runtime.mode === 'title' ? 1 : runtime.mode === 'gameover' ? 0.14 : runtime.mode === 'dying' ? clamp(game.beamFade, 0, 1) * 0.7 : 0.4 + 0.2 * game.lives;

  // ---- Lighthouse proportions ----
  const botHalf = clamp(ib * 0.215, 18, 30);
  const topHalf = botHalf * 0.58;
  const glassHalf = clamp(topHalf * 0.9, 11, 20);
  const bodyTop = ly + 30;
  const bodyBottom = world.H * 0.795;
  const bh = bodyBottom - bodyTop;
  const crestY = bodyBottom - 8;
  const shoreY = world.H * 0.842;
  const frontY = world.H * 0.862;

  // ---- Rocky islet (lens-shaped: crest silhouette + near shoreline) ----
  const N = 22;
  const upper = [], lower = [];
  for (let i = 0; i <= N; i++) {
    const u = -1 + (i / N) * 2, au = Math.abs(u);
    let y = crestY + (shoreY - crestY) * Math.pow(au, 1.7);
    if (i > 0 && i < N) y += Math.sin(i * 2.31 + 0.7) * 1.6 * (1 - au * 0.4);
    upper.push({ x: lx + u * ib, y });
  }
  for (let i = 0; i <= N; i++) {
    const u = 1 - (i / N) * 2, au = Math.abs(u);
    let y = shoreY + (frontY - shoreY) * Math.pow(1 - au, 0.72);
    if (i > 0 && i < N) y += Math.sin(i * 1.93 + 2.1) * 1.3 * (1 - au * 0.5);
    lower.push({ x: lx + u * ib, y });
  }
  const islandPath = () => {
    ctx.beginPath();
    ctx.moveTo(upper[0].x, upper[0].y);
    for (let i = 1; i <= N; i++) ctx.lineTo(upper[i].x, upper[i].y);
    for (let i = 1; i < N; i++) ctx.lineTo(lower[i].x, lower[i].y);
    ctx.closePath();
  };
  ctx.save();
  // Shadow / reflection under the islet
  ctx.beginPath();
  ctx.ellipse(lx, frontY + 5, ib * 1.04, 12, 0, 0, TAU);
  ctx.fillStyle = 'rgba(2,7,11,0.42)';
  ctx.fill();
  // Foam line hugging the shoreline
  ctx.beginPath();
  ctx.moveTo(lower[0].x, lower[0].y + 2.5);
  for (let i = 1; i <= N; i++) ctx.lineTo(lower[i].x, lower[i].y + 2.5);
  ctx.strokeStyle = 'rgba(150,204,214,0.2)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // Body
  islandPath();
  const ig = ctx.createLinearGradient(0, crestY, 0, frontY + 6);
  ig.addColorStop(0, '#244552');
  ig.addColorStop(0.4, '#15323f');
  ig.addColorStop(1, '#07131a');
  ctx.fillStyle = ig;
  ctx.fill();
  // Rock strata inside the silhouette
  ctx.save();
  islandPath(); ctx.clip();
  ctx.strokeStyle = 'rgba(6,17,24,0.5)';
  ctx.lineWidth = 1.3;
  for (let k = 0; k < 3; k++) {
    ctx.beginPath();
    const yy = crestY + 10 + k * 9;
    for (let i = 0; i <= 12; i++) {
      const xx = lx - ib + (i / 12) * ib * 2;
      const y2 = yy + Math.sin(i * 1.7 + k * 2.4) * 2.4 + Math.pow(Math.abs(xx - lx) / ib, 2) * 22;
      if (i === 0) ctx.moveTo(xx, y2); else ctx.lineTo(xx, y2);
    }
    ctx.stroke();
  }
  const topLight = ctx.createLinearGradient(0, crestY, 0, crestY + 26);
  topLight.addColorStop(0, 'rgba(170,220,228,0.16)');
  topLight.addColorStop(1, 'rgba(170,220,228,0)');
  ctx.fillStyle = topLight;
  ctx.fillRect(lx - ib, crestY, ib * 2, 26);
  ctx.restore();
  // Rim lights
  ctx.beginPath();
  ctx.moveTo(upper[0].x, upper[0].y);
  for (let i = 1; i <= N; i++) ctx.lineTo(upper[i].x, upper[i].y);
  ctx.strokeStyle = 'rgba(140,198,208,0.28)';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(lower[0].x, lower[0].y);
  for (let i = 1; i <= N; i++) ctx.lineTo(lower[i].x, lower[i].y);
  ctx.strokeStyle = 'rgba(170,222,230,0.3)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();

  // ---- Harbor lamps on the islet shoulders ----
  const shoulderY = (u) => crestY + (shoreY - crestY) * Math.pow(Math.abs(u), 1.7);
  for (const side of [-1, 1]) {
    const u = 0.66 * side;
    const hx = lx + u * ib;
    const hy = shoulderY(u) + 3;
    const tw = 0.9 + 0.1 * Math.sin(t * 3.1 + side);
    ctx.save();
    ctx.strokeStyle = '#0b1b24';
    ctx.lineWidth = Math.max(2, ib * 0.022);
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(hx, hy + 6); ctx.lineTo(hx, hy - 13); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    const gl = ctx.createRadialGradient(hx, hy - 16, 0, hx, hy - 16, 44);
    gl.addColorStop(0, 'rgba(255,208,128,' + (0.34 * lampLevel * tw).toFixed(3) + ')');
    gl.addColorStop(0.4, 'rgba(255,180,90,' + (0.12 * lampLevel).toFixed(3) + ')');
    gl.addColorStop(1, 'rgba(255,170,80,0)');
    ctx.fillStyle = gl;
    ctx.beginPath(); ctx.arc(hx, hy - 16, 44, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,232,182,' + clamp(0.25 + 0.7 * lampLevel, 0, 1).toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(hx, hy - 16, Math.max(2.2, ib * 0.026), 0, TAU); ctx.fill();
    ctx.restore();
  }

  // ---- Tower shadow on the islet ----
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(lx + botHalf * 0.5, crestY + 12, botHalf * 2.0, 8, 0, 0, TAU);
  ctx.fillStyle = 'rgba(2,7,11,0.45)';
  ctx.fill();
  ctx.restore();

  // ---- Tower: base fill, stripes, shading ----
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(lx - topHalf, bodyTop);
  ctx.lineTo(lx + topHalf, bodyTop);
  ctx.lineTo(lx + botHalf, bodyBottom);
  ctx.lineTo(lx - botHalf, bodyBottom);
  ctx.closePath();
  ctx.clip();
  const tg = ctx.createLinearGradient(lx - botHalf, 0, lx + botHalf, 0);
  tg.addColorStop(0, '#8b8370');
  tg.addColorStop(0.2, '#eddcb8');
  tg.addColorStop(0.52, '#d9c49c');
  tg.addColorStop(0.82, '#968b77');
  tg.addColorStop(1, '#5c5a54');
  ctx.fillStyle = tg;
  ctx.fillRect(lx - botHalf - 2, bodyTop, botHalf * 2 + 4, bh + 2);
  for (const band of [[0.12, 0.29], [0.56, 0.72]]) {
    ctx.fillStyle = 'rgba(180,76,56,0.93)';
    ctx.fillRect(lx - botHalf - 2, bodyTop + bh * band[0], botHalf * 2 + 4, bh * (band[1] - band[0]));
  }
  const sg = ctx.createLinearGradient(lx - botHalf, 0, lx + botHalf, 0);
  sg.addColorStop(0, 'rgba(3,10,16,0.12)');
  sg.addColorStop(0.3, 'rgba(3,10,16,0)');
  sg.addColorStop(0.72, 'rgba(3,10,16,0.12)');
  sg.addColorStop(1, 'rgba(3,10,16,0.58)');
  ctx.fillStyle = sg;
  ctx.fillRect(lx - botHalf - 2, bodyTop, botHalf * 2 + 4, bh + 2);
  ctx.fillStyle = 'rgba(16,30,38,0.85)';
  ctx.fillRect(lx - botHalf - 2, Math.max(bodyTop, bodyBottom - 9), botHalf * 2 + 4, 12);
  ctx.restore();
  ctx.strokeStyle = 'rgba(5,13,19,0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(lx - topHalf, bodyTop); ctx.lineTo(lx - botHalf, bodyBottom);
  ctx.moveTo(lx + topHalf, bodyTop); ctx.lineTo(lx + botHalf, bodyBottom);
  ctx.stroke();

  // Small stone plinth at the lighthouse foot
  roundRect(ctx, lx - botHalf - 4, bodyBottom - 5, (botHalf + 4) * 2, 9, 3);
  ctx.fillStyle = '#1e3442';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,216,150,0.26)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // ---- Warm tower windows ----
  for (const win of [[0.42, 1, 1.35], [0.84, 0.74, 1]]) {
    const wy = bodyTop + bh * win[0];
    const wWidth = Math.max(4.5, botHalf * 0.24) * win[1];
    const wHeight = wWidth * win[2] * 1.6;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const wg = ctx.createRadialGradient(lx, wy, 0, lx, wy, wWidth * 3.6);
    wg.addColorStop(0, 'rgba(255,198,110,' + (0.3 * lampLevel).toFixed(3) + ')');
    wg.addColorStop(1, 'rgba(255,180,80,0)');
    ctx.fillStyle = wg;
    ctx.beginPath(); ctx.arc(lx, wy, wWidth * 3.6, 0, TAU); ctx.fill();
    ctx.restore();
    roundRect(ctx, lx - wWidth / 2, wy - wHeight / 2, wWidth, wHeight, wWidth / 2);
    ctx.fillStyle = 'rgba(255,214,142,' + clamp(0.25 + 0.65 * lampLevel, 0, 1).toFixed(3) + ')';
    ctx.fill();
  }

  // ---- Gallery: railing + slab ----
  const slabW = (topHalf + 9) * 2;
  ctx.strokeStyle = 'rgba(255,220,165,0.42)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(lx - topHalf - 8, ly + 10);
  ctx.lineTo(lx + topHalf + 8, ly + 10);
  for (let i = 0; i < 5; i++) {
    const x = lx - topHalf - 8 + ((topHalf + 8) * 2 * i) / 4;
    ctx.moveTo(x, ly + 10); ctx.lineTo(x, ly + 21);
  }
  ctx.stroke();
  roundRect(ctx, lx - slabW / 2, ly + 20, slabW, 10, 3);
  ctx.fillStyle = '#223845';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,216,150,0.3)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // ---- Lantern room ----
  ctx.fillStyle = '#10222c';
  ctx.fillRect(lx - glassHalf - 3, ly - 16, (glassHalf + 3) * 2, 38);
  const gg = ctx.createLinearGradient(0, ly - 14, 0, ly + 20);
  const gA = clamp(0.3 + 0.7 * lampLevel, 0, 1);
  gg.addColorStop(0, 'rgba(255,244,206,' + gA.toFixed(3) + ')');
  gg.addColorStop(0.55, 'rgba(255,206,112,' + (gA * 0.95).toFixed(3) + ')');
  gg.addColorStop(1, 'rgba(232,146,64,' + (gA * 0.85).toFixed(3) + ')');
  ctx.fillStyle = gg;
  ctx.fillRect(lx - glassHalf, ly - 14, glassHalf * 2, 34);
  ctx.fillStyle = 'rgba(255,255,255,' + (0.2 * gA).toFixed(3) + ')';
  ctx.beginPath();
  ctx.moveTo(lx - glassHalf + 3, ly - 14); ctx.lineTo(lx - glassHalf + 8, ly - 14);
  ctx.lineTo(lx - glassHalf + 2, ly + 20); ctx.lineTo(lx - glassHalf, ly + 20);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#12252f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(lx, ly - 14); ctx.lineTo(lx, ly + 20);
  ctx.moveTo(lx - glassHalf, ly + 4); ctx.lineTo(lx + glassHalf, ly + 4);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(8,18,25,0.9)';
  ctx.lineWidth = 2.4;
  ctx.strokeRect(lx - glassHalf - 0.5, ly - 14, glassHalf * 2 + 1, 34);

  // ---- Roof ----
  ctx.beginPath();
  ctx.moveTo(lx - glassHalf - 7, ly - 15);
  ctx.lineTo(lx, ly - 50);
  ctx.lineTo(lx + glassHalf + 7, ly - 15);
  ctx.closePath();
  const rgd = ctx.createLinearGradient(lx - glassHalf, ly - 50, lx + glassHalf, ly - 15);
  rgd.addColorStop(0, '#a34c3d');
  rgd.addColorStop(0.55, '#76352f');
  rgd.addColorStop(1, '#472422');
  ctx.fillStyle = rgd;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,196,140,0.34)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,224,170,0.42)';
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(lx - glassHalf - 7, ly - 15); ctx.lineTo(lx + glassHalf + 7, ly - 15); ctx.stroke();
  // finial
  ctx.strokeStyle = 'rgba(255,214,140,0.85)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(lx, ly - 50); ctx.lineTo(lx, ly - 62); ctx.stroke();
  ctx.fillStyle = 'rgba(255,224,160,' + clamp(0.2 + 0.8 * lampLevel, 0, 1).toFixed(3) + ')';
  ctx.beginPath(); ctx.arc(lx, ly - 63, 2.6, 0, TAU); ctx.fill();

  // ---- Lantern glow over everything ----
  const flick = 0.93 + 0.05 * Math.sin(t * 6.7) + 0.025 * Math.sin(t * 15.3 + 0.7) + 0.14 * game.lampPulse;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const haloR = Math.min(world.W, world.H) * 0.4;
  const halo = ctx.createRadialGradient(lx, ly, 0, lx, ly, haloR);
  halo.addColorStop(0, 'rgba(255,206,120,' + (0.22 * lampLevel * flick).toFixed(3) + ')');
  halo.addColorStop(0.35, 'rgba(255,180,90,' + (0.08 * lampLevel * flick).toFixed(3) + ')');
  halo.addColorStop(1, 'rgba(255,160,70,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(lx, ly, haloR, 0, TAU); ctx.fill();
  const hot = ctx.createRadialGradient(lx, ly, 0, lx, ly, 46);
  hot.addColorStop(0, 'rgba(255,240,196,' + (0.55 * lampLevel * flick).toFixed(3) + ')');
  hot.addColorStop(0.45, 'rgba(255,204,116,' + (0.2 * lampLevel * flick).toFixed(3) + ')');
  hot.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = hot;
  ctx.beginPath(); ctx.arc(lx, ly, 46, 0, TAU); ctx.fill();
  ctx.restore();
}

export { drawBeam, drawDock, drawIslandAndLighthouse };
