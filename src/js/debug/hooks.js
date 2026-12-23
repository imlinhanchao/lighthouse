// window.__harborlight: read-only-ish test and debugging hooks.
import { world, runtime, game, platform, aim, lantern, dock } from '../core/state.js';
import { cloudStatusEl, boardBtnTitle, boardBtnOver } from '../core/dom.js';
import { BEAM_HALF, DEVICE_BOARD } from '../core/constants.js';
import { lang, setLanguage, toggleLanguage } from '../core/i18n.js';
import { audio } from '../audio/sound-engine.js';
import { normalizeAim } from '../game/beam.js';
import { startRun, pause, resume, toTitle, showGameOver } from '../game/flow.js';
import {
  openLeaderboard as openBoardPanel, closeLeaderboard, loadLeaderboard, handleLogin, handleLogout,
} from '../platform/actions.js';

export function installDebugHooks() {
  window.__harborlight = {
    get state() {
      return {
        mode: runtime.mode, clock: runtime.clock, W: world.W, H: world.H,
        score: game.score, best: game.best, rescued: game.rescued, lives: game.lives,
        streak: game.streak, mult: game.mult, comboTimer: game.comboTimer, maxMult: game.maxMult,
        lantern: { x: lantern.x, y: lantern.y }, dock: { x: dock.x, y: dock.y },
        beamAngle: game.beamAngle, aim: { x: aim.x, y: aim.y },
        beamRange: world.beamRange, beamHalf: BEAM_HALF,
        rocks: game.rocks.map((r) => ({ x: r.x, y: r.y, r: r.r })),
        ships: game.ships.map((s) => ({ x: s.x, y: s.y, angle: s.angle, lit: s.lit, type: s.type, len: s.len, entered: s.entered, speed: s.speed })),
        audio: { ready: !!audio.ctx, started: audio.started, muted: audio.muted },
        lang, events: game.events.slice(-24),
        hintOn: game.hintOn,
      };
    },
    get platform() {
      const b = platform.board;
      return {
        loggedIn: !!platform.user,
        user: platform.user ? {
          id: platform.user.id, username: platform.user.username,
          nickname: platform.user.nickname, avatar: platform.user.avatar,
        } : null,
        busy: platform.busy, authChecking: platform.authChecking,
        boardOpen: platform.boardOpen,
        deviceBoard: DEVICE_BOARD,
        activeBoard: b.active,
        board: {
          loading: b.loading, error: b.error,
          board: b.data ? b.data.board : null,
          total: b.data ? b.data.total : null,
          myRank: b.data ? b.data.myRank : null,
          items: b.data && Array.isArray(b.data.items) ? b.data.items.map((it) => ({
            rank: it.rank, userId: it.userId, nickname: it.nickname, score: it.score, metadata: it.metadata,
          })) : [],
        },
        cloudStatus: platform.overStatus ? platform.overStatus.key : '',
        cloudStatusText: cloudStatusEl.hidden ? '' : cloudStatusEl.textContent,
      };
    },
    startRun, pause, resume, toTitle, setLanguage, toggleLanguage,
    openLeaderboard: () => openBoardPanel(runtime.mode === 'gameover' ? boardBtnOver : boardBtnTitle),
    closeLeaderboard, refreshLeaderboard: loadLeaderboard,
    login: () => handleLogin(false), logout: handleLogout,
    debugGameOver(score, rescued, maxMult) {
      game.score = Math.max(0, Number(score) || 0);
      game.rescued = Math.max(0, Number(rescued) || 0);
      game.maxMult = Math.max(1, Number(maxMult) || 1);
      showGameOver();
    },
    setAim(x, y) {
      aim.x = x; aim.y = y; normalizeAim(); runtime.inputMode = 'keyboard';
    },
  };
}
