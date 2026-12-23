// Shared constants and compile-time configuration.
export const SANS = '"Avenir Next","Segoe UI","PingFang SC","Hiragino Sans GB","Noto Sans","Noto Sans CJK SC","Noto Sans SC","Source Han Sans SC","Microsoft YaHei","Liberation Sans",system-ui,sans-serif';
export const BEST_KEY = 'harborlight.best.v1';
export const MUTE_KEY = 'harborlight.muted.v1';
export const LANG_KEY = 'harborlight.lang.v1';

// fishpi-play platform settings (key: lighthouse). The sign secret ships in
// the client because the SDK signs score submissions in the browser; anyone
// reading this file can see it, so the platform's score limits are the only
// server-side guard against forged scores.
export const GAME_KEY = 'lighthouse';
export const PLATFORM_BASE = 'https://play.adventext.fun';
export const SIGN_SECRET = '62c834a4d4939e4e29e3edcea2eb1206ad5522740bca23ae2f5a8f08ac04949b';
export const BOARD_PC = 'pc';
export const BOARD_MOBILE = 'mobile';
export const BOARD_PAGE_SIZE = 20;
export const IS_MOBILE_DEVICE = (() => {
  try {
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return true;
  } catch (_) {}
  try {
    if (/Android|iPhone|iPad|iPod|Mobile|HarmonyOS/i.test(String(navigator.userAgent || ''))) return true;
  } catch (_) {}
  return false;
})();
export const DEVICE_BOARD = IS_MOBILE_DEVICE ? BOARD_MOBILE : BOARD_PC;

export const BEAM_HALF = 0.172;     // gameplay half-angle of the beam (radians)
export const BEAM_EASE = 26;        // how quickly the beam follows aim
export const COMBO_BASE = 6.2;      // seconds to keep a combo alive at the start
