// Game mode state machine: title, playing, paused, dying, gameover.
import {
  titleBestEl, overScoreEl, overRescuedEl, overComboEl, overBestEl, newBestBadge,
  playBtn, againBtn, resumeBtn, hintEl,
} from '../core/dom.js';
import { world, runtime, game, demo, platform, keys, aim, pointer, lantern } from '../core/state.js';
import { BEST_KEY, COMBO_BASE } from '../core/constants.js';
import { clamp, rand, fmt } from '../core/math.js';
import { writeStore } from '../core/storage.js';
import { audio } from '../audio/sound-engine.js';
import { syncBeam } from './layout.js';
import { makeRocks } from './rocks.js';
import { normalizeAim } from './beam.js';
import { applyPanels } from '../ui/panels.js';
import { updateHud, updateMuteBtn, showHint, hideHint, hideToast } from '../ui/hud.js';
import { updateCloudStatus } from '../platform/ui.js';
import { submitRunScore } from '../platform/actions.js';

// =====================================================================
//  FLOW, HUD, EVENTS, SIMULATION
// =====================================================================
function setMode(next) {
  runtime.mode = next;
  if (platform.boardOpen) platform.boardOpen = false;
  document.body.dataset.mode = runtime.mode;
  applyPanels();
}

function resetTitle(focusPlay) {
  keys.clear();
  game.ships = []; game.particles = []; game.rings = []; game.texts = []; game.wakes = [];
  game.rocks = makeRocks();
  game.score = 0; game.rescued = 0; game.lives = 3; game.streak = 0; game.comboTimer = 0;
  game.comboMax = COMBO_BASE; game.mult = 1; game.maxMult = 1; game.shake = 0; game.redFlash = 0;
  game.lightning = 0; game.nextLightning = rand(8, 16); game.gameOverDelay = 0; game.lampPulse = 0;
  game.runTime = 0; game.beamAngle = -Math.PI / 2; game.beamFade = 1; game.hintOn = false; game.newBest = false;
  game.events = [];
  demo.timer = 0.3;
  hideHint(); hideToast();
  platform.overSeq += 1;
  platform.overStatus = null;
  updateCloudStatus();
  titleBestEl.textContent = fmt(game.best);
  updateHud();
  updateMuteBtn();
  setMode('title');
  if (focusPlay) requestAnimationFrame(() => { try { playBtn.focus({ preventScroll: true }); } catch (_) {} });
}

function resetWorld() {
  keys.clear();
  game.ships = []; game.particles = []; game.rings = []; game.texts = []; game.wakes = [];
  game.rocks = makeRocks();
  game.score = 0; game.rescued = 0; game.lives = 3; game.streak = 0;
  game.comboTimer = 0; game.comboMax = COMBO_BASE; game.mult = 1; game.maxMult = 1;
  game.spawnTimer = 0.35; game.runTime = 0; game.shake = 0; game.redFlash = 0;
  game.lightning = 0; game.nextLightning = rand(11, 19); game.gameOverDelay = 0;
  game.lampPulse = 0; game.hintOn = false; game.newBest = false;
  game.events = [];
  platform.overSeq += 1;
  platform.overStatus = null;
  updateCloudStatus();
  if (pointer.has) { aim.x = pointer.x; aim.y = pointer.y; }
  else { aim.x = lantern.x + world.W * 0.06; aim.y = lantern.y - Math.min(320, world.H * 0.4); }
  aim.x = clamp(aim.x, -20, world.W + 20); aim.y = clamp(aim.y, -20, world.H + 20);
  normalizeAim();
  game.beamAngle = Math.atan2(aim.y - lantern.y, aim.x - lantern.x);
  game.beamFade = 1;
  syncBeam();
  updateHud(true);
}

function startRun() {
  if (runtime.mode === 'playing' || runtime.mode === 'dying') return;
  audio.wakeRun();
  resetWorld();
  setMode('playing');
  showHint();
  updateHud(true);
}

function pause() {
  if (runtime.mode !== 'playing') return;
  keys.clear();
  hintEl.classList.remove('is-on');
  runtime.pausedDirty = true;
  setMode('paused');
  requestAnimationFrame(() => { try { resumeBtn.focus({ preventScroll: true }); } catch (_) {} });
}
function resume() {
  if (runtime.mode !== 'paused') return;
  keys.clear();
  setMode('playing');
  if (game.hintOn) hintEl.classList.add('is-on');
}
function toTitle() {
  resetTitle(true);
}

function showGameOver() {
  if (game.score > game.best) {
    game.best = game.score;
    writeStore(BEST_KEY, game.best);
    game.newBest = true;
  } else game.newBest = false;
  overScoreEl.textContent = fmt(game.score);
  overRescuedEl.textContent = String(game.rescued);
  overComboEl.textContent = '×' + game.maxMult;
  overBestEl.textContent = fmt(game.best);
  newBestBadge.hidden = !game.newBest;
  titleBestEl.textContent = fmt(game.best);
  updateHud();
  platform.overSeq += 1;
  const seq = platform.overSeq;
  if (platform.user) {
    if (game.score > 0) {
      platform.overStatus = { key: 'submitPending' };
      submitRunScore(game.score, game.rescued, game.maxMult, seq);
    } else {
      platform.overStatus = null;
    }
  } else {
    platform.overStatus = { key: 'guestCloudHint' };
  }
  updateCloudStatus();
  setMode('gameover');
  requestAnimationFrame(() => { try { againBtn.focus({ preventScroll: true }); } catch (_) {} });
}
function beginDying() {
  if (runtime.mode !== 'playing') return;
  keys.clear();
  game.gameOverDelay = 1.08;
  game.beamFade = 1;
  hideHint(); hideToast();
  setMode('dying');
}

export {
  setMode, resetTitle, resetWorld, startRun, pause, resume, toTitle, showGameOver, beginDying,
};
