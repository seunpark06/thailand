// WebAudio 신시사이저 — 외부 음원 없이 장소별 BGM / 효과음 / 환경음 생성.
// assets/data/audio.json 에 파일 경로를 지정하면 해당 음원 파일을 대신 재생합니다.
import { DB } from './data';
import { Save } from './save';

type Inst = 'bell' | 'pluck' | 'sax' | 'piano' | 'flute' | 'marimba' | 'chip';
interface Track {
  bpm: number;
  root: number;
  mode: number[];
  prog: number[];
  lead: Inst;
  pad: 'pad' | 'organ' | 'none';
  bass: 'soft' | 'walk' | 'none';
  drums: 'none' | 'soft' | 'bossa' | 'swing' | 'lofi' | 'march';
  density: number;
  swing: number;
  seed: number;
  lead2?: Inst;
  vol?: number;
}

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MINOR = [0, 2, 3, 5, 7, 8, 10];
const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const MIXO = [0, 2, 4, 5, 7, 9, 10];
const LYDIAN = [0, 2, 4, 6, 7, 9, 11];

export const TRACKS: Record<string, Track> = {
  title: { bpm: 76, root: 62, mode: MAJOR, prog: [0, 5, 3, 4, 0, 5, 1, 4], lead: 'bell', pad: 'pad', bass: 'soft', drums: 'none', density: 0.45, swing: 0, seed: 11 },
  home: { bpm: 84, root: 65, mode: MAJOR, prog: [0, 3, 1, 4, 0, 3, 4, 0], lead: 'piano', pad: 'pad', bass: 'soft', drums: 'none', density: 0.5, swing: 0.1, seed: 3 },
  airport: { bpm: 100, root: 64, mode: LYDIAN, prog: [0, 1, 0, 1, 3, 4, 0, 4], lead: 'pluck', pad: 'pad', bass: 'soft', drums: 'soft', density: 0.55, swing: 0, seed: 21 },
  flight: { bpm: 70, root: 60, mode: MAJOR, prog: [0, 3, 5, 4, 0, 3, 1, 4], lead: 'flute', pad: 'pad', bass: 'none', drums: 'none', density: 0.35, swing: 0, seed: 5 },
  pattaya: { bpm: 112, root: 67, mode: MAJOR, prog: [0, 4, 5, 3, 0, 4, 3, 4], lead: 'marimba', pad: 'none', bass: 'soft', drums: 'bossa', density: 0.65, swing: 0.08, seed: 8, lead2: 'pluck' },
  yacht: { bpm: 72, root: 63, mode: MAJOR, prog: [0, 5, 3, 4, 0, 5, 3, 4], lead: 'flute', pad: 'pad', bass: 'soft', drums: 'none', density: 0.4, swing: 0, seed: 14 },
  market: { bpm: 118, root: 62, mode: MIXO, prog: [0, 6, 3, 0, 0, 6, 4, 0], lead: 'marimba', pad: 'none', bass: 'soft', drums: 'march', density: 0.75, swing: 0.12, seed: 31 },
  city: { bpm: 88, root: 60, mode: DORIAN, prog: [0, 3, 0, 4, 5, 3, 4, 0], lead: 'piano', pad: 'pad', bass: 'soft', drums: 'lofi', density: 0.5, swing: 0.18, seed: 41 },
  temple: { bpm: 66, root: 62, mode: [0, 2, 4, 7, 9, 12, 14], prog: [0, 3, 0, 4, 0, 3, 4, 0], lead: 'marimba', pad: 'organ', bass: 'none', drums: 'none', density: 0.45, swing: 0, seed: 51 },
  rooftop: { bpm: 96, root: 57, mode: DORIAN, prog: [0, 3, 5, 4, 0, 3, 5, 6], lead: 'chip', pad: 'pad', bass: 'soft', drums: 'lofi', density: 0.55, swing: 0.1, seed: 61 },
  cafe: { bpm: 90, root: 65, mode: MAJOR, prog: [0, 5, 1, 4, 0, 5, 3, 4], lead: 'piano', pad: 'none', bass: 'soft', drums: 'bossa', density: 0.5, swing: 0.15, seed: 71 },
  floating: { bpm: 104, root: 64, mode: [0, 2, 4, 7, 9, 12, 14], prog: [0, 4, 0, 3, 0, 4, 3, 0], lead: 'marimba', pad: 'none', bass: 'soft', drums: 'bossa', density: 0.65, swing: 0.1, seed: 81 },
  watarun: { bpm: 64, root: 61, mode: MAJOR, prog: [0, 5, 3, 4, 1, 5, 3, 4], lead: 'piano', pad: 'pad', bass: 'soft', drums: 'none', density: 0.42, swing: 0, seed: 91, lead2: 'bell' },
  jazz: { bpm: 120, root: 58, mode: DORIAN, prog: [1, 4, 0, 0, 1, 4, 0, 5], lead: 'sax', pad: 'organ', bass: 'walk', drums: 'swing', density: 0.6, swing: 0.33, seed: 101 },
  farewell: { bpm: 74, root: 62, mode: MAJOR, prog: [0, 4, 5, 3, 0, 4, 3, 4], lead: 'piano', pad: 'pad', bass: 'soft', drums: 'none', density: 0.4, swing: 0, seed: 111 },
  ending: { bpm: 68, root: 60, mode: MAJOR, prog: [0, 4, 5, 3, 0, 4, 1, 4], lead: 'bell', pad: 'pad', bass: 'soft', drums: 'none', density: 0.42, swing: 0, seed: 121, lead2: 'piano' },
  shop: { bpm: 108, root: 67, mode: MAJOR, prog: [0, 3, 4, 0, 5, 3, 4, 4], lead: 'chip', pad: 'none', bass: 'soft', drums: 'soft', density: 0.6, swing: 0.1, seed: 131 },
};

interface Note {
  step: number; // 16분음표 단위
  midi: number;
  len: number;
  vel: number;
}

function rngf(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const RHYTHMS = [
  [0, 4, 8, 12],
  [0, 6, 8, 12, 14],
  [0, 3, 6, 8, 12],
  [0, 4, 6, 10, 12],
  [0, 8, 10, 12],
  [0, 2, 4, 8, 11, 12, 14],
  [0, 12],
  [0, 4, 7, 10],
  [2, 4, 8, 10, 14],
];

function scaleMidi(t: Track, deg: number) {
  const n = t.mode.length;
  const o = Math.floor(deg / n);
  const i = ((deg % n) + n) % n;
  return t.root + t.mode[i] + 12 * o + (t.mode[i] >= 12 ? 0 : 0);
}

/** 8마디 멜로디 생성 (모티프 반복 구조) */
export function composeLead(t: Track): Note[] {
  const R = rngf(t.seed);
  const bars: Note[][] = [];
  const makeBar = (chord: number, prevDeg: number) => {
    const pool = RHYTHMS.filter((r) => (t.density > 0.6 ? r.length >= 4 : t.density < 0.45 ? r.length <= 5 : true));
    const rhythm = pool[Math.floor(R() * pool.length)];
    const notes: Note[] = [];
    let deg = prevDeg;
    rhythm.forEach((s, i) => {
      const strong = s % 8 === 0;
      if (strong) {
        const tones = [chord, chord + 2, chord + 4].map((d) => d + 7);
        deg = tones.reduce((a, b) => (Math.abs(b - deg) < Math.abs(a - deg) ? b : a));
        if (R() < 0.3) deg = tones[Math.floor(R() * 3)];
      } else {
        deg += R() < 0.5 ? (R() < 0.5 ? 1 : -1) : R() < 0.5 ? 2 : -2;
      }
      deg = Math.max(4, Math.min(14, deg));
      const next = rhythm[i + 1] ?? 16;
      notes.push({ step: s, midi: scaleMidi(t, deg), len: Math.max(1, next - s), vel: strong ? 1 : 0.75 });
    });
    return { notes, deg };
  };
  let d = 7;
  const A = makeBar(t.prog[0], d); d = A.deg;
  const B = makeBar(t.prog[1], d); d = B.deg;
  const C = makeBar(t.prog[2], d); d = C.deg;
  const D = makeBar(t.prog[3], d); d = D.deg;
  const E = makeBar(t.prog[6], d);
  bars.push(A.notes, B.notes, C.notes, D.notes);
  bars.push(A.notes, B.notes);
  bars.push(E.notes);
  // 마지막 마디: 근음으로 해결
  bars.push([{ step: 0, midi: scaleMidi(t, t.prog[7] + 7), len: 8, vel: 1 }, { step: 8, midi: scaleMidi(t, 7 + (t.prog[7] === 4 ? 4 : 0)), len: 8, vel: 0.7 }]);
  const all: Note[] = [];
  bars.forEach((b, bi) => b.forEach((n) => all.push({ ...n, step: n.step + bi * 16 })));
  return all;
}

class Engine {
  ctx: AudioContext | null = null;
  master!: GainNode;
  bgmGain!: GainNode;
  sfxGain!: GainNode;
  ambGain!: GainNode;
  noise!: AudioBuffer;
  verb!: ConvolverNode;
  verbGain!: GainNode;
  current = '';
  private timer: number | null = null;
  private stepIdx = 0;
  private nextTime = 0;
  private lead: Note[] = [];
  private track: Track | null = null;
  private trackGain: GainNode | null = null;
  private ambNodes: AudioNode[] = [];
  private ambName = '';
  private fileBgm: HTMLAudioElement | null = null;
  startTime = 0;

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = Save.d.settings.volume;
    this.master.connect(ctx.destination);
    this.bgmGain = ctx.createGain();
    this.sfxGain = ctx.createGain();
    this.ambGain = ctx.createGain();
    this.bgmGain.gain.value = Save.d.settings.bgm ? 0.55 : 0;
    this.sfxGain.gain.value = Save.d.settings.sfx ? 0.7 : 0;
    this.ambGain.gain.value = Save.d.settings.bgm ? 0.35 : 0;
    // 간단한 리버브
    this.verb = ctx.createConvolver();
    const len = ctx.sampleRate * 2.2;
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    }
    this.verb.buffer = ir;
    this.verbGain = ctx.createGain();
    this.verbGain.gain.value = 0.28;
    this.verb.connect(this.verbGain).connect(this.master);
    this.bgmGain.connect(this.master);
    this.bgmGain.connect(this.verb);
    this.sfxGain.connect(this.master);
    this.ambGain.connect(this.master);
    const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.noise = nb;
    if (this.current) {
      const c = this.current;
      this.current = '';
      this.bgm(c);
    }
    if (this.ambName) {
      const a = this.ambName;
      this.ambName = '';
      this.ambience(a);
    }
  }

  applySettings() {
    const s = Save.d.settings;
    if (this.fileBgm) this.fileBgm.volume = s.bgm ? 0.6 * s.volume : 0;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(s.volume, t, 0.05);
    this.bgmGain.gain.setTargetAtTime(s.bgm ? 0.55 : 0, t, 0.1);
    this.ambGain.gain.setTargetAtTime(s.bgm ? 0.35 : 0, t, 0.1);
    this.sfxGain.gain.setTargetAtTime(s.sfx ? 0.7 : 0, t, 0.05);
  }

  now() {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  // ---------- 악기 ----------
  private env(g: GainNode, t: number, a: number, peak: number, d: number, s = 0.0001) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, s), t + a + d);
  }
  private osc(type: OscillatorType, f: number, t: number, dur: number, out: AudioNode, peak: number, a = 0.005, detune = 0) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = f;
    o.detune.value = detune;
    const g = ctx.createGain();
    this.env(g, t, a, peak, dur);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + a + dur + 0.05);
    return o;
  }
  private mtof(m: number) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }
  playInst(inst: Inst | 'bass' | 'walkbass' | 'pad' | 'organ', midi: number, t: number, len: number, vel: number, out: AudioNode) {
    const ctx = this.ctx!;
    const f = this.mtof(midi);
    switch (inst) {
      case 'bell':
        this.osc('sine', f, t, 1.6, out, 0.16 * vel, 0.004);
        this.osc('sine', f * 2.76, t, 0.5, out, 0.04 * vel, 0.002);
        this.osc('sine', f * 5.4, t, 0.2, out, 0.015 * vel, 0.002);
        break;
      case 'marimba':
        this.osc('sine', f, t, 0.45, out, 0.2 * vel, 0.003);
        this.osc('sine', f * 4, t, 0.08, out, 0.06 * vel, 0.002);
        this.osc('triangle', f * 2, t, 0.12, out, 0.03 * vel, 0.002);
        break;
      case 'pluck': {
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(3200, t);
        lp.frequency.exponentialRampToValueAtTime(500, t + 0.3);
        lp.connect(out);
        this.osc('square', f, t, 0.35, lp, 0.07 * vel, 0.003);
        this.osc('triangle', f, t, 0.5, out, 0.08 * vel, 0.003);
        break;
      }
      case 'chip':
        this.osc('square', f, t, Math.min(0.4, len * 0.9), out, 0.05 * vel, 0.004);
        this.osc('square', f * 2, t, 0.06, out, 0.015 * vel, 0.002, 6);
        break;
      case 'piano':
        this.osc('triangle', f, t, 1.2, out, 0.14 * vel, 0.004);
        this.osc('sine', f * 2, t, 0.6, out, 0.05 * vel, 0.003);
        this.osc('sine', f * 3, t, 0.25, out, 0.02 * vel, 0.002);
        break;
      case 'flute': {
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.value = f;
        const vib = ctx.createOscillator();
        vib.frequency.value = 5.2;
        const vg = ctx.createGain();
        vg.gain.value = f * 0.006;
        vib.connect(vg).connect(o.frequency);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.13 * vel, t + 0.06);
        g.gain.setValueAtTime(0.11 * vel, t + Math.max(0.08, len - 0.05));
        g.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.25);
        o.connect(g).connect(out);
        o.start(t); vib.start(t);
        o.stop(t + len + 0.3); vib.stop(t + len + 0.3);
        const n = ctx.createBufferSource();
        n.buffer = this.noise;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass'; bp.frequency.value = f * 2; bp.Q.value = 2;
        const ng = ctx.createGain();
        this.env(ng, t, 0.02, 0.02 * vel, 0.1);
        n.connect(bp).connect(ng).connect(out);
        n.start(t); n.stop(t + 0.2);
        break;
      }
      case 'sax': {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(f * 0.97, t);
        o.frequency.exponentialRampToValueAtTime(f, t + 0.05);
        const vib = ctx.createOscillator();
        vib.frequency.value = 5.5;
        const vg = ctx.createGain();
        vg.gain.setValueAtTime(0, t);
        vg.gain.linearRampToValueAtTime(f * 0.01, t + len);
        vib.connect(vg).connect(o.frequency);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.Q.value = 3;
        lp.frequency.setValueAtTime(900, t);
        lp.frequency.linearRampToValueAtTime(2200, t + 0.08);
        lp.frequency.linearRampToValueAtTime(1300, t + len);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.1 * vel, t + 0.04);
        g.gain.setValueAtTime(0.085 * vel, t + Math.max(0.05, len - 0.04));
        g.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.12);
        o.connect(lp).connect(g).connect(out);
        o.start(t); vib.start(t);
        o.stop(t + len + 0.2); vib.stop(t + len + 0.2);
        break;
      }
      case 'bass':
        this.osc('triangle', f, t, Math.min(1.2, len), out, 0.22 * vel, 0.01);
        this.osc('sine', f / 2, t, Math.min(1, len), out, 0.12 * vel, 0.01);
        break;
      case 'walkbass':
        this.osc('triangle', f, t, len * 0.9, out, 0.25 * vel, 0.006);
        this.osc('sine', f, t, 0.06, out, 0.08 * vel, 0.002);
        break;
      case 'pad':
      case 'organ': {
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = inst === 'pad' ? 1100 : 1800;
        lp.connect(out);
        for (const dt of [-7, 7]) {
          const o = ctx.createOscillator();
          o.type = inst === 'pad' ? 'sawtooth' : 'square';
          o.frequency.value = f;
          o.detune.value = dt;
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(inst === 'pad' ? 0.018 : 0.012, t + (inst === 'pad' ? 0.5 : 0.05));
          g.gain.setValueAtTime(inst === 'pad' ? 0.018 : 0.012, t + len - 0.1);
          g.gain.linearRampToValueAtTime(0.0001, t + len + 0.4);
          o.connect(g).connect(lp);
          o.start(t);
          o.stop(t + len + 0.5);
        }
        break;
      }
    }
  }
  private drum(kind: 'kick' | 'snare' | 'hat' | 'shaker' | 'rim' | 'ride' | 'brush', t: number, vel: number, out: AudioNode) {
    const ctx = this.ctx!;
    if (kind === 'kick') {
      const o = ctx.createOscillator();
      o.frequency.setValueAtTime(120, t);
      o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
      const g = ctx.createGain();
      this.env(g, t, 0.002, 0.35 * vel, 0.18);
      o.connect(g).connect(out);
      o.start(t); o.stop(t + 0.25);
      return;
    }
    const n = ctx.createBufferSource();
    n.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    const map = {
      snare: ['bandpass', 1800, 0.12, 0.14],
      hat: ['highpass', 7000, 0.03, 0.05],
      shaker: ['highpass', 5000, 0.05, 0.035],
      rim: ['bandpass', 3200, 0.02, 0.1],
      ride: ['highpass', 6000, 0.25, 0.045],
      brush: ['bandpass', 2500, 0.18, 0.05],
    } as const;
    const [type, freq, dec, peak] = map[kind];
    f.type = type as BiquadFilterType;
    f.frequency.value = freq;
    this.env(g, t, 0.002, peak * vel, dec);
    n.connect(f).connect(g).connect(out);
    n.start(t, Math.random() * 1.5);
    n.stop(t + dec + 0.05);
  }

  // ---------- BGM ----------
  bgm(name: string) {
    if (this.current === name) return;
    this.current = name;
    const file = DB.audio.bgm?.[name];
    this.stopSeq();
    if (this.fileBgm) {
      this.fileBgm.pause();
      this.fileBgm = null;
    }
    if (file) {
      const a = new window.Audio(file);
      a.loop = true;
      a.volume = Save.d.settings.bgm ? 0.6 * Save.d.settings.volume : 0;
      a.play().catch(() => {});
      this.fileBgm = a;
      return;
    }
    if (!this.ctx || !name || !TRACKS[name]) return;
    const t = TRACKS[name];
    this.track = t;
    this.lead = composeLead(t);
    this.stepIdx = 0;
    this.trackGain = this.ctx.createGain();
    this.trackGain.gain.value = 0.0001;
    this.trackGain.gain.exponentialRampToValueAtTime(t.vol ?? 1, this.ctx.currentTime + 1.2);
    this.trackGain.connect(this.bgmGain);
    this.nextTime = this.ctx.currentTime + 0.1;
    this.startTime = this.nextTime;
    this.timer = window.setInterval(() => this.schedule(), 25);
  }
  stopSeq() {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    if (this.trackGain && this.ctx) {
      const g = this.trackGain;
      g.gain.cancelScheduledValues(this.ctx.currentTime);
      g.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.3);
      setTimeout(() => g.disconnect(), 2000);
    }
    this.trackGain = null;
  }
  stopBgm() {
    this.current = '';
    this.stopSeq();
    if (this.fileBgm) { this.fileBgm.pause(); this.fileBgm = null; }
  }
  /** 현재 트랙의 16분음표 길이(초) */
  stepDur(name = this.current) {
    const t = TRACKS[name];
    return t ? 60 / t.bpm / 4 : 0.125;
  }
  getLead(name: string) {
    const t = TRACKS[name];
    return t ? composeLead(t) : [];
  }

  private schedule() {
    const ctx = this.ctx!;
    const t = this.track!;
    const out = this.trackGain!;
    const sd = 60 / t.bpm / 4;
    while (this.nextTime < ctx.currentTime + 0.15) {
      const s = this.stepIdx % 128;
      const bar = Math.floor(s / 16);
      const inBar = s % 16;
      let time = this.nextTime;
      if (inBar % 2 === 1) time += sd * t.swing;
      const chordDeg = t.prog[bar % t.prog.length];
      // 리드
      for (const n of this.lead) if (n.step === s) {
        this.playInst(t.lead, n.midi, time, n.len * sd, n.vel, out);
        if (t.lead2 && bar >= 4) this.playInst(t.lead2, n.midi + 12, time + sd * 0.02, n.len * sd, n.vel * 0.4, out);
      }
      // 패드
      if (t.pad !== 'none' && inBar === 0) {
        for (const d of [0, 2, 4]) this.playInst(t.pad, scaleMidi(t, chordDeg + d) - 12, time, sd * 16, 1, out);
      }
      // 베이스
      if (t.bass === 'soft' && (inBar === 0 || inBar === 8 || (inBar === 14 && t.density > 0.6)))
        this.playInst('bass', scaleMidi(t, chordDeg) - 24 + (inBar === 8 && t.density > 0.5 ? 7 : 0), time, sd * (inBar === 14 ? 2 : 7), 1, out);
      if (t.bass === 'walk' && inBar % 4 === 0) {
        const steps = [0, 2, 4, 5];
        this.playInst('walkbass', scaleMidi(t, chordDeg + steps[inBar / 4]) - 24, time, sd * 3.6, inBar === 0 ? 1 : 0.8, out);
      }
      // 아르페지오 (밀도 높은 곡)
      if (t.density >= 0.55 && t.lead2 && inBar % 4 === 2) this.playInst(t.lead2, scaleMidi(t, chordDeg + [0, 2, 4, 2][inBar / 4 | 0] + 7), time, sd * 2, 0.35, out);
      // 드럼
      switch (t.drums) {
        case 'soft':
          if (inBar === 0 || inBar === 8) this.drum('kick', time, 0.7, out);
          if (inBar % 4 === 2) this.drum('shaker', time, 0.8, out);
          break;
        case 'bossa':
          if ([0, 6, 8, 14].includes(inBar)) this.drum('kick', time, 0.6, out);
          if ([3, 6, 10, 12].includes(inBar)) this.drum('rim', time, 0.6, out);
          if (inBar % 2 === 0) this.drum('shaker', time, 0.6, out);
          break;
        case 'lofi':
          if (inBar === 0 || inBar === 10) this.drum('kick', time, 0.8, out);
          if (inBar === 4 || inBar === 12) this.drum('snare', time, 0.55, out);
          if (inBar % 2 === 0) this.drum('hat', time, 0.6, out);
          break;
        case 'swing':
          if (inBar % 4 === 0 || inBar % 4 === 3) this.drum('ride', time, inBar % 4 === 0 ? 0.9 : 0.6, out);
          if (inBar === 4 || inBar === 12) this.drum('hat', time, 0.8, out);
          if (inBar % 4 === 0) this.drum('brush', time, 0.5, out);
          if (inBar === 0) this.drum('kick', time, 0.4, out);
          break;
        case 'march':
          if (inBar % 4 === 0) this.drum('kick', time, 0.55, out);
          if (inBar % 4 === 2) this.drum('rim', time, 0.5, out);
          if (inBar % 2 === 1) this.drum('shaker', time, 0.5, out);
          break;
      }
      this.nextTime += sd;
      this.stepIdx++;
    }
  }

  // ---------- 효과음 ----------
  sfx(name: string) {
    const file = DB.audio.sfx?.[name];
    if (file) {
      if (!Save.d.settings.sfx) return;
      const a = new window.Audio(file);
      a.volume = 0.7 * Save.d.settings.volume;
      a.play().catch(() => {});
      return;
    }
    if (!this.ctx) return;
    const t = this.ctx.currentTime + 0.01;
    const o = this.sfxGain;
    const N = (m: number) => this.mtof(m);
    switch (name) {
      case 'click': this.osc('square', 880, t, 0.03, o, 0.05); break;
      case 'type': this.osc('square', 600 + Math.random() * 200, t, 0.015, o, 0.02); break;
      case 'step': this.drum('brush', t, 0.25, o); break;
      case 'pick':
        this.osc('square', N(76), t, 0.06, o, 0.06); this.osc('square', N(83), t + 0.07, 0.12, o, 0.06); break;
      case 'coin':
        this.osc('square', N(83), t, 0.05, o, 0.05); this.osc('square', N(88), t + 0.06, 0.2, o, 0.05); break;
      case 'memory':
        [72, 76, 79, 84, 88].forEach((m, i) => this.playInst('bell', m, t + i * 0.08, 0.5, 0.9, o)); break;
      case 'chime':
        [79, 84].forEach((m, i) => this.playInst('bell', m, t + i * 0.12, 0.5, 0.8, o)); break;
      case 'success':
        [72, 76, 79, 84].forEach((m, i) => this.playInst('marimba', m, t + i * 0.09, 0.3, 1, o)); break;
      case 'fail':
        this.osc('triangle', N(64), t, 0.15, o, 0.1); this.osc('triangle', N(60), t + 0.15, 0.3, o, 0.1); break;
      case 'shutter': {
        this.drum('rim', t, 1, o); this.drum('snare', t + 0.05, 0.6, o);
        this.osc('square', 2400, t, 0.02, o, 0.04);
        break;
      }
      case 'beep': this.osc('sine', 1320, t, 0.12, o, 0.08); break;
      case 'splash': {
        const n = this.ctx.createBufferSource(); n.buffer = this.noise;
        const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(3000, t); f.frequency.exponentialRampToValueAtTime(300, t + 0.4);
        const g = this.ctx.createGain(); this.env(g, t, 0.01, 0.25, 0.4);
        n.connect(f).connect(g).connect(o); n.start(t); n.stop(t + 0.5);
        break;
      }
      case 'whoosh': {
        const n = this.ctx.createBufferSource(); n.buffer = this.noise;
        const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.5; f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(2400, t + 0.35);
        const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.2, t + 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
        n.connect(f).connect(g).connect(o); n.start(t); n.stop(t + 0.55);
        break;
      }
      case 'door': this.osc('triangle', 180, t, 0.12, o, 0.12); this.drum('rim', t + 0.05, 0.4, o); break;
      case 'ding': [88, 84].forEach((m, i) => this.playInst('bell', m, t + i * 0.35, 0.6, 0.9, o)); break;
      case 'stamp': this.drum('kick', t, 1, o); this.drum('snare', t, 0.5, o); break;
      case 'hit': this.playInst('marimba', 84, t, 0.2, 1, o); break;
      case 'miss': this.osc('sawtooth', 110, t, 0.12, o, 0.05); break;
      case 'paddle': this.drum('brush', t, 0.6, o); break;
      case 'open': [67, 72, 79].forEach((m, i) => this.osc('square', N(m), t + i * 0.05, 0.08, o, 0.04)); break;
    }
  }

  // ---------- 환경음 ----------
  ambience(name: string) {
    if (this.ambName === name && this.ambNodes.length) return;
    this.ambName = name;
    for (const n of this.ambNodes) { try { (n as AudioScheduledSourceNode).stop?.(); } catch { /* */ } n.disconnect(); }
    this.ambNodes = [];
    if (!this.ctx || !name) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    const lfo = ctx.createOscillator();
    const lg = ctx.createGain();
    const cfg: Record<string, [BiquadFilterType, number, number, number, number]> = {
      waves: ['lowpass', 600, 0.12, 0.12, 0.08],
      city: ['lowpass', 380, 0.07, 0.05, 0.02],
      night: ['highpass', 4500, 0.02, 0.3, 0.015],
      crowd: ['bandpass', 900, 0.07, 0.4, 0.03],
      airport: ['lowpass', 500, 0.05, 0.08, 0.01],
      cabin: ['lowpass', 260, 0.16, 0.05, 0.01],
      river: ['lowpass', 500, 0.07, 0.2, 0.03],
      rain: ['highpass', 1200, 0.08, 0.5, 0.02],
      wind: ['bandpass', 500, 0.05, 0.1, 0.04],
      train: ['lowpass', 300, 0.14, 2.2, 0.05],
    };
    const c = cfg[name];
    if (!c) return;
    f.type = c[0];
    f.frequency.value = c[1];
    g.gain.value = c[2];
    lfo.frequency.value = c[3];
    lg.gain.value = c[4];
    lfo.connect(lg).connect(g.gain);
    src.connect(f).connect(g).connect(this.ambGain);
    src.start();
    lfo.start();
    this.ambNodes.push(src, f, g, lfo, lg);
    // 밤 귀뚜라미
    if (name === 'night') {
      const o = ctx.createOscillator();
      o.frequency.value = 4200;
      const og = ctx.createGain();
      og.gain.value = 0;
      const tr = ctx.createOscillator();
      tr.type = 'square';
      tr.frequency.value = 18;
      const tg = ctx.createGain();
      tg.gain.value = 0.006;
      tr.connect(tg).connect(og.gain);
      o.connect(og).connect(this.ambGain);
      o.start(); tr.start();
      this.ambNodes.push(o, og, tr, tg);
    }
  }
}

export const Sound = new Engine();
(window as unknown as { __audio: Engine }).__audio = Sound;
