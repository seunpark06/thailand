// 촘아룬 테라스에서 바라본 왓아룬 야경: 강물 반사, 지나가는 배, 촛불, 야경 사진 촬영
import Phaser from 'phaser';
import { setupView, VW, VH, canvasTex, playerKeys } from './common';
import { watArun } from '../art/backdrops';
import { makeCanvas, P, rng } from '../art/pixel';
import { ensureProp } from '../art/props';
import { DB } from '../core/data';
import { Sound } from '../core/audio';
import { Input } from '../core/input';
import { takePhoto } from '../core/photo';
import { UI } from '../ui/ui';
import { finishMini, hintBar, exitButton, MiniData } from './mini';

const HZ = 104; // 강 수평선
const BD_H = 108;

export class WatArunScene extends Phaser.Scene {
  d!: MiniData;
  frame!: Phaser.GameObjects.Graphics;
  fx = 160;
  fy = 70;
  busy = false;
  boats: Phaser.GameObjects.Container[] = [];
  glow!: Phaser.GameObjects.Image;
  lit = 0;
  shots = 0;
  private hint?: HTMLElement;
  private offs: (() => void)[] = [];
  constructor() {
    super('WatArun');
  }

  create(data: MiniData) {
    this.d = data;
    this.busy = true;
    this.boats = [];
    this.shots = 0;
    this.offs = [];
    this.fx = 120;
    this.fy = 70;
    this.lit = 0;
    setupView(this, '#0a0c26');
    UI.showHud(false);
    Input.setTouchVisible(true);
    Sound.bgm('watarun');
    Sound.ambience('river');
    const bdKey = canvasTex(this, 'wa_bd', () => watArun(VW, BD_H, HZ));
    this.add.image(0, 0, bdKey).setOrigin(0);
    // 왓아룬 조명 (점등 연출)
    this.glow = this.add.image(VW / 2, HZ - 34, 'light').setScale(2.4, 2).setTint(0xffc060).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD);
    const glow2 = this.add.image(VW / 2, HZ - 50, 'light').setScale(0.9, 1.6).setTint(0xffe8a0).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: [this.glow], alpha: { from: 0.45, to: 0.6 }, duration: 2400, yoyo: true, repeat: -1, ease: 'Sine.inOut', paused: true });
    // 강 (아래쪽)
    this.add.image(0, BD_H, canvasTex(this, 'wa_river', () => {
      const { c, x } = makeCanvas(VW, VH - BD_H);
      new P(x).vgrad(0, 0, VW, VH - BD_H, ['#1a1a44', '#121436', '#0a0c26']);
      return c;
    })).setOrigin(0);
    this.reflection(bdKey);
    // 수면 반짝임
    const R = rng(21);
    for (let i = 0; i < 80; i++) {
      const x = R() * VW, y = BD_H + 2 + R() * (VH - BD_H - 30);
      const nearT = Math.abs(x - VW / 2) < 40;
      const l = this.add.rectangle(x, y, 2 + R() * 6, 1, nearT ? 0xffd27a : 0x8a9ae0).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: l, alpha: { from: 0, to: nearT ? 0.9 : 0.4 }, x: x + 3, duration: 900 + R() * 1400, yoyo: true, repeat: -1, delay: R() * 2000 });
    }
    // 지나가는 배
    this.time.addEvent({ delay: 9000, loop: true, callback: () => this.spawnBoat() });
    this.time.delayedCall(2500, () => this.spawnBoat());
    // 전경: 촘아룬 테라스 난간, 테이블, 촛불, 두 사람 뒷모습
    this.add.image(0, VH, canvasTex(this, 'wa_terrace', () => {
      const { c, x } = makeCanvas(VW, 40);
      const p = new P(x);
      p.r(0, 18, VW, 22, '#2a1a1e');
      p.r(0, 18, VW, 2, '#5a3a32');
      for (let i = 0; i < VW; i += 10) p.r(i + 3, 0, 3, 18, '#3a2626');
      p.r(0, 0, VW, 3, '#6a4a3a');
      p.r(0, 3, VW, 1, '#3a2626');
      return c;
    })).setOrigin(0, 1).setDepth(20);
    const table = this.add.image(250, VH - 6, ensureProp(this, 'dining_set')).setOrigin(0.5, 1).setDepth(21);
    void table;
    const candle = this.add.image(250, VH - 34, 'light').setScale(0.5).setTint(0xffb050).setAlpha(0.7).setBlendMode(Phaser.BlendModes.ADD).setDepth(22);
    this.tweens.add({ targets: candle, alpha: { from: 0.5, to: 0.8 }, scale: { from: 0.45, to: 0.55 }, duration: 160, yoyo: true, repeat: -1 });
    const { me, other } = playerKeys();
    const a = this.add.sprite(52, VH + 2, me, 36).setOrigin(0.5, 1).setDepth(23).setScale(1.4);
    const b = this.add.sprite(76, VH + 2, other, 36).setOrigin(0.5, 1).setDepth(23).setScale(1.4);
    a.setTint(0x8a7aa0);
    b.setTint(0x8a7aa0);
    // 꼬마전구 줄
    for (let i = 0; i < 22; i++) {
      const x = i * 15 + 4, y = 6 + Math.sin(i / 21 * Math.PI) * 10;
      const bulb = this.add.image(x, y, 'light').setScale(0.08).setTint(0xffd890).setBlendMode(Phaser.BlendModes.ADD).setDepth(24);
      this.add.rectangle(x, y, 1, 1, 0xfff2c8).setDepth(24);
      this.tweens.add({ targets: bulb, alpha: { from: 0.6, to: 1 }, duration: 600 + (i % 4) * 200, yoyo: true, repeat: -1 });
    }
    // 반딧불 같은 보케
    for (let i = 0; i < 10; i++) {
      const bk = this.add.image(R() * VW, 120 + R() * 50, 'light').setScale(0.12 + R() * 0.12).setTint(0xffc080).setAlpha(0.25).setBlendMode(Phaser.BlendModes.ADD).setDepth(25);
      this.tweens.add({ targets: bk, x: bk.x + 10, alpha: { from: 0.1, to: 0.35 }, duration: 3000 + R() * 2000, yoyo: true, repeat: -1 });
    }
    // 뷰파인더 프레임
    this.frame = this.add.graphics().setDepth(30).setVisible(false);
    this.events.once('shutdown', () => { this.offs.forEach((o) => o()); this.hint?.remove(); });
    this.cameras.main.fadeIn(1200);
    this.intro(glow2);
  }

  async intro(glow2: Phaser.GameObjects.Image) {
    const { me, other } = playerKeys();
    if (!this.d.free) {
      await UI.say(DB.dialogues.events['wa_intro'] || [{ who: other, text: '와… 저게 왓아룬이야?' }]);
    }
    // 점등 연출
    Sound.sfx('chime');
    this.tweens.add({ targets: this.glow, alpha: 0.55, duration: 2200, onComplete: () => this.tweens.add({ targets: this.glow, alpha: { from: 0.55, to: 0.42 }, duration: 2400, yoyo: true, repeat: -1, ease: 'Sine.inOut' }) });
    this.tweens.add({ targets: glow2, alpha: 0.35, duration: 2600 });
    this.lit = 1;
    await new Promise((r) => setTimeout(r, 1800));
    if (!this.d.free) await UI.say([{ who: me, text: '이 장면은 꼭 사진으로 남겨야 해. 배가 앞을 지나갈 때 찍으면 더 예쁠 것 같아!' }]);
    this.busy = false;
    this.frame.setVisible(true);
    this.hint = hintBar(`방향키로 구도 잡기 · <b>${Input.touch ? 'A' : 'Space'}</b> 촬영 · 왓아룬을 가운데에, 배가 지나갈 때 찍으면 보너스!`);
    this.offs.push(Input.on('action', () => this.shoot()));
    if (this.d.free) exitButton('자유 여행 끝내기', () => this.leave());
    this.offs.push(Input.on('cancel', () => { if (this.d.free || this.shots > 0) this.leave(); }));
  }

  reflection(bdKey: string) {
    const src = this.textures.get(bdKey).getSourceImage() as HTMLCanvasElement;
    const h = VH - BD_H - 20;
    const c = document.createElement('canvas');
    c.width = VW;
    c.height = h;
    const ctx = c.getContext('2d')!;
    if (this.textures.exists('wa_refl')) this.textures.remove('wa_refl');
    const tex = this.textures.addCanvas('wa_refl', c)!;
    this.add.image(0, BD_H, 'wa_refl').setOrigin(0).setAlpha(0.8).setBlendMode(Phaser.BlendModes.ADD);
    let t = 0;
    this.time.addEvent({
      delay: 80, loop: true, callback: () => {
        t += 0.08;
        ctx.clearRect(0, 0, VW, h);
        for (let y = 0; y < h; y++) {
          const sy = HZ - 2 - Math.floor(y * 1.15);
          if (sy < 0) break;
          if (y % 3 === 2 && y > 6) continue;
          const off = Math.round(Math.sin(y * 0.4 + t * 3) * (1 + y * 0.05) + Math.sin(y * 0.13 - t * 1.4) * 1.5);
          ctx.drawImage(src, 0, sy, VW, 1, off, y, VW, 1);
        }
        ctx.globalCompositeOperation = 'source-atop';
        ctx.fillStyle = 'rgba(30,24,70,0.4)';
        ctx.fillRect(0, 0, VW, h);
        ctx.globalCompositeOperation = 'source-over';
        tex.refresh();
      },
    });
  }

  spawnBoat() {
    const dir = Math.random() < 0.5 ? 1 : -1;
    const y = BD_H + 22 + Math.random() * 14;
    const boat = this.add.container(dir > 0 ? -70 : VW + 70, y).setDepth(10);
    const img = this.add.image(0, 0, ensureProp(this, 'ferry')).setOrigin(0.5, 1).setFlipX(dir < 0);
    const glow = this.add.image(0, -8, 'light').setScale(0.9, 0.5).setTint(0xffc070).setAlpha(0.5).setBlendMode(Phaser.BlendModes.ADD);
    const refl = this.add.image(0, 8, 'light').setScale(0.8, 0.2).setTint(0xffb050).setAlpha(0.4).setBlendMode(Phaser.BlendModes.ADD);
    boat.add([refl, img, glow]);
    this.tweens.add({ targets: boat, y: y + 1, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.tweens.add({ targets: boat, x: dir > 0 ? VW + 70 : -70, duration: 18000, onComplete: () => { boat.destroy(); this.boats = this.boats.filter((b) => b !== boat); } });
    this.boats.push(boat);
  }

  update() {
    if (this.busy) return;
    const d = Input.dir();
    this.fx = Phaser.Math.Clamp(this.fx + d.x * 1.2, 50, VW - 50);
    this.fy = Phaser.Math.Clamp(this.fy + d.y * 1.2, 34, VH - 50);
    const g = this.frame;
    g.clear();
    const w = 96, h = 56;
    const x0 = this.fx - w / 2, y0 = this.fy - h / 2;
    const good = this.score() > 70;
    g.lineStyle(1, good ? 0xffe08a : 0xffffff, 0.95);
    const L = 8;
    for (const [cx, cy, sx, sy] of [[x0, y0, 1, 1], [x0 + w, y0, -1, 1], [x0, y0 + h, 1, -1], [x0 + w, y0 + h, -1, -1]]) {
      g.lineBetween(cx, cy, cx + sx * L, cy);
      g.lineBetween(cx, cy, cx, cy + sy * L);
    }
    g.lineStyle(1, 0xffffff, 0.25);
    g.lineBetween(x0 + w / 3, y0, x0 + w / 3, y0 + h);
    g.lineBetween(x0 + (2 * w) / 3, y0, x0 + (2 * w) / 3, y0 + h);
    g.lineBetween(x0, y0 + h / 3, x0 + w, y0 + h / 3);
    g.lineBetween(x0, y0 + (2 * h) / 3, x0 + w, y0 + (2 * h) / 3);
    if (good) { g.fillStyle(0xffe08a, 1); g.fillCircle(x0 + w - 6, y0 + 6, 2); }
  }

  boatInFrame() {
    return this.boats.some((b) => Math.abs(b.x - this.fx) < 48 && Math.abs(b.y - 10 - this.fy) < 30);
  }

  score() {
    const tx = VW / 2, ty = HZ - 30;
    const d = Math.hypot(this.fx - tx, (this.fy - ty) * 1.3);
    return Math.max(0, 100 - d * 1.6) + (this.boatInFrame() ? 15 : 0);
  }

  async shoot() {
    if (this.busy || Input.lock) return;
    this.busy = true;
    const s = this.score();
    const boat = this.boatInFrame();
    this.frame.setVisible(false);
    // 카메라를 프레임으로 줌 → 촬영
    const cam = this.cameras.main;
    cam.pan(this.fx, this.fy, 500, 'Sine.inOut');
    cam.zoomTo(2 * Math.min(320 / 96, 180 / 56) * 0.55, 500, 'Sine.inOut');
    await new Promise((r) => setTimeout(r, 650));
    this.shots++;
    const cap = s > 70 ? (boat ? '왓아룬 앞을 지나가는 유람선, 강물 위로 번지는 황금빛' : DB.photospots.find((p) => p.id === 'watarun_night')?.caption) : '촘아룬에서 바라본 왓아룬';
    await takePhoto(this, 'watarun_night', { day: 4, map: 'chom_arun', caption: cap });
    cam.pan(VW / 2, VH / 2, 500, 'Sine.inOut');
    cam.zoomTo(2, 500, 'Sine.inOut');
    await new Promise((r) => setTimeout(r, 550));
    const { other } = playerKeys();
    await UI.say([{ who: other, text: s > 85 ? (boat ? '배까지 딱 지나가는 순간이야! 이건 엽서다.' : '완벽해. 왓아룬이 정가운데야.') : s > 60 ? '예쁘게 나왔다! 조금 더 가운데로 잡아도 좋겠어.' : '음… 왓아룬이 잘 안 보여. 다시 찍어볼까?' }]);
    if (s > 60 && !this.d.free) {
      const i = await UI.ask('이 사진으로 할까?', [{ label: '응, 이걸로 남길래' }, { label: '한 장 더 찍을래' }]);
      if (i === 0) return this.leave();
    }
    this.busy = false;
    this.frame.setVisible(true);
  }

  async leave() {
    this.busy = true;
    if (!this.d.free) await UI.say(DB.dialogues.events['wa_outro'] || []);
    finishMini(this, this.d);
  }
}
