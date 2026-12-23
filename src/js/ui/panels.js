// Panel / overlay visibility driven by the current mode and leaderboard state.
import {
  hud, panelTitle, panelPause, panelOver, panelBoard, overlayEl,
} from '../core/dom.js';
import { runtime, platform } from '../core/state.js';

function applyPanels() {
  const board = platform.boardOpen;
  hud.classList.toggle('is-visible', runtime.mode === 'playing' || runtime.mode === 'paused' || runtime.mode === 'dying' || runtime.mode === 'gameover');
  hud.inert = runtime.mode === 'title' || board;
  panelTitle.hidden = board || runtime.mode !== 'title';
  panelPause.hidden = board || runtime.mode !== 'paused';
  panelOver.hidden = board || runtime.mode !== 'gameover';
  panelBoard.hidden = !board;
  overlayEl.hidden = runtime.mode === 'playing' || runtime.mode === 'dying';
  overlayEl.dataset.panel = board ? 'leaderboard' : runtime.mode === 'gameover' ? 'gameover' : runtime.mode === 'paused' ? 'paused' : 'title';
}

export { applyPanels };
