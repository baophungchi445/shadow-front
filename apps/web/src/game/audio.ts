import { UNITS } from '@shadow-front/game-data';
import { isPlane, type Entity } from '@shadow-front/game-core';
import type { UnitTypeId, WeaponType } from '@shadow-front/shared-types';

/**
 * Procedural sound effects synthesised with the Web Audio API (no audio files, no licensing concerns).
 * v0.30: every weapon class has its own layered sound, placed left / right and muffled by distance; engines hum.
 */
export type SfxKind =
  | 'rifle'
  | 'sniper'
  | 'machineGun'
  | 'autocannon'
  | 'cannon'
  | 'heavyCannon'
  | 'howitzer'
  | 'rocket'
  | 'salvo'
  | 'missile'
  | 'torpedo'
  | 'bomb'
  | 'explosion'
  | 'explosionBig'
  | 'smoke'
  | 'built'
  | 'produced'
  | 'alert'
  | 'click'
  | 'error'
  | 'radioOn'
  | 'radioOff';

/** Minimum milliseconds between two plays of the same kind (avoids noise walls in big fights). */
const THROTTLE: Record<SfxKind, number> = {
  rifle: 55,
  sniper: 120,
  machineGun: 70,
  autocannon: 70,
  cannon: 70,
  heavyCannon: 90,
  howitzer: 120,
  rocket: 90,
  salvo: 60,
  missile: 90,
  torpedo: 200,
  bomb: 160,
  explosion: 80,
  explosionBig: 200,
  smoke: 150,
  built: 300,
  produced: 250,
  alert: 1500,
  click: 60,
  error: 250,
  radioOn: 200,
  radioOff: 200,
};

export type EngineKind = 'tracks' | 'wheels' | 'jet' | 'rotor' | 'drone' | 'ship';
export const ENGINES: EngineKind[] = ['tracks', 'wheels', 'jet', 'rotor', 'drone', 'ship'];

/** Loudness (0..1) and side (-1 left .. 1 right) of a place on the map. */
export interface Hearing {
  gain: number;
  pan: number;
}

const WHEELED = new Set<UnitTypeId>([
  'recon-vehicle',
  'ore-truck',
  'apc',
  'ifv',
  'rocket-launcher',
  'missile-system',
  'sam-vehicle',
  'phl16-mlrs',
  'bm21-grad',
  'caesar-howitzer',
]);

/** The engine a unit is heard with; null for soldiers. */
export function engineOf(type: UnitTypeId): EngineKind | null {
  const d = UNITS[type];
  if (d.category === 'infantry') return null;
  if (d.category === 'naval') return 'ship';
  if (d.category === 'air') return type.endsWith('-drone') ? 'drone' : isPlane(d) ? 'jet' : 'rotor';
  return WHEELED.has(type) ? 'wheels' : 'tracks';
}

/** The sound of a shot, from what fired it. */
export function shotSound(weapon: WeaponType, from: Entity | undefined): SfxKind {
  const w = from?.def.weapon;
  const cat = from?.kind === 'unit' ? from.def.category : null;
  const plane = from?.kind === 'unit' && isPlane(from.def);
  switch (weapon) {
    case 'bullet':
      if (cat === 'infantry') return w && w.damage >= 40 ? 'sniper' : 'rifle';
      return w && w.damage >= 18 ? 'autocannon' : 'machineGun';
    case 'shell':
      return w && w.damage >= 60 ? 'heavyCannon' : 'cannon';
    case 'artillery':
      return plane ? 'bomb' : w?.volley ? 'salvo' : cat === 'naval' ? 'heavyCannon' : 'howitzer';
    case 'rocket':
      if (from?.kind === 'unit' && from.def.submarine) return 'torpedo';
      return w?.volley ? 'salvo' : 'rocket';
    case 'missile':
      return 'missile';
  }
}

/** A steady pitch of its own for every unit type, 0.86 .. 1.14. */
export function pitchOf(type: string): number {
  let h = 7;
  for (let i = 0; i < type.length; i++) h = (h * 31 + type.charCodeAt(i)) >>> 0;
  return 0.86 + ((h % 1000) / 1000) * 0.28;
}

/** Overall level; the compressor catches the peaks of big fights. */
const LEVEL = 1.1;
/** Engines stay under the guns. */
const ENGINE_LEVEL = 0.3;

interface Engine {
  gain: GainNode;
  pan: StereoPannerNode;
}

export class Sfx {
  private ctx: BaseAudioContext | null = null;
  private live: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private engines: Map<EngineKind, Engine> | null = null;
  private volume = 0.6;
  private last = new Map<SfxKind, number>();
  /** Where the layers of the sound being built go. */
  private out: AudioNode | null = null;

  setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master) this.master.gain.value = this.volume * LEVEL;
  }

  /** Must be called from a user gesture at least once (browser autoplay policy). */
  unlock(): void {
    try {
      if (!this.live) {
        if (!window.AudioContext) return;
        this.live = new AudioContext();
        this.attach(this.live);
        document.addEventListener('visibilitychange', this.onVisibility);
      }
      if (this.live.state === 'suspended') void this.live.resume();
    } catch {
      // Audio unavailable — the game stays silent.
      this.live = this.ctx = null;
    }
  }

  /** Builds the sound graph on a context (an offline one when sounds are measured). */
  attach(ctx: BaseAudioContext): void {
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.volume * LEVEL;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 5;
    this.master.connect(comp).connect(ctx.destination);
    const len = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.engines = null;
  }

  /** The game stands still in a hidden tab: so do the engines. */
  private onVisibility = (): void => {
    if (document.hidden) void this.live?.suspend();
    else void this.live?.resume();
  };

  destroy(): void {
    document.removeEventListener('visibilitychange', this.onVisibility);
    void this.live?.close();
    this.live = this.ctx = null;
    this.engines = null;
  }

  /** Plays a sound; `gain` (0..1) is used for distance attenuation, `pan` for the side, `pitch` per unit type. */
  play(kind: SfxKind, gain = 1, pan = 0, pitch = 1): void {
    if (!this.live || this.volume <= 0 || gain <= 0.02 || this.live.state !== 'running') return;
    const now = performance.now();
    if (now - (this.last.get(kind) ?? -1e9) < THROTTLE[kind]) return;
    this.last.set(kind, now);
    this.sound(kind, this.live.currentTime, gain, pan, pitch);
  }

  /** A shot heard at a place. */
  shot(weapon: WeaponType, from: Entity | undefined, at: Hearing): void {
    this.play(shotSound(weapon, from), at.gain, at.pan, from ? pitchOf(from.type) : 1);
  }

  /** Schedules a sound at time `t` of the attached context. */
  sound(kind: SfxKind, t: number, gain = 1, pan = 0, pitch = 1): void {
    const ctx = this.ctx!;
    // Far away: quieter and duller.
    const bus = ctx.createGain();
    bus.gain.value = gain;
    const air = ctx.createBiquadFilter();
    air.type = 'lowpass';
    air.frequency.value = 900 + 17000 * gain * gain;
    const side = ctx.createStereoPanner();
    side.pan.value = Math.max(-0.8, Math.min(0.8, pan));
    bus.connect(air).connect(side).connect(this.master!);
    this.out = bus;
    const p = pitch * (0.96 + Math.random() * 0.08);
    switch (kind) {
      case 'rifle':
        this.burst(t, 0.035, 'highpass', 2200 * p, 1);
        this.burst(t, 0.09, 'bandpass', 900 * p, 0.9);
        break;
      case 'sniper':
        this.burst(t, 0.05, 'highpass', 1800 * p, 0.7);
        this.tone(t, 'triangle', 420 * p, 70, 0.12, 0.5);
        this.burst(t + 0.03, 0.7, 'bandpass', 700 * p, 0.22);
        break;
      case 'machineGun':
        for (let i = 0; i < 3; i++) {
          this.burst(t + i * 0.045, 0.04, 'bandpass', 1500 * p, 0.5);
          this.tone(t + i * 0.045, 'triangle', 190 * p, 80, 0.045, 0.35);
        }
        break;
      case 'autocannon':
        for (let i = 0; i < 2; i++) {
          this.burst(t + i * 0.075, 0.07, 'bandpass', 800 * p, 0.6);
          this.tone(t + i * 0.075, 'square', 130 * p, 50, 0.08, 0.3);
        }
        break;
      case 'cannon':
        this.burst(t, 0.03, 'highpass', 1500, 0.5);
        this.burst(t, 0.28, 'lowpass', 1100 * p, 0.8);
        this.tone(t, 'sine', 150 * p, 42, 0.26, 0.9);
        break;
      case 'heavyCannon':
        this.burst(t, 0.04, 'highpass', 1200, 0.6);
        this.burst(t, 0.55, 'lowpass', 750 * p, 0.95);
        this.tone(t, 'sine', 115 * p, 30, 0.45, 1);
        this.tone(t + 0.22, 'triangle', 1900 * p, 1500, 0.07, 0.05);
        break;
      case 'howitzer':
        this.burst(t, 0.8, 'lowpass', 480 * p, 0.95);
        this.tone(t, 'sine', 92 * p, 26, 0.6, 1);
        this.sweep(t + 0.12, 0.9, 1500, 500, 0.1, 6);
        break;
      case 'rocket':
        this.burst(t, 0.07, 'lowpass', 1500, 0.55);
        this.sweep(t, 0.55, 500 * p, 2600 * p, 0.55, 1.4);
        break;
      case 'salvo':
        this.burst(t, 0.05, 'lowpass', 900, 0.4);
        this.sweep(t, 0.75, 350 * p, 1900 * p, 0.5, 2.2);
        this.tone(t, 'sawtooth', 240 * p, 620 * p, 0.5, 0.05);
        break;
      case 'missile':
        this.burst(t, 0.12, 'lowpass', 700, 0.6);
        this.sweep(t + 0.05, 0.95, 300 * p, 3600 * p, 0.55, 1);
        this.tone(t, 'sine', 85, 45, 0.5, 0.35);
        break;
      case 'torpedo':
        this.burst(t, 0.5, 'lowpass', 380, 0.7);
        for (let i = 0; i < 5; i++) this.tone(t + 0.08 + i * 0.07, 'sine', 260 + Math.random() * 240, 620, 0.06, 0.18);
        break;
      case 'bomb':
        this.tone(t, 'sine', 1500 * p, 420 * p, 0.8, 0.32);
        this.burst(t, 0.08, 'lowpass', 500, 0.35);
        break;
      case 'explosion':
        this.burst(t, 0.05, 'highpass', 900, 0.5);
        this.burst(t, 0.75, 'lowpass', 800 * p, 0.9);
        this.tone(t, 'sine', 88 * p, 28, 0.55, 0.8);
        this.debris(t + 0.12, 5, 0.6);
        break;
      case 'explosionBig':
        this.burst(t, 0.08, 'highpass', 700, 0.6);
        this.burst(t, 1.9, 'lowpass', 520 * p, 1);
        this.burst(t + 0.18, 1.5, 'lowpass', 240, 0.8);
        this.tone(t, 'sine', 66 * p, 20, 1.3, 1);
        this.debris(t + 0.25, 12, 1.4);
        break;
      case 'smoke':
        this.burst(t, 0.06, 'lowpass', 600, 0.5);
        this.sweep(t + 0.04, 0.9, 3200, 1400, 0.16, 0.7);
        break;
      case 'built':
        this.tone(t, 'triangle', 660, 660, 0.12, 0.35);
        this.tone(t + 0.13, 'triangle', 880, 880, 0.18, 0.35);
        break;
      case 'produced':
        this.tone(t, 'triangle', 520, 620, 0.12, 0.3);
        break;
      case 'alert':
        for (let i = 0; i < 2; i++) {
          this.tone(t + i * 0.32, 'square', 440, 440, 0.14, 0.18);
          this.tone(t + i * 0.32 + 0.15, 'square', 330, 330, 0.14, 0.18);
        }
        break;
      case 'click':
        this.tone(t, 'sine', 1200, 900, 0.04, 0.15);
        break;
      case 'error':
        this.tone(t, 'sawtooth', 160, 120, 0.16, 0.18);
        break;
      case 'radioOn':
        this.burst(t, 0.09, 'bandpass', 2300, 0.5);
        this.tone(t + 0.05, 'square', 1150, 1150, 0.035, 0.05);
        break;
      case 'radioOff':
        this.burst(t, 0.13, 'bandpass', 1900, 0.45);
        break;
    }
  }

  // ---------------------------------------------------------------- engines

  /** Sets how loud each engine is and where it comes from; missing ones fade out. */
  setEngines(heard: Partial<Record<EngineKind, Hearing>>): void {
    if (!this.live || this.live.state !== 'running') return;
    if (!this.engines) {
      if (!ENGINES.some((k) => heard[k])) return;
      this.startEngines();
    }
    const t = this.live.currentTime;
    for (const [k, e] of this.engines!) {
      e.gain.gain.setTargetAtTime((heard[k]?.gain ?? 0) * ENGINE_LEVEL, t, 0.18);
      if (heard[k]) e.pan.pan.setTargetAtTime(Math.max(-0.7, Math.min(0.7, heard[k].pan)), t, 0.2);
    }
  }

  /** Builds one looping sound per engine, silent until `setEngines`. */
  startEngines(only?: EngineKind, gain = 0): void {
    const ctx = this.ctx!;
    this.engines = new Map();
    for (const kind of only ? [only] : ENGINES) {
      const level = ctx.createGain();
      level.gain.value = gain * ENGINE_LEVEL;
      const pan = ctx.createStereoPanner();
      level.connect(pan).connect(this.master!);
      const osc = (type: OscillatorType, f: number, peak: number, cut = 20000, to: AudioNode = level) => {
        const o = ctx.createOscillator();
        o.type = type;
        o.frequency.value = f;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = cut;
        const g = ctx.createGain();
        g.gain.value = peak;
        o.connect(lp).connect(g).connect(to);
        o.start();
      };
      const hiss = (type: BiquadFilterType, f: number, peak: number, to: AudioNode = level) => {
        const s = ctx.createBufferSource();
        s.buffer = this.noise;
        s.loop = true;
        const fl = ctx.createBiquadFilter();
        fl.type = type;
        fl.frequency.value = f;
        const g = ctx.createGain();
        g.gain.value = peak;
        s.connect(fl).connect(g).connect(to);
        s.start(0, Math.random());
      };
      /** A gain that beats `hz` times a second: track links, rotor blades. */
      const beat = (hz: number, depth: number, wave: OscillatorType) => {
        const g = ctx.createGain();
        g.gain.value = 1 - depth;
        const lfo = ctx.createOscillator();
        lfo.type = wave;
        lfo.frequency.value = hz;
        const d = ctx.createGain();
        d.gain.value = depth;
        lfo.connect(d).connect(g.gain);
        lfo.start();
        g.connect(level);
        return g;
      };
      switch (kind) {
        case 'tracks':
          osc('sawtooth', 43, 0.16, 260);
          osc('sawtooth', 57.5, 0.1, 320);
          hiss('bandpass', 1100, 0.09, beat(13, 0.5, 'square'));
          break;
        case 'wheels':
          osc('sawtooth', 78, 0.1, 420);
          osc('sawtooth', 117.6, 0.05, 520);
          hiss('lowpass', 500, 0.08);
          break;
        case 'jet':
          hiss('lowpass', 750, 0.3);
          hiss('bandpass', 2600, 0.09);
          osc('sine', 1850, 0.008);
          break;
        case 'rotor': {
          const blades = beat(11.5, 0.5, 'sawtooth');
          hiss('lowpass', 520, 0.42, blades);
          osc('sine', 62, 0.14, 20000, blades);
          break;
        }
        case 'drone':
          osc('sawtooth', 212, 0.035, 1400);
          osc('sawtooth', 219, 0.035, 1400);
          break;
        case 'ship':
          osc('sine', 39, 0.22);
          osc('triangle', 58, 0.1);
          hiss('lowpass', 420, 0.1, beat(0.4, 0.4, 'sine'));
          break;
      }
      this.engines.set(kind, { gain: level, pan });
    }
  }

  // ---------------------------------------------------------------- layers

  /** `rise`: share of the time until it is loudest (0 = a bang). */
  private env(t: number, dur: number, peak: number, rise = 0): GainNode {
    const g = this.ctx!.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + Math.max(0.004, dur * rise));
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * 0.02), t + dur);
    g.gain.linearRampToValueAtTime(0, t + dur + 0.04);
    g.connect(this.out!);
    return g;
  }

  /** Small pieces falling down after an explosion. */
  private debris(t: number, n: number, over: number): void {
    for (let i = 0; i < n; i++) {
      const at = t + Math.random() * over;
      this.burst(at, 0.03 + Math.random() * 0.05, 'bandpass', 1200 + Math.random() * 2600, 0.12 * (1 - (at - t) / over / 1.3));
    }
  }

  private burst(t: number, dur: number, type: BiquadFilterType, freq: number, peak: number): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    src.connect(f).connect(this.env(t, dur, peak));
    src.start(t, Math.random() * 1.5, dur + 0.05);
  }

  private sweep(t: number, dur: number, from: number, to: number, peak: number, q: number): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = q;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + dur);
    // A narrow band of noise is quiet: make up for it.
    src.connect(f).connect(this.env(t, dur, peak * (1.2 + q * 0.5), 0.2));
    src.start(t, Math.random() * 1.5, dur + 0.05);
  }

  private tone(t: number, type: OscillatorType, f0: number, f1: number, dur: number, peak: number): void {
    const osc = this.ctx!.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
    osc.connect(this.env(t, dur, peak));
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }
}
