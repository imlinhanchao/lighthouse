// Platform actions: auth, cloud archive, score submission, leaderboard requests.
import { platform, game, runtime, archiveState } from '../core/state.js';
import {
  boardBtnTitle, boardBtnOver, boardBackBtn, boardLoginBtn,
} from '../core/dom.js';
import { txt } from '../core/i18n.js';
import { fmt } from '../core/math.js';
import { writeStore } from '../core/storage.js';
import {
  GAME_KEY, PLATFORM_BASE, SIGN_SECRET, BOARD_PC, BOARD_MOBILE, BOARD_PAGE_SIZE, DEVICE_BOARD, BEST_KEY,
} from '../core/constants.js';
import { locationParams, stripUrlParams, buildReturnUrl } from './url.js';
import { updateCloudStatus, updateAccountUi, updateBoardUi, normalizeBoardData } from './ui.js';
import { applyPanels } from '../ui/panels.js';
import { showToast, updateHud, updateBestDisplays } from '../ui/hud.js';

function isAuthError(err) {
  const msg = String((err && err.message) || err || '');
  return /Invalid Token|Unauthorized|HTTP Error:\s*401/i.test(msg);
}
let realtimeSdk = null;
function connectRealtime() {
  const sdk = platform.sdk;
  if (!sdk || !platform.user || realtimeSdk === sdk) return;
  try {
    sdk.connectRealtime();
    realtimeSdk = sdk;
  } catch (_) {
    realtimeSdk = null;
  }
}
function disconnectRealtime() {
  const sdk = platform.sdk;
  if (!sdk) return;
  if (realtimeSdk === sdk) realtimeSdk = null;
  try {
    if (sdk.ws && typeof sdk.ws.close === 'function') sdk.ws.close();
  } catch (_) {}
}
function parseArchive(content) {
  try {
    const data = JSON.parse(content);
    if (!data || typeof data !== 'object') return null;
    const best = Number(data.best);
    if (!Number.isFinite(best)) return null;
    return { v: Number(data.v) || 1, best: Math.max(0, Math.floor(best)) };
  } catch (_) { return null; }
}

async function loadLeaderboard(boardName) {
  const sdk = platform.sdk;
  const user = platform.user;
  const b = platform.board;
  const targetBoard = boardName === BOARD_PC || boardName === BOARD_MOBILE ? boardName : b.active;
  if (!sdk || !user) { b.loading = false; updateBoardUi(); return; }
  if (b.loading && boardName === undefined) return;
  const seq = ++b.seq;
  b.loading = true;
  b.error = null;
  updateBoardUi();
  let nextError = null;
  let nextData = null;
  try {
    const data = await sdk.getLeaderboard({ board: targetBoard, page: 1, pageSize: BOARD_PAGE_SIZE });
    nextData = normalizeBoardData(data);
    if (!nextData.board) nextData.board = targetBoard;
  } catch (err) {
    if (isAuthError(err)) { await invalidateSession(); nextError = 'expired'; }
    else nextError = 'network';
  }
  if (seq !== b.seq) return;
  b.loading = false;
  if (platform.user !== user) { b.error = nextError; b.data = null; updateBoardUi(); return; }
  if (nextError) b.error = nextError;
  else { b.data = nextData; b.error = null; }
  updateBoardUi();
}
function switchBoard(boardName) {
  if (boardName !== BOARD_PC && boardName !== BOARD_MOBILE) return;
  const b = platform.board;
  if (b.active === boardName) return;
  b.active = boardName;
  b.data = null;
  b.error = null;
  b.loading = false;
  b.seq++;
  updateBoardUi();
  if (platform.user) loadLeaderboard(boardName);
}
function openLeaderboard(opener) {
  if (runtime.mode !== 'title' && runtime.mode !== 'gameover') return;
  platform.boardOpen = true;
  platform.boardOpener = opener || null;
  platform.board.active = DEVICE_BOARD;
  platform.board.data = null;
  platform.board.error = null;
  platform.board.loading = false;
  platform.board.seq++;
  applyPanels();
  updateBoardUi();
  if (platform.user) loadLeaderboard();
  requestAnimationFrame(() => {
    try { (platform.user ? boardBackBtn : boardLoginBtn).focus({ preventScroll: true }); } catch (_) {}
  });
}
function closeLeaderboard() {
  if (!platform.boardOpen) return;
  platform.boardOpen = false;
  platform.board.seq++;
  platform.board.loading = false;
  applyPanels();
  const target = platform.boardOpener && document.contains(platform.boardOpener)
    ? platform.boardOpener
    : (runtime.mode === 'gameover' ? boardBtnOver : boardBtnTitle);
  requestAnimationFrame(() => { try { target.focus({ preventScroll: true }); } catch (_) {} });
}
async function handleLogin(openBoardAfter) {
  if (platform.busy) return;
  if (!platform.sdk) { showToast(txt('platformUnavailable')); return; }
  platform.busy = true;
  updateAccountUi();
  updateBoardUi();
  try {
    const extra = { auth: '1' };
    if (openBoardAfter) extra.board = '1';
    await platform.sdk.login(buildReturnUrl(extra));
    platform.busy = false;
    updateAccountUi();
    updateBoardUi();
  } catch (_) {
    platform.busy = false;
    updateAccountUi();
    updateBoardUi();
    showToast(txt('loginFailed'));
  }
}
async function invalidateSession() {
  disconnectRealtime();
  try { if (platform.sdk) await platform.sdk.logout(); } catch (_) {}
  platform.user = null;
  platform.board.data = null;
  updateAccountUi();
}
async function handleLogout() {
  if (!platform.sdk || platform.busy) return;
  platform.busy = true;
  updateAccountUi();
  disconnectRealtime();
  try { await platform.sdk.logout(); } catch (_) {}
  platform.user = null;
  platform.busy = false;
  platform.board.data = null;
  platform.board.error = null;
  platform.board.loading = false;
  platform.board.seq++;
  if (runtime.mode === 'gameover') platform.overStatus = { key: 'guestCloudHint' };
  updateAccountUi();
  updateBoardUi();
  updateCloudStatus();
}
function saveArchiveBest() {
  if (!platform.user || !platform.sdk) return Promise.resolve();
  const user = platform.user;
  archiveState.saveChain = archiveState.saveChain.then(async () => {
    if (!platform.sdk || platform.user !== user) return;
    try { await platform.sdk.saveArchive(JSON.stringify({ v: 1, best: game.best })); } catch (_) {}
  }).catch(() => {});
  return archiveState.saveChain;
}
async function submitLeaderboardScore(score, metadata) {
  const sdk = platform.sdk;
  const user = platform.user;
  if (!sdk || !user) throw new Error('Not signed in');
  const options = { board: DEVICE_BOARD };
  if (metadata && typeof metadata === 'object') options.metadata = metadata;
  const result = await sdk.submitScore(score, options);
  const cloudScore = Number(result && result.score);
  if (platform.user === user) {
    if (Number.isFinite(cloudScore) && cloudScore > game.best) {
      game.best = Math.floor(cloudScore);
      writeStore(BEST_KEY, game.best);
    }
    updateBestDisplays();
    updateHud();
    await saveArchiveBest();
  }
  return result && typeof result === 'object' ? result : { score, updated: false };
}
async function submitRunScore(score, rescued, combo, seq) {
  try {
    const result = await submitLeaderboardScore(score, { rescued, combo });
    if (seq === platform.overSeq) {
      if (result && result.updated) platform.overStatus = { key: 'submitUpdated' };
      else {
        const cloudScore = Number(result && result.score);
        platform.overStatus = { key: 'submitBest', vars: { score: fmt(Number.isFinite(cloudScore) ? cloudScore : game.best) } };
      }
      updateCloudStatus();
    }
  } catch (err) {
    if (isAuthError(err)) await invalidateSession();
    if (seq === platform.overSeq) platform.overStatus = { key: 'submitFailed' };
    updateCloudStatus();
  }
}
async function syncOnLogin(justLoggedIn) {
  const sdk = platform.sdk;
  if (!sdk || !platform.user) return;
  let archiveLoaded = false;
  let hasValidArchive = false;
  let cloudBest = 0;
  try {
    const arc = await sdk.getArchive();
    archiveLoaded = true;
    if (arc && typeof arc.content === 'string') {
      const parsed = parseArchive(arc.content);
      if (parsed) { hasValidArchive = true; cloudBest = parsed.best; }
    }
  } catch (_) {}
  if (archiveLoaded && platform.user) {
    if (cloudBest > game.best) {
      game.best = cloudBest;
      writeStore(BEST_KEY, game.best);
      updateBestDisplays();
      updateHud();
    } else if (game.best > cloudBest || (game.best > 0 && !hasValidArchive)) {
      await saveArchiveBest();
    }
  }
  if (justLoggedIn && platform.user && game.best > 0) {
    try { await submitLeaderboardScore(game.best, null); } catch (_) {}
  }
}
async function initPlatform() {
  const lib = window.FishpiPlay;
  if (!lib || typeof lib.GameSDK !== 'function') {
    updateAccountUi();
    updateBoardUi();
    return;
  }
  try {
    platform.sdk = new lib.GameSDK(GAME_KEY, PLATFORM_BASE, SIGN_SECRET);
  } catch (_) {
    platform.sdk = null;
    updateAccountUi();
    updateBoardUi();
    return;
  }
  const params = locationParams();
  const hasAuth = params.has('openid.ns');
  const justLoggedIn = params.get('auth') === '1';
  const wantBoard = justLoggedIn && params.get('board') === '1';
  if (hasAuth) {
    platform.busy = true;
    updateAccountUi();
    updateBoardUi();
    try {
      const ok = await platform.sdk.initAuth();
      if (ok) return;
      showToast(txt('loginFailed'));
    } catch (_) {
      showToast(txt('loginFailed'));
    }
    platform.busy = false;
    stripUrlParams((k) => k.startsWith('openid.') || k === 'redirect' || k === 'auth' || k === 'board');
  } else if (params.has('auth') || params.has('board') || params.has('redirect')
    || Array.from(params.keys()).some((k) => k.startsWith('openid.'))) {
    stripUrlParams((k) => k.startsWith('openid.') || k === 'redirect' || k === 'auth' || k === 'board');
  }
  if (platform.sdk.getToken()) {
    platform.authChecking = true;
    updateAccountUi();
    updateBoardUi();
    try {
      platform.user = await platform.sdk.getUserProfile();
      connectRealtime();
      await syncOnLogin(justLoggedIn);
    } catch (err) {
      disconnectRealtime();
      if (isAuthError(err)) { try { await platform.sdk.logout(); } catch (_) {} }
      platform.user = null;
    }
    platform.authChecking = false;
    updateAccountUi();
    updateBoardUi();
    updateCloudStatus();
  }
  if (justLoggedIn && platform.user && wantBoard) openLeaderboard(boardBtnTitle);
}

export {
  isAuthError, parseArchive, loadLeaderboard, switchBoard, openLeaderboard, closeLeaderboard,
  handleLogin, invalidateSession, handleLogout, saveArchiveBest, submitLeaderboardScore,
  submitRunScore, syncOnLogin, initPlatform, connectRealtime, disconnectRealtime,
};
