// 색소폰 펍 재즈 리듬게임: 절차적 재즈 트랙의 색소폰 멜로디에 맞춰 4개 레인 노트 치기
import Phaser from 'phaser';
import { setupView, VW, VH, canvasTex, playerKeys } from './common';
import { makeCanvas, P, rng } from '../art/pixel';
import { ensureProp } from '../art/props';
import { Sound } from '../core/audio';
import { Input } from '../core/input';
import { UI, h } from '../ui/ui';
import { finishMini, exitButton, MiniData } from './mini';

const LANES = 4;
const LANE_W = 22;
const X0 = VW / 2 - (LANES * LANE_W) / 2;
const HIT_Y = 150;
const TRAVEL = 1.6; // 노트가 내려오는 시간(초)
const KEYS = ['d', 'f', 'j', 'k'];
const COLORS = [0xff7ab0, 0xffd36a, 0x6ad7ff, 0x9a7aff];

interface N { t: number; lane: number; o?: Phaser.GameObjects.Image; done: boolean }

export class RhythmScene extends Phaser.Scene {
  d!: MiniData;
  notes: N[] = [];
  t0 = 0;
  score = 0;
  combo = 0;
  maxCombo = 0;
  hits = { perfect: 0, good: 0, miss: 0 };
  judge!: Phaser.GameObjects.Text;
  info!: Phaser.GameObjects.Text;
  ended = false;
  started = false;
  useAudio = true;
  pads: Phaser.GameObjects.Rectangle[] = [];
  spot!: Phaser.GameObjects.Image;
  private touchEl?: HTMLElement;
  private offs: (() => void)[] = [];
  private keyH?: (e: KeyboardEvent) => void;
  constructor() {
    super('Rhythm');
  }

  create(data: MiniData) {
    this.d = data;
    this.notes = [];
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.hits = { perfect: 0, good: 0, miss: 0 };
    this.ended = false;
    this.started = false;
    this.pads = [];
    this.offs = [];
    setupView(this, '#1a0f16');
    UI.showHud(false);
    Sound.stopBgm();
    Sound.ambience('crowd');
    // 무대 배경
    this.add.image(0, 0, canvasTex(this, 'rh_bg', () => {
      const { c, x } = makeCanvas(VW, VH);
      const p = new P(x);
      p.vgrad(0, 0, VW, VH, ['#2a1620', '#1e1018', '#140a10']);
      // 벽돌
      const R = rng(4);
      for (let y = 0; y < 110; y += 6) for (let xx = (y / 6) % 2 ? -6 : 0; xx < VW; xx += 12) if (R() < 0.6) p.r(xx + 1, y + 1, 10, 4, R() < 0.5 ? '#3a1e24' : '#331a20');
      // 무대
      p.r(0, 112, VW, 6, '#6a3a2a'); p.r(0, 112, VW, 1, '#9a5a3a'); p.r(0, 118, VW, 62, '#24141a');
      return c;
    })).setOrigin(0);
    this.add.image(40, 112, ensureProp(this, 'piano')).setOrigin(0.5, 1);
    this.add.image(282, 112, ensureProp(this, 'drums')).setOrigin(0.5, 1);
    this.add.image(250, 112, ensureProp(this, 'micstand')).setOrigin(0.5, 1);
    this.add.image(VW / 2, 30, ensureProp(this, 'neon', 'SAXOPHONE|#ffb03a')).setOrigin(0.5, 0.5);
    this.add.image(VW / 2, 30, 'light').setScale(1.4, 0.5).setTint(0xffb03a).setAlpha(0.35).setBlendMode(Phaser.BlendModes.ADD);
    // 연주자 실루엣 (색소폰)
    const player = this.add.image(250, 110, canvasTex(this, 'rh_sax', () => {
      const { c, x } = makeCanvas(20, 34);
      const p = new P(x);
      p.circle(10, 5, 4, '#4a2a2a'); p.r(5, 10, 10, 14, '#1a1a24'); p.r(6, 24, 3, 10, '#1a1a24'); p.r(11, 24, 3, 10, '#1a1a24');
      p.r(12, 12, 2, 10, '#f2c14e'); p.r(10, 21, 5, 3, '#f2c14e'); p.px(13, 11, '#ffe7a3');
      return c;
    })).setOrigin(0.5, 1);
    this.tweens.add({ targets: player, angle: { from: -3, to: 3 }, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.spot = this.add.image(250, 80, 'light').setScale(1, 1.8).setTint(0xfff0c0).setAlpha(0.3).setBlendMode(Phaser.BlendModes.ADD);
    // 관객석의 두 사람
    const { me, other } = playerKeys();
    const a = this.add.sprite(26, VH + 2, me, 36).setOrigin(0.5, 1).setDepth(20).setScale(1.2);
    const b = this.add.sprite(294, VH + 2, other, 36).setOrigin(0.5, 1).setDepth(20).setScale(1.2);
    this.tweens.add({ targets: [a, b], y: VH + 1, duration: 250, yoyo: true, repeat: -1 });
    this.add.image(60, VH - 4, ensureProp(this, 'cafe_set')).setOrigin(0.5, 1).setDepth(19);
    // 레인
    const lane = this.add.graphics();
    lane.fillStyle(0x000000, 0.55);
    lane.fillRect(X0 - 2, 0, LANES * LANE_W + 4, VH);
    for (let i = 0; i <= LANES; i++) { lane.fillStyle(0xffffff, 0.12); lane.fillRect(X0 + i * LANE_W, 0, 1, VH); }
    lane.fillStyle(0xffe08a, 0.8);
    lane.fillRect(X0, HIT_Y, LANES * LANE_W, 1);
    for (let i = 0; i < LANES; i++) {
      const pad = this.add.rectangle(X0 + i * LANE_W + LANE_W / 2, HIT_Y + 8, LANE_W - 4, 10, COLORS[i], 0.25).setStrokeStyle(1, COLORS[i]);
      this.pads.push(pad);
      this.add.text(pad.x, pad.y, KEYS[i].toUpperCase(), { fontFamily: 'Galmuri9', fontSize: '8px', color: '#ffffff', resolution: 4 }).setOrigin(0.5);
    }
    canvasTex(this, 'rh_note', () => {
      const { c, x } = makeCanvas(18, 6);
      const p = new P(x);
      p.r(1, 0, 16, 6, '#ffffff'); p.r(0, 1, 18, 4, '#ffffff'); p.r(2, 1, 14, 1, '#ffffffaa' as string);
      return c;
    });
    this.judge = this.add.text(VW / 2, 120, '', { fontFamily: 'Galmuri11', fontSize: '10px', color: '#ffe08a', stroke: '#2b1e2e', strokeThickness: 3, resolution: 4 }).setOrigin(0.5).setDepth(30);
    this.info = this.add.text(6, 6, '', { fontFamily: 'Galmuri9', fontSize: '8px', color: '#ffffff', stroke: '#2b1e2e', strokeThickness: 2, resolution: 4 }).setDepth(30);
    // 입력
    this.keyH = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      const map: Record<string, number> = { d: 0, f: 1, j: 2, k: 3, arrowleft: 0, arrowdown: 1, arrowup: 2, arrowright: 3 };
      if (k in map) this.hit(map[k]);
    };
    window.addEventListener('keydown', this.keyH);
    this.touchEl = h('div', 'screen rh-touch');
    this.touchEl.innerHTML = KEYS.map((k, i) => `<button data-l="${i}">${k.toUpperCase()}</button>`).join('');
    this.touchEl.querySelectorAll('button').forEach((b) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.hit(+(b as HTMLElement).dataset.l!); }));
    UI.root.appendChild(this.touchEl);
    Input.setTouchVisible(false);
    if (data.free) exitButton('자유 여행 끝내기', () => this.finish(true));
    this.events.once('shutdown', () => {
      if (this.keyH) window.removeEventListener('keydown', this.keyH);
      this.touchEl?.remove();
      Input.setTouchVisible(true);
      this.offs.forEach((o) => o());
      Sound.bgm('jazz');
    });
    this.cameras.main.fadeIn(800);
    this.intro();
  }

  async intro() {
    const { other } = playerKeys();
    if (!this.d.free) await UI.say([{ who: other, text: '라이브 재즈다! 우리도 박자 맞춰 볼까?' }, { who: 'narration', text: `내려오는 음표가 노란 선에 닿을 때 ${Input.touch ? '아래 버튼' : 'D F J K (또는 방향키)'}를 눌러요.` }]);
    this.start();
  }

  start() {
    Sound.unlock();
    Sound.bgm('jazz');
    this.useAudio = !!Sound.ctx;
    const sd = Sound.stepDur('jazz');
    const lead = Sound.getLead('jazz');
    const begin = this.useAudio ? Sound.startTime : 0;
    this.t0 = this.useAudio ? 0 : this.time.now / 1000;
    const loops = this.d.free ? 4 : 2;
    const swing = 0.33;
    let last = -1;
    for (let L = 0; L < loops; L++)
      for (const n of lead) {
        const s = n.step + L * 128;
        let t = begin + s * sd + (s % 2 === 1 ? sd * swing : 0);
        if (t - last < sd * 1.5) continue; // 너무 촘촘한 음은 생략
        last = t;
        const lane = Math.abs(n.midi) % LANES;
        if (s < 16) continue; // 첫 마디는 듣기만
        t += 0;
        this.notes.push({ t, lane, done: false });
      }
    this.started = true;
  }

  now() {
    return this.useAudio ? Sound.now() : this.time.now / 1000 - this.t0;
  }

  update() {
    if (!this.started || this.ended) return;
    const t = this.now();
    let remaining = 0;
    for (const n of this.notes) {
      if (n.done) continue;
      remaining++;
      const dt = n.t - t;
      if (dt > TRAVEL) continue;
      if (!n.o) n.o = this.add.image(X0 + n.lane * LANE_W + LANE_W / 2, -6, 'rh_note').setTint(COLORS[n.lane]).setDepth(10);
      n.o.y = HIT_Y - (dt / TRAVEL) * (HIT_Y + 6);
      if (dt < -0.18) {
        n.done = true;
        n.o.destroy();
        this.hits.miss++;
        this.combo = 0;
        this.show('MISS', '#a0a0c0');
      }
    }
    this.info.setText(`SCORE ${this.score}   COMBO ${this.combo}`);
    this.spot.setAlpha(0.25 + Math.min(0.4, this.combo * 0.02));
    if (remaining === 0) this.finish(false);
  }

  hit(lane: number) {
    if (!this.started || this.ended || Input.lock) return;
    const pad = this.pads[lane];
    pad.setFillStyle(COLORS[lane], 0.8);
    this.time.delayedCall(90, () => pad.setFillStyle(COLORS[lane], 0.25));
    const t = this.now();
    let best: N | null = null;
    for (const n of this.notes) if (!n.done && n.lane === lane && Math.abs(n.t - t) < 0.2 && (!best || Math.abs(n.t - t) < Math.abs(best.t - t))) best = n;
    if (!best) { Sound.sfx('miss'); return; }
    const e = Math.abs(best.t - t);
    best.done = true;
    const o = best.o;
    if (o) this.tweens.add({ targets: o, scale: 2, alpha: 0, duration: 200, onComplete: () => o.destroy() });
    this.combo++;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    if (e < 0.07) { this.hits.perfect++; this.score += 100 + this.combo * 2; this.show('PERFECT', '#ffe08a'); }
    else { this.hits.good++; this.score += 50 + this.combo; this.show('GOOD', '#8ae0ff'); }
    // 반짝이
    const sp = this.add.image(pad.x, HIT_Y, 'light').setScale(0.3).setTint(COLORS[lane]).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: sp, scale: 0.6, alpha: 0, duration: 260, onComplete: () => sp.destroy() });
  }

  show(text: string, color: string) {
    this.judge.setText(text).setColor(color).setScale(1.3).setAlpha(1);
    this.tweens.killTweensOf(this.judge);
    this.tweens.add({ targets: this.judge, scale: 1, alpha: 0, duration: 600, delay: 200 });
  }

  async finish(quit: boolean) {
    if (this.ended) return;
    this.ended = true;
    this.notes.forEach((n) => n.o?.destroy());
    const total = this.hits.perfect + this.hits.good + this.hits.miss;
    const acc = total ? Math.round(((this.hits.perfect + this.hits.good * 0.6) / total) * 100) : 0;
    const rank = acc >= 90 ? 'S' : acc >= 75 ? 'A' : acc >= 55 ? 'B' : 'C';
    if (!quit) {
      Sound.sfx('success');
      const { me, other } = playerKeys();
      await UI.say([
        { who: 'narration', text: `연주 끝! 랭크 ${rank} · 정확도 ${acc}% · 최고 콤보 ${this.maxCombo}` },
        { who: other, text: rank === 'S' || rank === 'A' ? '우리 박자감 뭐야? 연주자분이 엄지 척 해줬어!' : '노래가 너무 좋아서 박자 놓쳤어. 그래도 행복해.' },
        { who: me, text: '오늘 하루, 완벽한 마무리다.' },
      ]);
    }
    finishMini(this, this.d, { rank, acc });
  }
}
