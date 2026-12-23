// Platform-related DOM rendering: account pill, cloud status, leaderboard panel.
import {
  cloudStatusEl, loginBtn, loginBtnText, accountChip, accountName, accountInitial, accountAvatarImg, logoutBtn,
  boardLoginBtn, panelBoard, boardGuest, boardMain, boardTabs, boardRefreshBtn, boardTabPc, boardTabMobile,
  boardStateEl, boardList, boardMyRank,
} from '../core/dom.js';
import { platform, game } from '../core/state.js';
import { txt, formatText } from '../core/i18n.js';
import { fmt } from '../core/math.js';
import { BOARD_PC, BOARD_MOBILE, BOARD_PAGE_SIZE, DEVICE_BOARD } from '../core/constants.js';

function updateCloudStatus() {
  const st = platform.overStatus;
  if (!st || !st.key) { cloudStatusEl.hidden = true; cloudStatusEl.textContent = ''; return; }
  cloudStatusEl.hidden = false;
  cloudStatusEl.textContent = formatText(txt(st.key), st.vars || {});
}
function updateAccountUi() {
  if (!loginBtn || !accountChip) return;
  const user = platform.user;
  const pending = !!(platform.busy || platform.authChecking);
  if (user) {
    loginBtn.hidden = true;
    accountChip.hidden = false;
    const displayName = user.nickname || user.username || '';
    accountName.textContent = displayName;
    accountName.title = displayName;
    accountInitial.textContent = (displayName.trim().charAt(0) || '灯').toUpperCase();
    const avatar = typeof user.avatar === 'string' ? user.avatar.trim() : '';
    if (avatar) {
      if (accountAvatarImg.dataset.src !== avatar) {
        accountAvatarImg.dataset.src = avatar;
        accountAvatarImg.hidden = true;
        accountInitial.style.visibility = 'visible';
        accountAvatarImg.onload = () => {
          if (accountAvatarImg.dataset.src !== avatar) return;
          accountAvatarImg.hidden = false;
          accountInitial.style.visibility = 'hidden';
        };
        accountAvatarImg.onerror = () => {
          if (accountAvatarImg.dataset.src !== avatar) return;
          accountAvatarImg.hidden = true;
          accountInitial.style.visibility = 'visible';
        };
        accountAvatarImg.src = avatar;
      }
    } else {
      delete accountAvatarImg.dataset.src;
      accountAvatarImg.hidden = true;
      accountAvatarImg.removeAttribute('src');
      accountInitial.style.visibility = 'visible';
    }
    logoutBtn.disabled = pending;
  } else {
    accountChip.hidden = true;
    loginBtn.hidden = false;
    loginBtn.disabled = pending;
    loginBtnText.textContent = txt(pending ? 'loggingIn' : 'login');
    accountName.textContent = '';
    delete accountAvatarImg.dataset.src;
    accountAvatarImg.hidden = true;
    accountAvatarImg.removeAttribute('src');
  }
  if (boardLoginBtn) {
    boardLoginBtn.disabled = pending;
    boardLoginBtn.textContent = txt(pending ? 'loggingIn' : 'login');
  }
}
function updateBoardUi() {
  if (!panelBoard) return;
  const user = platform.user;
  const b = platform.board;
  boardGuest.hidden = !!user;
  boardMain.hidden = !user;
  boardTabs.hidden = !user;
  boardRefreshBtn.hidden = !user;
  boardRefreshBtn.disabled = !!b.loading;
  const activeBoard = b.active === BOARD_MOBILE ? BOARD_MOBILE : BOARD_PC;
  boardTabPc.classList.toggle('is-active', activeBoard === BOARD_PC);
  boardTabMobile.classList.toggle('is-active', activeBoard === BOARD_MOBILE);
  boardTabPc.setAttribute('aria-selected', activeBoard === BOARD_PC ? 'true' : 'false');
  boardTabMobile.setAttribute('aria-selected', activeBoard === BOARD_MOBILE ? 'true' : 'false');
  let stateKey = '';
  if (b.error === 'expired') stateKey = 'boardSessionExpired';
  else if (user && b.error) stateKey = 'boardError';
  else if (user && b.loading && !b.data) stateKey = 'boardLoading';
  else if (user && b.data && Array.isArray(b.data.items) && b.data.items.length === 0) stateKey = 'boardEmpty';
  boardStateEl.hidden = !stateKey;
  boardStateEl.textContent = stateKey ? txt(stateKey) : '';
  while (boardList.firstChild) boardList.removeChild(boardList.firstChild);
  boardMyRank.hidden = true;
  boardMyRank.textContent = '';
  if (!user || !b.data) return;
  const items = Array.isArray(b.data.items) ? b.data.items : [];
  boardMyRank.hidden = false;
  if (b.data.myRank != null) {
    boardMyRank.textContent = formatText(txt('boardMyRank'), {
      rank: b.data.myRank,
      total: Number.isFinite(Number(b.data.total)) ? b.data.total : items.length,
    });
  } else if (activeBoard === DEVICE_BOARD) {
    boardMyRank.textContent = formatText(txt('boardUnranked'), { best: fmt(game.best) });
  } else {
    boardMyRank.textContent = txt('boardOtherUnranked');
  }
  for (const item of items) {
    if (!item || typeof item !== 'object') continue;
    const row = document.createElement('div');
    const isMe = user && item.userId != null && String(item.userId) === String(user.id);
    const rankNum = Number(item.rank);
    row.className = 'board-row' + (isMe ? ' is-me' : '') + (rankNum > 0 && rankNum <= 3 ? ' is-podium' : '');
    row.setAttribute('role', 'listitem');
    const rankEl = document.createElement('span'); rankEl.className = 'board-rank';
    rankEl.textContent = Number.isFinite(rankNum) ? String(rankNum) : '';
    if (Number.isFinite(rankNum)) rankEl.setAttribute('aria-label', formatText(txt('boardRankAria'), { rank: rankNum }));
    const avatarEl = document.createElement('span'); avatarEl.className = 'board-avatar'; avatarEl.setAttribute('aria-hidden', 'true');
    const nick = typeof item.nickname === 'string' ? item.nickname : '';
    const initialEl = document.createElement('span');
    initialEl.textContent = (nick.trim().charAt(0) || '·').toUpperCase();
    avatarEl.appendChild(initialEl);
    const avatarUrl = typeof item.avatar === 'string' ? item.avatar.trim() : '';
    if (avatarUrl) {
      const img = document.createElement('img');
      img.alt = ''; img.loading = 'lazy'; img.referrerPolicy = 'no-referrer';
      img.style.opacity = '0';
      img.onload = () => { img.style.opacity = '1'; initialEl.style.visibility = 'hidden'; };
      img.onerror = () => { img.remove(); initialEl.style.visibility = 'visible'; };
      img.src = avatarUrl;
      avatarEl.appendChild(img);
    }
    const whoEl = document.createElement('span'); whoEl.className = 'board-who';
    const nameEl = document.createElement('span'); nameEl.className = 'board-name';
    nameEl.textContent = nick || '—';
    whoEl.appendChild(nameEl);
    const md = item.metadata;
    if (md && typeof md === 'object' && Number.isFinite(Number(md.rescued)) && Number.isFinite(Number(md.combo))) {
      const metaEl = document.createElement('span'); metaEl.className = 'board-meta';
      metaEl.textContent = formatText(txt('boardMeta'), { rescued: Number(md.rescued), combo: Number(md.combo) });
      whoEl.appendChild(metaEl);
    }
    const ptsEl = document.createElement('span'); ptsEl.className = 'board-score';
    const scoreNum = Number(item.score);
    ptsEl.textContent = fmt(Number.isFinite(scoreNum) ? scoreNum : 0);
    row.appendChild(rankEl); row.appendChild(avatarEl); row.appendChild(whoEl); row.appendChild(ptsEl);
    boardList.appendChild(row);
  }
}
function normalizeBoardData(data) {
  if (!data || typeof data !== 'object') return { total: 0, page: 1, pageSize: BOARD_PAGE_SIZE, items: [], myRank: null };
  const items = Array.isArray(data.items) ? data.items.filter((it) => it && typeof it === 'object').map((it) => ({
    rank: Number(it.rank),
    userId: it.userId != null ? String(it.userId) : '',
    nickname: typeof it.nickname === 'string' ? it.nickname : '',
    avatar: typeof it.avatar === 'string' ? it.avatar : '',
    score: Number(it.score),
    metadata: it.metadata && typeof it.metadata === 'object' ? it.metadata : null,
    achievedAt: typeof it.achievedAt === 'string' ? it.achievedAt : '',
  })) : [];
  const myRank = data.myRank == null ? null : Number(data.myRank);
  const total = Number(data.total);
  return {
    board: typeof data.board === 'string' ? data.board : platform.board.active,
    total: Number.isFinite(total) ? total : items.length,
    page: Number.isFinite(Number(data.page)) ? Number(data.page) : 1,
    pageSize: Number.isFinite(Number(data.pageSize)) ? Number(data.pageSize) : BOARD_PAGE_SIZE,
    items,
    myRank: Number.isFinite(myRank) ? myRank : null,
  };
}

export { updateCloudStatus, updateAccountUi, updateBoardUi, normalizeBoardData };
