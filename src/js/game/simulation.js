// Per-mode simulation updates: title demo, active run, dying transition.
import { world, runtime, game, demo, aim, keys, pointer, lantern } from '../core/state.js';
import { BEAM_EASE } from '../core/constants.js';
import { clamp, rand, angleTowards } from '../core/math.js';
import { audio } from '../audio/sound-engine.js';
import { syncBeam } from './layout.js';
import { normalizeAim } from './beam.js';
import { spawnShip, stepShip } from './ships.js';
import { onSaved, onLost } from './scoring.js';
import { showGameOver } from './flow.js';
import { updateEffects } from './effects.js';
import { hideHint, updateHud, updateComboBar } from '../ui/hud.js';

// ---------- Simulation ----------
function updateAmbient(dt) {
  game.lightning = Math.max(0, game.lightning - dt * 2.7);
  if (runtime.mode === 'playing' || runtime.mode === 'title') {
    game.nextLightning -= dt;
    if (game.nextLightning <= 0) {
      game.lightning = 1;
      audio.thunder();
      game.nextLightning = rand(13, 27);
    }
  }
}

function updateTitle(dt) {
  const sweep = -Math.PI / 2 + Math.sin(runtime.clock * 0.38) * 0.68 + Math.sin(runtime.clock * 0.13 + 1) * 0.1;
  game.beamAngle = angleTowards(game.beamAngle, sweep, 1 - Math.exp(-dt * 2.2));
  game.beamFade = 1;
  syncBeam();
  demo.timer -= dt;
  if (demo.timer <= 0 && game.ships.length < 4) {
    spawnShip(true);
    demo.timer = rand(2.2, 3.4);
  }
  for (let i = game.ships.length - 1; i >= 0; i--) {
    const s = game.ships[i];
    stepShip(s, dt, true);
    if (s.dead) game.ships.splice(i, 1);
  }
}

function updatePlaying(dt) {
  game.runTime += dt;
  // Aim
  if (runtime.inputMode === 'pointer') {
    if (pointer.has && pointer.over) {
      aim.x = clamp(pointer.x, -20, world.W + 20);
      aim.y = clamp(pointer.y, -20, world.H + 20);
      normalizeAim();
    }
  } else {
    let ax = 0, ay = 0;
    if (keys.has('arrowleft') || keys.has('a')) ax -= 1;
    if (keys.has('arrowright') || keys.has('d')) ax += 1;
    if (keys.has('arrowup') || keys.has('w')) ay -= 1;
    if (keys.has('arrowdown') || keys.has('s')) ay += 1;
    if (ax || ay) {
      const len = Math.hypot(ax, ay) || 1;
      const sp = Math.max(460, Math.min(world.W, world.H) * 0.72);
      aim.x = clamp(aim.x + (ax / len) * sp * dt, -20, world.W + 20);
      aim.y = clamp(aim.y + (ay / len) * sp * dt, -20, world.H + 20);
      normalizeAim();
    }
  }
  const wantAngle = Math.atan2(aim.y - lantern.y, aim.x - lantern.x);
  game.beamAngle = angleTowards(game.beamAngle, wantAngle, 1 - Math.exp(-dt * BEAM_EASE));
  game.beamFade = 1;
  syncBeam();

  // Combo timer
  if (game.comboTimer > 0) {
    game.comboTimer -= dt;
    if (game.comboTimer <= 0) {
      game.comboTimer = 0; game.streak = 0; game.mult = 1;
      updateHud();
    }
  }
  // Hint
  if (game.hintOn) {
    game.hintTime -= dt;
    if (game.hintTime <= 0) hideHint();
  }

  // Spawning
  const cap = Math.min(6, 2 + Math.floor(game.rescued / 3));
  game.spawnTimer -= dt;
  if (game.spawnTimer <= 0 && game.ships.length < cap) {
    spawnShip(false);
    game.spawnTimer = Math.max(1.05, 2.7 - game.rescued * 0.1) * rand(0.9, 1.1);
  }

  // Ships
  for (let i = game.ships.length - 1; i >= 0; i--) {
    const s = game.ships[i];
    const ev = stepShip(s, dt, false);
    if (ev) {
      s.dead = true;
      game.ships.splice(i, 1);
      if (ev.type === 'saved') onSaved(s);
      else if (ev.type === 'wreck') onLost(s, 'wreck', ev.rock);
      else onLost(s, 'lost');
      if (runtime.mode !== 'playing') break;
    }
  }
  updateComboBar();
}

function updateDying(dt) {
  game.gameOverDelay -= dt;
  game.beamFade = Math.max(0, game.beamFade - dt * 1.75);
  if (game.gameOverDelay <= 0) showGameOver();
}

function update(dt) {
  updateAmbient(dt);
  if (runtime.mode === 'title') updateTitle(dt);
  else if (runtime.mode === 'playing') updatePlaying(dt);
  else if (runtime.mode === 'dying') updateDying(dt);
  updateEffects(dt);
}

export { updateAmbient, updateTitle, updatePlaying, updateDying, update };
