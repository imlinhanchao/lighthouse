// Scoring, combo, heal/bonus rewards and loss feedback.
import { world, game, lantern, dock } from '../core/state.js';
import { flameEls } from '../core/dom.js';
import { TAU, clamp, rand, pick, fmt } from '../core/math.js';
import { COMBO_BASE } from '../core/constants.js';
import { txt } from '../core/i18n.js';
import { audio } from '../audio/sound-engine.js';
import { addRing, addText } from './effects.js';
import { showToast, hideHint, updateHud } from '../ui/hud.js';
import { beginDying } from './flow.js';

// ---------- Scoring events ----------
function onSaved(s) {
  const windowLen = Math.max(4.4, COMBO_BASE - game.rescued * 0.045);
  game.streak = game.comboTimer > 0 ? game.streak + 1 : 1;
  game.mult = Math.min(8, game.streak);
  game.comboTimer = windowLen;
  game.comboMax = windowLen;
  game.maxMult = Math.max(game.maxMult, game.mult);
  const gain = s.points * game.mult;
  game.score += gain;
  game.rescued += 1;
  game.lampPulse = 1;

  addRing(s.x, s.y, 6, 130, 0.65, '255,214,130', 2);
  addRing(dock.x, dock.y, 10, 88, 0.78, '255,214,130', 2.4);
  const sparkCount = 14 + Math.min(14, game.mult * 2);
  for (let i = 0; i < sparkCount; i++) {
    const a = rand(0, TAU), sp = rand(24, 130);
    game.particles.push({
      kind: 'spark', x: s.x + rand(-8, 8), y: s.y + rand(-8, 8),
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 24, life: rand(0.5, 1.1), maxLife: 1.1,
      size: rand(1.1, 2.8), color: pick(['255,214,130', '255,236,186', '255,170,96', '255,244,214']),
      gravity: 12, drag: 1.4,
    });
  }
  for (let i = 0; i < 9 + game.mult; i++) {
    game.particles.push({
      kind: 'homing', x: s.x + rand(-7, 7), y: s.y + rand(-7, 7),
      vx: rand(-120, 120), vy: rand(-150, 30), life: rand(0.7, 1.15), maxLife: 1.15,
      size: rand(1.3, 2.5), color: i % 3 === 0 ? '255,244,214' : '255,214,130',
      maxSpeed: rand(480, 760),
    });
  }
  addText(s.x, s.y - s.len * 0.85, '+' + fmt(gain), game.mult >= 4 ? '#ffe6a8' : '#ffd27a', 22 + Math.min(8, game.mult));
  game.events.push({ type: 'saved', gain, mult: game.mult, ship: s.type, score: game.score, t: +game.runTime.toFixed(2) });
  audio.chime(game.mult, game.streak, game.rescued);

  if (game.streak > 0 && game.streak % 6 === 0) {
    if (game.lives < 3) {
      game.lives += 1;
      game.events.push({ type: 'heal', score: game.score, t: +game.runTime.toFixed(2) });
      showToast(txt('healToast'));
      audio.heal();
      addRing(lantern.x, lantern.y, 14, 240, 0.85, '255,226,160', 3);
      addRing(dock.x, dock.y, 12, 130, 0.9, '255,226,160', 2.4);
      for (let i = 0; i < 18; i++) {
        const a = rand(0, TAU), sp = rand(30, 150);
        game.particles.push({
          kind: 'spark', x: dock.x, y: dock.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          life: rand(0.6, 1.2), maxLife: 1.2, size: rand(1.4, 3), color: '255,232,170', gravity: -10, drag: 1.1,
        });
      }
    } else {
      game.score += 1000;
      game.events.push({ type: 'bonus', score: game.score, t: +game.runTime.toFixed(2) });
      showToast(txt('bonusToast'));
      audio.bonus();
      addText(lantern.x, lantern.y - 82, '+1,000', '#ffe6a8', 25);
    }
  }
  hideHint();
  updateHud(true);
}

function onLost(s, kind, rock) {
  game.lives = Math.max(0, game.lives - 1);
  game.streak = 0; game.mult = 1; game.comboTimer = 0;
  game.shake = kind === 'wreck' ? 1 : 0.68;
  game.redFlash = 1;
  game.events.push({ type: kind, score: game.score, t: +game.runTime.toFixed(2), x: Math.round(s.x), y: Math.round(s.y) });
  const ex = clamp(s.x, 46, world.W - 46), ey = clamp(s.y, 110, world.H - 130);

  if (kind === 'wreck') {
    if (rock) addRing(rock.x, rock.y, rock.r * 0.6, 170, 0.65, '255,130,96', 2.4);
    for (let i = 0; i < 24; i++) {
      const a = rand(0, TAU), sp = rand(40, 220);
      game.particles.push({
        kind: 'debris', x: s.x + rand(-9, 9), y: s.y + rand(-9, 9),
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, life: rand(0.55, 1.15), maxLife: 1.15,
        size: rand(1.6, 4), color: pick(['196,144,93', '234,206,160', '255,138,100', '116,170,180']),
        gravity: 170, drag: 0.7, rot: rand(0, TAU), vr: rand(-9, 9),
      });
    }
    addRing(s.x, s.y, 8, 190, 0.6, '255,138,100', 2.2);
    addText(rock ? rock.x : ex, clamp((rock ? rock.y : s.y) - 30, 104, world.H - 150), txt('wreckText'), '#ff9b78', 24);
    audio.wreck();
  } else {
    for (let i = 0; i < 16; i++) {
      const a = rand(0, TAU), sp = rand(30, 150);
      game.particles.push({
        kind: 'spark', x: ex, y: ey, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: rand(0.5, 1.0), maxLife: 1.0, size: rand(1.2, 2.6),
        color: pick(['143,217,210', '200,235,235', '255,138,100']), gravity: 30, drag: 1.2,
      });
    }
    addRing(ex, ey, 8, 150, 0.65, '160,215,220', 2);
    addText(ex, clamp(ey - 22, 104, world.H - 150), txt('lostText'), '#ff9f82', 24);
    audio.lost();
  }

  updateHud();
  // Animate the flame that just went out.
  const lostEl = flameEls[Math.max(0, game.lives)];
  if (lostEl) {
    lostEl.classList.remove('just-lost'); void lostEl.offsetWidth; lostEl.classList.add('just-lost');
    setTimeout(() => lostEl.classList.remove('just-lost'), 650);
  }
  if (game.lives <= 0) beginDying();
}

export { onSaved, onLost };
