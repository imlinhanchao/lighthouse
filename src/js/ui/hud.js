// HUD, toasts, hint and mute button updates.
import {
  titleBestEl, overBestEl, hudBestEl, comboFillEl, scoreEl,
  comboEl, comboMultEl, flameEls, livesEl, muteBtn, toastEl, hintEl,
} from '../core/dom.js';
import { game, runtime } from '../core/state.js';
import { txt, hintText } from '../core/i18n.js';
import { fmt, prefersReduced, clamp } from '../core/math.js';
import { audio } from '../audio/sound-engine.js';

function updateBestDisplays() {
  titleBestEl.textContent = fmt(game.best);
  overBestEl.textContent = fmt(game.best);
  hudBestEl.textContent = fmt(Math.max(game.best, game.score));
}

// ---------- HUD ----------
function updateComboBar() {
  const frac = game.comboMax > 0 ? clamp(game.comboTimer / game.comboMax, 0, 1) : 0;
  comboFillEl.style.transform = 'scaleX(' + frac.toFixed(3) + ')';
}
function popScore() {
  if (prefersReduced || !scoreEl.animate) return;
  try {
    scoreEl.animate(
      [{ transform: 'scale(1)' }, { transform: 'scale(1.13)' }, { transform: 'scale(1)' }],
      { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' }
    );
  } catch (_) {}
}
function updateHud(pop) {
  const scoreText = fmt(game.score);
  if (scoreEl.textContent !== scoreText) scoreEl.textContent = scoreText;
  hudBestEl.textContent = fmt(Math.max(game.best, game.score));
  for (let i = 0; i < flameEls.length; i++) flameEls[i].classList.toggle('is-lit', i < game.lives);
  livesEl.setAttribute('aria-label', txt('livesAria').replace('{n}', game.lives));
  const comboOn = game.mult >= 2 && game.comboTimer > 0 && (runtime.mode === 'playing' || runtime.mode === 'paused');
  comboEl.classList.toggle('is-on', comboOn);
  if (comboOn) comboMultEl.textContent = '×' + game.mult;
  updateComboBar();
  if (pop) popScore();
}
function updateMuteBtn() {
  muteBtn.classList.toggle('is-muted', audio.muted);
  muteBtn.setAttribute('aria-pressed', audio.muted ? 'true' : 'false');
  muteBtn.setAttribute('aria-label', txt(audio.muted ? 'unmuteAria' : 'muteAria'));
  muteBtn.title = txt(audio.muted ? 'unmuteHint' : 'muteHint');
}

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('is-on');
  clearTimeout(runtime.toastTimeout);
  runtime.toastTimeout = setTimeout(() => toastEl.classList.remove('is-on'), 2500);
}
function hideToast() {
  clearTimeout(runtime.toastTimeout);
  toastEl.classList.remove('is-on');
}
function showHint() {
  game.hintOn = true;
  game.hintTime = 7.5;
  hintEl.textContent = hintText();
  hintEl.classList.add('is-on');
}
function hideHint() {
  game.hintOn = false;
  game.hintTime = 0;
  hintEl.classList.remove('is-on');
}

export {
  updateBestDisplays, updateComboBar, popScore, updateHud, updateMuteBtn,
  showToast, hideToast, showHint, hideHint,
};
