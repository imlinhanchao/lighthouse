// Shared mutable runtime state.
import { BEST_KEY, COMBO_BASE, DEVICE_BOARD } from './constants.js';
import { readStore } from './storage.js';

// World / viewport geometry and decorative layers.
export const world = {
  W: 0, H: 0, DPR: 1,
  islandHalf: 180,
  beamRange: 1000, beamRangeSq: 1e6, beamC: 0, beamS: -1,
  waves: [], rain: [], clouds: [],
};
export const lantern = { x: 0, y: 0 };
export const dock = { x: 0, y: 0 };

// Input, clock and mode.
export const runtime = {
  mode: 'title',
  clock: 0,
  inputMode: 'pointer',
  coarsePointer: (() => {
    try { return window.matchMedia('(pointer: coarse)').matches; } catch (_) { return false; }
  })(),
  pausedDirty: false,
  lastTime: 0,
  toastTimeout: 0,
  resizeRaf: 0,
};
export const pointer = { x: 0, y: 0, has: false, over: false };
export const aim = { x: 0, y: 0 };
export const keys = new Set();

export const game = {
  score: 0,
  best: Math.max(0, parseInt(readStore(BEST_KEY, '0'), 10) || 0),
  rescued: 0,
  lives: 3,
  streak: 0,
  comboTimer: 0,
  comboMax: COMBO_BASE,
  mult: 1,
  maxMult: 1,
  ships: [],
  wakes: [],
  particles: [],
  rings: [],
  texts: [],
  rocks: [],
  spawnTimer: 0.35,
  runTime: 0,
  shake: 0,
  redFlash: 0,
  lightning: 0,
  nextLightning: 12,
  gameOverDelay: 0,
  hintOn: false,
  hintTime: 0,
  lampPulse: 0,
  nextId: 1,
  newBest: false,
  beamAngle: -Math.PI / 2,
  beamFade: 1,
  events: [],
};
export const demo = { timer: 0.35 };

// fishpi-play platform state.
export const platform = {
  sdk: null,
  user: null,
  busy: false,
  authChecking: false,
  boardOpen: false,
  boardOpener: null,
  overSeq: 0,
  overStatus: null,
  board: { loading: false, error: null, data: null, seq: 0, active: DEVICE_BOARD },
};
export const archiveState = { saveChain: Promise.resolve() };
