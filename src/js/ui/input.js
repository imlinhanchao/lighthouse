// DOM input bindings: pointer, keyboard, buttons and viewport change watchers.
import {
  canvas, playBtn, againBtn, titleBtn, resumeBtn, pauseBtn, muteBtn, loginBtn, logoutBtn,
  boardBtnTitle, boardBtnOver, boardTabPc, boardTabMobile, boardLoginBtn, boardRefreshBtn, boardBackBtn,
} from '../core/dom.js';
import { runtime, pointer, keys, platform } from '../core/state.js';
import { BOARD_PC, BOARD_MOBILE } from '../core/constants.js';
import { audio } from '../audio/sound-engine.js';
import { toggleLanguage } from '../core/i18n.js';
import { startRun, pause, resume, toTitle } from '../game/flow.js';
import {
  handleLogin, handleLogout, openLeaderboard, switchBoard, loadLeaderboard, closeLeaderboard,
} from '../platform/actions.js';
import { updateMuteBtn } from './hud.js';
import { resize } from '../game/layout.js';

export function bindInput() {
  window.addEventListener('pointermove', (e) => {
    pointer.x = e.clientX; pointer.y = e.clientY; pointer.has = true;
    pointer.over = e.target === canvas;
    if (e.target === canvas && e.pointerType === 'mouse' && runtime.mode === 'playing') runtime.inputMode = 'pointer';
  }, { passive: true });
  window.addEventListener('pointerdown', (e) => {
    pointer.x = e.clientX; pointer.y = e.clientY; pointer.has = true;
    pointer.over = e.target === canvas;
    if (e.pointerType === 'touch' || e.pointerType === 'pen') runtime.coarsePointer = true;
    if (e.target === canvas && runtime.mode === 'playing') runtime.inputMode = 'pointer';
    audio.unlock();
  }, { passive: true });
  canvas.addEventListener('pointerleave', () => { pointer.over = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  const MOVE_KEYS = ['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'a', 'd', 'w', 's'];
  window.addEventListener('keydown', (e) => {
    const k = e.key;
    const lower = k.toLowerCase();
    const onButton = e.target && e.target.tagName === 'BUTTON';
    if (platform.boardOpen) {
      if (k === 'Escape') { e.preventDefault(); closeLeaderboard(); }
      return;
    }
    if ((k === 'Enter' || k === ' ') && onButton) {
      if (e.target === titleBtn) { e.preventDefault(); toTitle(); return; }
      // Primary buttons are the default action for Enter/Space in every state.
      const primary = e.target === playBtn || e.target === againBtn || e.target === resumeBtn;
      if (!primary) return;
    }
    if (k === 'Enter' || k === ' ') {
      if (runtime.mode === 'title' || runtime.mode === 'gameover') {
        if (runtime.mode === 'gameover' && onButton && e.target !== againBtn) return;
        e.preventDefault(); startRun(); return;
      }
      if (runtime.mode === 'paused') { e.preventDefault(); resume(); return; }
    }
    if (k === 'Escape' || lower === 'p') {
      if (runtime.mode === 'playing') { e.preventDefault(); pause(); }
      else if (runtime.mode === 'paused') { e.preventDefault(); resume(); }
      else if (runtime.mode === 'gameover') { e.preventDefault(); toTitle(); }
      return;
    }
    if (lower === 'm') {
      audio.unlock();
      const muted = audio.toggleMute();
      updateMuteBtn();
      if (!muted && runtime.mode === 'playing') audio.startAmbience();
      return;
    }
    if (runtime.mode === 'playing' && MOVE_KEYS.includes(lower)) {
      keys.add(lower);
      runtime.inputMode = 'keyboard';
      e.preventDefault();
    }
  });
  window.addEventListener('keyup', (e) => { keys.delete(e.key.toLowerCase()); });
  window.addEventListener('blur', () => {
    keys.clear();
    if (runtime.mode === 'playing') pause();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { keys.clear(); if (runtime.mode === 'playing') pause(); }
  });

  playBtn.addEventListener('click', startRun);
  againBtn.addEventListener('click', startRun);
  titleBtn.addEventListener('click', toTitle);
  resumeBtn.addEventListener('click', resume);
  pauseBtn.addEventListener('click', pause);
  loginBtn.addEventListener('click', () => handleLogin(false));
  logoutBtn.addEventListener('click', handleLogout);
  boardBtnTitle.addEventListener('click', (e) => openLeaderboard(e.currentTarget));
  boardBtnOver.addEventListener('click', (e) => openLeaderboard(e.currentTarget));
  boardTabPc.addEventListener('click', () => switchBoard(BOARD_PC));
  boardTabMobile.addEventListener('click', () => switchBoard(BOARD_MOBILE));
  boardLoginBtn.addEventListener('click', () => handleLogin(true));
  boardRefreshBtn.addEventListener('click', () => loadLeaderboard());
  boardBackBtn.addEventListener('click', closeLeaderboard);
  document.querySelectorAll('.lang-pill').forEach((btn) => btn.addEventListener('click', toggleLanguage));
  muteBtn.addEventListener('click', () => {
    audio.unlock();
    const muted = audio.toggleMute();
    updateMuteBtn();
    if (!muted && runtime.mode === 'playing') audio.startAmbience();
  });

  // Mobile viewports fire resize/scroll repeatedly while toolbars slide away or
  // the device rotates, so coalesce them into one relayout per frame.
  function scheduleResize() {
    if (runtime.resizeRaf) return;
    runtime.resizeRaf = requestAnimationFrame(() => { runtime.resizeRaf = 0; resize(); });
  }
  window.addEventListener('resize', scheduleResize);
  window.addEventListener('orientationchange', () => {
    scheduleResize();
    setTimeout(scheduleResize, 120);
    setTimeout(scheduleResize, 350);
  });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', scheduleResize);
    window.visualViewport.addEventListener('scroll', scheduleResize);
  }
  window.addEventListener('pageshow', scheduleResize);
}
