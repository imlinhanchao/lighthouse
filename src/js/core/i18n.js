// Internationalisation: dictionary, language detection, DOM application.
import { LANG_KEY } from './constants.js';
import { readStore, writeStore } from './storage.js';
import { canvas, hud, pauseBtn, hintEl } from './dom.js';
import { runtime } from './state.js';

const I18N = {
  en: {
    docTitle: 'Harborlight — A Lighthouse in the Storm',
    canvasAria: 'Harborlight: a lighthouse on a dark bay at night. Sweep its beam across the water to guide lost ships home.',
    hudAria: 'Game status',
    eyebrow: 'Light gathered', combo: 'Combo', best: 'Best',
    kicker: 'A lighthouse in the storm', titleA: 'Harbor', titleB: 'light',
    tagline: 'The night is wide and the rocks are hungry. Sweep your beam across the bay and bring the lost ships home.',
    play: 'Light the lamp',
    step1: '<strong>Aim</strong>Move your mouse or drag a finger across the water. Arrow keys or WASD work too.',
    step2: '<strong>Guide</strong>Keep a ship in your beam: it turns for home, safe from rocks, into the harbor light.',
    step3: '<strong>Hold</strong>Wrecked or lost ships dim a flame. Three gone and the harbor goes dark.',
    bestRun: 'Best run', streakGoal: 'Rescue six in a row to win back a flame',
    overKicker: 'The lamp has gone dark', overTitle: 'The harbor falls silent.',
    overSub: 'Three flames lost to the storm. The bay remembers every ship you brought home.',
    statLight: 'Light gathered', statShips: 'Ships saved', statCombo: 'Best combo', newBest: 'New best run',
    again: 'Sail again', toTitle: 'Back to title',
    pauseKicker: 'Still night', pausedHeading: 'Paused', pauseBody: 'The ships wait where you left them.', resume: 'Keep watch',
    hintMouse: 'Aim with your mouse · Keep a ship in your beam to guide it home',
    hintTouch: 'Drag across the water · Keep a ship in your beam to guide it home',
    healToast: 'A flame returns to the lamp', bonusToast: 'The lamp blazes — bonus 1,000',
    wreckText: 'WRECKED', lostText: 'LOST',
    livesAria: '{n} of 3 flames lit',
    pauseAria: 'Pause game', pauseHint: 'Pause (P)',
    muteAria: 'Mute sound', unmuteAria: 'Unmute sound', muteHint: 'Mute (M)', unmuteHint: 'Unmute (M)',
    langLabel: '中文', langAria: 'Switch to Chinese', langHint: 'Switch to Chinese',
    login: 'Sign in', loggingIn: 'Connecting…', logout: 'Sign out',
    leaderboard: 'Leaderboard',
    boardHeading: 'Keepers of the light', boardSub: 'The brightest runs on the bay.',
    boardPc: 'PC', boardMobile: 'Mobile',
    boardLoginPrompt: 'Sign in to see the leaderboard.',
    boardLoading: 'Loading the leaderboard…',
    boardEmpty: 'No scores yet. Light the lamp and be the first.',
    boardError: 'Could not load the leaderboard. Check your connection and try again.',
    boardSessionExpired: 'Your session expired. Please sign in again.',
    boardMyRank: 'Your rank: #{rank} of {total}',
    boardUnranked: 'Not on the board yet · Best {best}',
    boardOtherUnranked: 'Not on this board yet',
    boardRankAria: 'Rank {rank}',
    boardMeta: 'Rescued {rescued} · Best combo ×{combo}',
    refresh: 'Refresh', back: 'Back',
    submitPending: 'Sending your score…', submitUpdated: 'New leaderboard best!',
    submitBest: 'Cloud best: {score}',
    submitFailed: 'Could not submit to the platform. Your local best is safe.',
    guestCloudHint: 'Sign in from the title screen to save to the cloud and join the leaderboard.',
    loginFailed: 'Sign-in failed. Please try again.',
    platformUnavailable: 'The platform is unavailable right now.',
  },
  zh: {
    docTitle: '海港灯火 — 暴风雨中的灯塔',
    canvasAria: '海港灯火：夜色中的海湾与灯塔。扫动光束，为迷航的船引航回家。',
    hudAria: '游戏状态',
    eyebrow: '收集光亮', combo: '连击', best: '最佳',
    kicker: '暴风雨中的灯塔', titleA: '海港', titleB: '灯火',
    tagline: '夜海无边，礁石暗藏。扫动光束，把迷途的船带回港湾。',
    play: '点亮灯塔',
    step1: '<strong>瞄准</strong>移动鼠标，或用手指在水面上拖动。方向键或 WASD 也可以。',
    step2: '<strong>引航</strong>让船留在光束里：它会转向回港，避开礁石，驶向港口的灯火。',
    step3: '<strong>坚守</strong>触礁或漂出画面的船会熄灭一盏火焰。三盏全灭，海港陷入黑暗。',
    bestRun: '最佳纪录', streakGoal: '连续救回六艘船，可重燃一盏火焰',
    overKicker: '灯塔已经熄灭', overTitle: '海港重归寂静。',
    overSub: '三盏火焰已被风暴吞没。海湾会记得你带回的每一艘船。',
    statLight: '收集光亮', statShips: '救回船只', statCombo: '最高连击', newBest: '新纪录',
    again: '再次启航', toTitle: '返回标题',
    pauseKicker: '夜色暂歇', pausedHeading: '已暂停', pauseBody: '船只都停在原地，等你回来。', resume: '继续守望',
    hintMouse: '移动鼠标瞄准 · 让船留在光束里，为它引航回港',
    hintTouch: '在水面上拖动光束 · 让船留在光束里，引它回港',
    healToast: '一盏火焰重新亮起', bonusToast: '灯塔大放光明 — 奖励 1,000',
    wreckText: '触礁', lostText: '漂失',
    livesAria: '还剩 {n} 盏火焰（共 3 盏）',
    pauseAria: '暂停游戏', pauseHint: '暂停 (P)',
    muteAria: '静音', unmuteAria: '取消静音', muteHint: '静音 (M)', unmuteHint: '取消静音 (M)',
    langLabel: 'EN', langAria: '切换到英文', langHint: '切换到英文',
    login: '登录', loggingIn: '连接中…', logout: '退出',
    leaderboard: '排行榜',
    boardHeading: '守灯人榜单', boardSub: '海湾上最亮的那几束光。',
    boardPc: 'PC 榜', boardMobile: '手机榜',
    boardLoginPrompt: '登录后查看排行榜。',
    boardLoading: '正在加载排行榜…',
    boardEmpty: '还没有人上榜，点亮灯塔拿下第一名吧。',
    boardError: '排行榜加载失败，请检查网络后重试。',
    boardSessionExpired: '登录已失效，请重新登录。',
    boardMyRank: '我的名次：第 {rank} 名（共 {total} 人）',
    boardUnranked: '暂未上榜 · 最佳 {best}',
    boardOtherUnranked: '未在该榜单上榜',
    boardRankAria: '第 {rank} 名',
    boardMeta: '救回 {rescued} 艘 · 最高连击 ×{combo}',
    refresh: '刷新', back: '返回',
    submitPending: '正在提交分数…', submitUpdated: '已刷新排行榜纪录！',
    submitBest: '云端最佳：{score}',
    submitFailed: '提交失败，本地最佳已保留。',
    guestCloudHint: '在标题界面登录后可同步云端存档并上榜。',
    loginFailed: '登录失败，请重试。',
    platformUnavailable: '平台暂时不可用。',
  },
};

let lang = (() => {
  const saved = readStore(LANG_KEY, '');
  if (saved === 'zh' || saved === 'en') return saved;
  try {
    const q = new URLSearchParams(window.location.search).get('lang');
    if (q && /^zh/i.test(q)) return 'zh';
    if (q && /^en/i.test(q)) return 'en';
  } catch (_) {}
  try {
    const nav = (navigator.languages && navigator.languages[0]) || navigator.language || 'en';
    return /^zh/i.test(String(nav)) ? 'zh' : 'en';
  } catch (_) { return 'en'; }
})();
export { lang };
export const txt = (key) => I18N[lang][key];
export function formatText(tpl, vars) {
  return String(tpl).replace(/\{(\w+)\}/g, (_, key) => (vars && vars[key] != null ? String(vars[key]) : ''));
}
export function hintText() { return runtime.coarsePointer ? txt('hintTouch') : txt('hintMouse'); }

let refreshUi = () => {};
export function setUiRefresher(fn) { refreshUi = fn; }

export function applyLanguage() {
  const d = I18N[lang];
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  document.title = d.docTitle;
  for (const el of document.querySelectorAll('[data-i18n]')) {
    const v = d[el.dataset.i18n];
    if (v != null) el.textContent = v;
  }
  for (const el of document.querySelectorAll('[data-i18n-html]')) {
    const v = d[el.dataset.i18nHtml];
    if (v != null) el.innerHTML = v;
  }
  for (const btn of document.querySelectorAll('.lang-pill')) {
    btn.textContent = d.langLabel;
    btn.setAttribute('aria-label', d.langAria);
    btn.title = d.langHint;
  }
  canvas.setAttribute('aria-label', d.canvasAria);
  hud.setAttribute('aria-label', d.hudAria);
  pauseBtn.setAttribute('aria-label', d.pauseAria);
  pauseBtn.title = d.pauseHint;
  hintEl.textContent = hintText();
  refreshUi();
}
export function setLanguage(next) {
  if (next !== 'zh' && next !== 'en') return;
  lang = next;
  writeStore(LANG_KEY, lang);
  applyLanguage();
}
export function toggleLanguage() { setLanguage(lang === 'zh' ? 'en' : 'zh'); }
