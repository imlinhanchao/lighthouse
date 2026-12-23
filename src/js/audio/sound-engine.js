// All game audio is synthesized at runtime with the Web Audio API.
import { MUTE_KEY } from '../core/constants.js';
import { readStore, writeStore } from '../core/storage.js';

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noise = null;
    this.started = false;
    this.muted = readStore(MUTE_KEY, '0') === '1';
  }
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.9;
        this.master.connect(this.ctx.destination);
        this.noise = this.makeNoise();
      } catch (_) { this.ctx = null; return false; }
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    return true;
  }
  makeNoise() {
    const c = this.ctx;
    const len = Math.floor(c.sampleRate * 2.2);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.025 * white) / 1.025;
      d[i] = last * 3.1 + white * 0.16;
    }
    return buf;
  }
  startAmbience() {
    if (!this.ctx || this.started) return;
    this.started = true;
    const c = this.ctx;
    // Ocean swell: filtered noise breathing with slow LFOs.
    const sea = c.createBufferSource(); sea.buffer = this.noise; sea.loop = true;
    const seaLP = c.createBiquadFilter(); seaLP.type = 'lowpass'; seaLP.frequency.value = 420; seaLP.Q.value = 0.4;
    const seaGain = c.createGain(); seaGain.gain.value = 0.05;
    const seaLFO = c.createOscillator(); seaLFO.frequency.value = 0.085;
    const seaLFOGain = c.createGain(); seaLFOGain.gain.value = 0.026;
    seaLFO.connect(seaLFOGain); seaLFOGain.connect(seaGain.gain); seaLFO.start();
    const seaLFO2 = c.createOscillator(); seaLFO2.frequency.value = 0.052;
    const seaLFO2Gain = c.createGain(); seaLFO2Gain.gain.value = 130;
    seaLFO2.connect(seaLFO2Gain); seaLFO2Gain.connect(seaLP.frequency); seaLFO2.start();
    sea.connect(seaLP); seaLP.connect(seaGain); seaGain.connect(this.master); sea.start();
    // Fine rain hiss.
    const rain = c.createBufferSource(); rain.buffer = this.noise; rain.loop = true; rain.playbackRate.value = 1.37;
    const rainHP = c.createBiquadFilter(); rainHP.type = 'highpass'; rainHP.frequency.value = 2300;
    const rainGain = c.createGain(); rainGain.gain.value = 0.011;
    rain.connect(rainHP); rainHP.connect(rainGain); rainGain.connect(this.master); rain.start();
    // Low harmonic pad, like a far-off chorale in the fog.
    const padFilter = c.createBiquadFilter(); padFilter.type = 'lowpass'; padFilter.frequency.value = 470; padFilter.Q.value = 0.3;
    const padGain = c.createGain(); padGain.gain.value = 0.022;
    const padLFO = c.createOscillator(); padLFO.frequency.value = 0.043;
    const padLFOGain = c.createGain(); padLFOGain.gain.value = 0.008;
    padLFO.connect(padLFOGain); padLFOGain.connect(padGain.gain); padLFO.start();
    [73.42, 110.0, 146.83, 185.0].forEach((f, i) => {
      const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.detune.value = i % 2 ? 4 : -3;
      const g = c.createGain(); g.gain.value = 0.24;
      o.connect(g); g.connect(padFilter); o.start();
    });
    padFilter.connect(padGain); padGain.connect(this.master);
  }
  setMuted(m) {
    this.muted = m;
    writeStore(MUTE_KEY, m ? '1' : '0');
    if (this.ctx && this.master) {
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setTargetAtTime(m ? 0 : 0.9, t, 0.04);
    }
  }
  toggleMute() { this.setMuted(!this.muted); return this.muted; }
  tone(freq, delay, dur, gain, type, slideTo) {
    if (!this.ctx || this.muted) return;
    const c = this.ctx, st = c.currentTime + Math.max(0, delay);
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(Math.max(20, freq), st);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), st + dur);
    g.gain.setValueAtTime(0.0001, st);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, gain), st + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, st + dur);
    o.connect(g); g.connect(this.master);
    o.start(st); o.stop(st + dur + 0.06);
  }
  noiseBurst(delay, dur, freq, q, gain, type, slideTo) {
    if (!this.ctx || this.muted || !this.noise) return;
    const c = this.ctx, st = c.currentTime + Math.max(0, delay);
    const src = c.createBufferSource(); src.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.setValueAtTime(freq, st); f.Q.value = q;
    if (slideTo) f.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), st + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, st);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, gain), st + 0.016);
    g.gain.exponentialRampToValueAtTime(0.0001, st + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(st); src.stop(st + dur + 0.08);
  }
  wakeRun() {
    if (!this.unlock()) return;
    this.startAmbience();
    this.tone(293.66, 0.00, 1.0, 0.06, 'sine');
    this.tone(440.0, 0.11, 1.1, 0.05, 'sine');
    this.tone(587.33, 0.22, 1.4, 0.055, 'sine');
  }
  chime(mult, streak, rescued) {
    if (!this.ctx) return;
    const scale = [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66];
    const base = scale[(Math.max(1, rescued) - 1) % scale.length];
    this.tone(base, 0, 1.15, 0.1, 'sine');
    this.tone(base * 2, 0.015, 0.72, 0.028, 'sine');
    this.tone(base, 0, 0.42, 0.036, 'triangle');
    if (mult >= 2) this.tone(base * 1.5, 0.055, 0.8, 0.03, 'sine');
    if (mult >= 4) this.tone(base * 2, 0.10, 0.65, 0.024, 'sine');
    if (mult >= 6) this.tone(base * 3, 0.14, 0.55, 0.017, 'triangle');
    if (mult >= 8) { this.tone(base * 2, 0.20, 0.9, 0.02, 'sine'); this.tone(base * 2.5, 0.25, 0.8, 0.014, 'sine'); }
  }
  heal() {
    if (!this.ctx) return;
    [587.33, 739.99, 880.0, 1174.66].forEach((f, i) => {
      this.tone(f, i * 0.085, 1.0, 0.075, 'sine');
      this.tone(f * 2, i * 0.085 + 0.02, 0.5, 0.018, 'sine');
    });
  }
  bonus() {
    if (!this.ctx) return;
    [739.99, 880.0, 1174.66, 1479.98].forEach((f, i) => this.tone(f, i * 0.07, 0.8, 0.055, 'sine'));
  }
  lost() {
    if (!this.ctx) return;
    this.tone(440.0, 0, 0.32, 0.05, 'sine', 349.23);
    this.tone(329.63, 0.16, 0.55, 0.046, 'sine', 261.63);
  }
  wreck() {
    if (!this.ctx) return;
    this.noiseBurst(0, 0.5, 170, 0.7, 0.3, 'lowpass', 55);
    this.tone(98, 0, 0.55, 0.2, 'sine', 38);
    this.noiseBurst(0.02, 0.2, 900, 0.9, 0.1, 'bandpass', 260);
  }
  thunder() {
    if (!this.ctx) return;
    this.noiseBurst(0.02, 1.5, 190, 0.4, 0.13, 'lowpass', 46);
    this.noiseBurst(0.1, 0.9, 85, 0.5, 0.1, 'lowpass', 38);
  }
}

export const audio = new SoundEngine();
