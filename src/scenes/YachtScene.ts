// 요트 위 노을: 시간에 따라 변하는 하늘/바다, 물결, 바닷바람, 갈매기, 노을 사진 촬영 미니게임
import Phaser from 'phaser';
import { setupView, VW, VH, canvasTex, playerKeys } from './common';
import { SKIES, cloudSprite, stars } from '../art/backdrops';
import { makeCanvas, P, rng, mix } from '../art/pixel';
import { DB } from '../core/data';
import { Sound } from '../core/audio';
import { Input } from '../core/input';
import { takePhoto } from '../core/photo';
import { UI } from '../ui/ui';
import { finishMini, hintBar, exitButton, MiniData } from './mini';

const HZ = 100;
const KEYS = ['afternoon', 'sunset', 'dusk', 'night'];
const SEA: Record<string, string[]> = {
  afternoon: ['#5ab8d8', '#2f8ab8', '#1a5a8a'],
  sunset: ['#f09a7a', '#8a5a8a', '#2a3a7a'],
  dusk: ['#7a4a7a', '#3a2a5a', '#141838'],
  night: ['#2a2a5a', '#161a40', '#0a0c22'],
};

export class YachtScene extends Phaser.Scene {
  t = 0;
  dur = 64000;
  skies: Phaser.GameObjects.Image[] = [];
  seas: Phaser.GameObjects.Image[] = [];
  sun!: Phaser.GameObjects.Arc;
  sunGlow!: Phaser.GameObjects.Image;
  glitter: Phaser.GameObjects.Rectangle[] = [];
  boat!: Phaser.GameObjects.Container;
  me!: Phaser.GameObjects.Sprite;
  other!: Phaser.GameObjects.Sprite;
  keys = { me: 'seeun', other: 'euna' };
  data0!: MiniData;
  busy = false;
  shots = 0;
  best = 0;
  ended = false;
  private offs: (() => void)[] = [];
  private hint?: HTMLElement;
  facing: 'left' | 'right' = 'right';
  starLayer!: Phaser.GameObjects.Image;
  talkIdx = 0;

  constructor() {
    super('Yacht');
  }

  create(data: MiniData) {
    this.data0 = data;
    this.t = 0;
    this.shots = 0;
    this.best = 0;
    this.busy = false;
    this.ended = false;
    this.offs = [];
    this.skies = [];
    this.seas = [];
    this.glitter = [];
    this.talkIdx = 0;
    setupView(this, '#0a0c1e');
    UI.showHud(false);
    Input.setTouchVisible(true);
    Sound.bgm('yacht');
    Sound.ambience('waves');
    this.keys = playerKeys();

    // 하늘 키프레임 (크로스페이드)
    KEYS.forEach((k, i) => {
      const img = this.add.image(0, 0, canvasTex(this, 'y_sky_' + k, () => {
        const { c, x } = makeCanvas(VW, HZ + 2);
        new P(x).vgrad(0, 0, VW, HZ + 2, SKIES[k]);
        return c;
      })).setOrigin(0).setAlpha(i === 0 ? 1 : 0);
      this.skies.push(img);
    });
    this.starLayer = this.add.image(0, 0, canvasTex(this, 'y_stars', () => {
      const { c, x } = makeCanvas(VW, HZ);
      stars(new P(x), VW, HZ * 0.8, 70, 12);
      return c;
    })).setOrigin(0).setAlpha(0);
    // 구름
    for (let i = 0; i < 7; i++) {
      const cl = this.add.image(Math.random() * VW, 12 + Math.random() * 50, canvasTex(this, 'y_cl' + i, () => cloudSprite(70, 26, 50 + i, '#ffffff', '#d6e4f0'))).setAlpha(0.85);
      (cl as unknown as { sp: number }).sp = 0.05 + Math.random() * 0.08;
      this.events.on('update', () => { cl.x -= (cl as unknown as { sp: number }).sp; if (cl.x < -50) cl.x = VW + 50; });
      this.tweens.addCounter({ from: 0, to: 1, duration: this.dur, onUpdate: (tw) => { const v = tw.getValue() ?? 0; cl.setTint(Phaser.Display.Color.HexStringToColor(v < 0.5 ? mix('#ffffff', '#ffb08a', v * 2) : mix('#ffb08a', '#5a3a7a', (v - 0.5) * 2)).color); } });
    }
    // 해
    this.sunGlow = this.add.image(230, 40, 'light').setScale(1.8).setTint(0xffd890).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.6);
    this.sun = this.add.circle(230, 40, 11, 0xfff3c8);
    // 먼 섬
    this.add.image(0, HZ - 8, canvasTex(this, 'y_island', () => {
      const { c, x } = makeCanvas(VW, 10);
      const p = new P(x);
      p.ellipse(60, 10, 40, 7, '#3a3a5a');
      p.ellipse(110, 10, 22, 4, '#3a3a5a');
      p.ellipse(290, 10, 30, 5, '#3a3a5a');
      return c;
    })).setOrigin(0).setAlpha(0.8);
    // 바다
    KEYS.forEach((k, i) => {
      const img = this.add.image(0, HZ, canvasTex(this, 'y_sea_' + k, () => {
        const { c, x } = makeCanvas(VW, VH - HZ);
        new P(x).vgrad(0, 0, VW, VH - HZ, SEA[k]);
        return c;
      })).setOrigin(0).setAlpha(i === 0 ? 1 : 0);
      this.seas.push(img);
    });
    // 물결 & 태양 반사
    const R = rng(3);
    for (let i = 0; i < 90; i++) {
      const y = HZ + 2 + Math.pow(R(), 1.4) * (VH - HZ - 30);
      const w = 3 + (y - HZ) * 0.15 + R() * 6;
      const r = this.add.rectangle(R() * VW, y, w, 1, 0xffffff).setAlpha(0);
      this.tweens.add({ targets: r, alpha: { from: 0, to: 0.5 }, x: r.x - 6, duration: 1400 + R() * 1400, yoyo: true, repeat: -1, delay: R() * 2000 });
    }
    for (let i = 0; i < 26; i++) {
      const g = this.add.rectangle(230, HZ + 2 + i * 2.4, 4 + i * 1.4, 1, 0xffe6a8).setAlpha(0.7).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: g, scaleX: { from: 0.5, to: 1.3 }, alpha: { from: 0.3, to: 0.9 }, duration: 500 + Math.random() * 700, yoyo: true, repeat: -1 });
      this.glitter.push(g);
    }
    // 갈매기
    this.time.addEvent({
      delay: 7000, loop: true, callback: () => {
        const b = this.add.graphics().setDepth(5);
        b.lineStyle(1, 0x2b1e2e, 1);
        b.beginPath(); b.moveTo(-4, 0); b.lineTo(0, 2); b.lineTo(4, 0); b.strokePath();
        b.setPosition(VW + 10, 20 + Math.random() * 40);
        this.tweens.add({ targets: b, scaleY: { from: 1, to: -0.5 }, duration: 240, yoyo: true, repeat: -1 });
        this.tweens.add({ targets: b, x: -20, y: b.y + 12, duration: 12000, onComplete: () => b.destroy() });
      },
    });
    this.buildBoat();
    this.cameras.main.fadeIn(800);
    this.hint = hintBar(`← → 갑판 걷기 · <b>${Input.touch ? 'A' : 'Space'}</b> 노을 사진 찍기 · 해가 수평선에 닿을 때가 가장 예뻐요`);
    if (data.free) exitButton('자유 여행 끝내기', () => this.leave());
    this.offs.push(Input.on('action', () => this.shoot()));
    this.offs.push(Input.on('cancel', () => { if (data.free) this.leave(); }));
    this.events.once('shutdown', () => { this.offs.forEach((o) => o()); this.hint?.remove(); this.events.removeAllListeners('update'); });
    this.time.delayedCall(1200, () => UI.caption('오션마리나 출발 · 바다 위로', '15:00 요트투어', 'travel'));
    this.time.delayedCall(4200, () => UI.root.querySelectorAll('.caption.travel').forEach((e) => e.remove()));
    this.time.addEvent({ delay: 14000, loop: true, callback: () => this.chat() });
  }

  buildBoat() {
    const deck = canvasTex(this, 'y_deck', () => {
      const { c, x } = makeCanvas(VW + 40, 70);
      const p = new P(x);
      // 선체
      for (let y = 22; y < 70; y++) p.r(0, y, VW + 40, 1, y < 26 ? '#ffffff' : y < 30 ? '#2f6fb0' : '#f4f6f8');
      p.r(0, 22, VW + 40, 1, '#c0c8d0');
      // 갑판 (나무)
      p.r(0, 14, VW + 40, 9, '#c4895a');
      for (let i = 0; i < VW + 40; i += 12) p.r(i, 14, 1, 9, '#8c5636');
      p.r(0, 14, VW + 40, 1, '#dba06b');
      // 난간
      p.r(0, 0, VW + 40, 2, '#e8ecf2');
      for (let i = 4; i < VW + 40; i += 14) p.r(i, 2, 1, 12, '#c8ced8');
      p.r(0, 7, VW + 40, 1, '#c8ced8');
      // 둥근 창
      for (let i = 20; i < VW + 40; i += 36) { p.circle(i, 40, 3, '#4a6a8a'); p.px(i - 1, 39, '#9fd7ef'); }
      return c;
    });
    this.boat = this.add.container(-20, 142).setDepth(10);
    const deckImg = this.add.image(0, 0, deck).setOrigin(0);
    // 돛대 + 깃발
    const mast = this.add.rectangle(60, -70, 2, 84, 0xd8dde4).setOrigin(0.5, 0);
    const sail = this.add.image(62, -66, canvasTex(this, 'y_sail', () => {
      const { c, x } = makeCanvas(60, 74);
      const p = new P(x);
      for (let y = 0; y < 72; y++) p.r(0, y, Math.round(y * 0.8), 1, y % 9 === 0 ? '#e8ecf2' : '#ffffff');
      return c;
    })).setOrigin(0, 0);
    const flag = this.add.rectangle(61, -70, 10, 5, 0xe8453a).setOrigin(0, 0.5);
    this.tweens.add({ targets: flag, scaleX: { from: 1, to: 0.7 }, duration: 260, yoyo: true, repeat: -1 });
    this.tweens.add({ targets: sail, scaleX: { from: 1, to: 0.94 }, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.me = this.add.sprite(150, 15, this.keys.me, 16).setOrigin(0.5, 1);
    this.other = this.add.sprite(176, 15, this.keys.other, 16).setOrigin(0.5, 1);
    this.other.anims.play(`${this.keys.other}-idle-right`);
    this.boat.add([mast, sail, flag, deckImg, this.me, this.other]);
    // 흔들림
    this.tweens.add({ targets: this.boat, y: 144, angle: { from: -0.6, to: 0.6 }, duration: 2200, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }

  update(_t: number, dt: number) {
    if (!this.ended || this.data0.free) this.t += dt;
    let v = Math.min(1, this.t / this.dur);
    if (this.data0.free && this.t > this.dur * 1.15) { this.t = 0; v = 0; }
    // 하늘/바다 블렌드
    const seg = v * (KEYS.length - 1);
    const i = Math.min(KEYS.length - 2, Math.floor(seg));
    const f = seg - i;
    this.skies.forEach((s, k) => s.setAlpha(k === i ? 1 : k === i + 1 ? f : 0));
    this.seas.forEach((s, k) => s.setAlpha(k === i ? 1 : k === i + 1 ? f : 0));
    this.skies[i].setAlpha(1);
    this.starLayer.setAlpha(Math.max(0, (v - 0.6) * 2.5));
    // 해 위치/색
    const sy = 34 + v * 90;
    this.sun.setPosition(230, sy);
    this.sunGlow.setPosition(230, sy).setAlpha(sy > HZ + 6 ? Math.max(0, 0.6 - (sy - HZ) * 0.04) : 0.6);
    const sc = v < 0.45 ? mix('#fff6d8', '#ffd27a', v / 0.45) : mix('#ffd27a', '#ff6a4a', Math.min(1, (v - 0.45) / 0.3));
    this.sun.setFillStyle(Phaser.Display.Color.HexStringToColor(sc).color);
    this.sun.setVisible(sy < HZ + 11);
    // 수평선 아래 가리기 (해가 바다 뒤로)
    if (sy + 11 > HZ) {
      const cut = Math.max(0, HZ - (sy - 11));
      this.sun.setScale(1, Math.max(0.01, cut / 22));
      this.sun.setY(HZ - cut / 2);
    } else this.sun.setScale(1);
    this.glitter.forEach((g) => g.setVisible(sy < HZ + 8).setFillStyle(Phaser.Display.Color.HexStringToColor(sc).color));
    // 캐릭터 이동
    if (!this.busy) {
      const d = Input.dir();
      const nx = Phaser.Math.Clamp(this.me.x + d.x * 0.9 * (dt / 16.67), 90, 300);
      if (d.x) {
        this.facing = d.x < 0 ? 'left' : 'right';
        this.me.x = nx;
        this.me.anims.play(`${this.keys.me}-walk-${this.facing}`, true);
      } else this.me.anims.play(`${this.keys.me}-idle-${this.facing}`, true);
      const target = this.me.x + 24;
      if (Math.abs(this.other.x - target) > 3) {
        const dir = this.other.x < target ? 1 : -1;
        this.other.x += dir * 0.8 * (dt / 16.67);
        this.other.anims.play(`${this.keys.other}-walk-${dir > 0 ? 'right' : 'left'}`, true);
      } else this.other.anims.play(`${this.keys.other}-idle-right`, true);
    }
    if (v >= 1 && !this.ended && !this.data0.free) this.onSunset();
  }

  /** 해가 수평선에 가까울수록 높은 점수 */
  quality() {
    const sy = 34 + Math.min(1, this.t / this.dur) * 90;
    const d = Math.abs(sy - (HZ - 4));
    return Math.max(0, 100 - d * 4);
  }

  async shoot() {
    if (this.busy || Input.lock) return;
    this.busy = true;
    this.me.anims.play(`${this.keys.me}-photo`);
    UI.viewfinder(true, '요트 위 노을');
    await new Promise((r) => setTimeout(r, 500));
    UI.viewfinder(false);
    const q = this.quality();
    const first = this.shots === 0;
    this.shots++;
    if (q >= this.best || first) {
      this.best = Math.max(this.best, q);
      await takePhoto(this, 'yacht_sunset', { day: 2, map: 'yacht', caption: q > 70 ? DB.photospots.find((s) => s.id === 'yacht_sunset')?.caption : '노을이 지기 시작한 파타야 바다' });
    } else {
      Sound.sfx('shutter');
      UI.flash();
    }
    const msg = q > 85 ? '완벽한 순간이야! 해가 수평선에 딱 걸렸어.' : q > 60 ? '예쁘다… 노을빛이 바다에 번져.' : this.t < this.dur * 0.5 ? '조금 더 기다리면 노을이 더 예뻐질 것 같아.' : '해가 벌써 졌네… 그래도 하늘 색이 예뻐.';
    await UI.say([{ who: this.keys.other, text: msg }]);
    this.busy = false;
    if (this.ended) this.leave();
  }

  async chat() {
    if (this.busy || Input.lock || this.ended) return;
    const lines = DB.dialogues.events['yacht_talk'] || [];
    if (!lines.length) return;
    const l = lines[this.talkIdx++ % lines.length];
    const who = l.who === 'player' ? this.keys.me : l.who === 'partner' ? this.keys.other : l.who;
    UI.toast(`<b>${DB.characters[who]?.name || ''}</b> ${l.text}`, 3600, 'talk');
  }

  async onSunset() {
    this.ended = true;
    if (this.busy) return;
    if (this.shots === 0) {
      this.busy = true;
      await UI.say([{ who: this.keys.other, text: '해가 다 졌어! 그래도 지금 하늘도 예쁘다, 한 장 찍자.' }]);
      this.busy = false;
      await this.shoot();
      return;
    }
    this.leave();
  }

  async leave() {
    if (this.busy && !this.ended) return;
    this.busy = true;
    if (!this.data0.free) await UI.say([{ who: 'narration', text: '18:30 · 요트가 다시 오션마리나 선착장으로 돌아왔다.' }]);
    finishMini(this, this.data0, { best: this.best });
  }
}
