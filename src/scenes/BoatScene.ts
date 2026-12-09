// 버블 인 더 포레스트: 숲속 수로에서 작은 보트를 조종해 연꽃·꽃잎을 모으고 장애물을 피하기
import Phaser from 'phaser';
import { setupView, VW, VH, canvasTex, playerKeys } from './common';
import { makeCanvas, P, rng } from '../art/pixel';
import { ensureProp } from '../art/props';
import { Sound } from '../core/audio';
import { Input } from '../core/input';
import { takePhoto } from '../core/photo';
import { UI } from '../ui/ui';
import { finishMini, hintBar, exitButton, MiniData } from './mini';

const LEFT = 92;
const RIGHT = 228;
const LEN = 2600; // 수로 길이(px)

export class BoatScene extends Phaser.Scene {
  d!: MiniData;
  boat!: Phaser.GameObjects.Container;
  vx = 0;
  dist = 0;
  speed = 0.9;
  items: { o: Phaser.GameObjects.Image; kind: 'flower' | 'rock' | 'log' | 'bubble'; y: number; hit: boolean }[] = [];
  bank!: Phaser.GameObjects.TileSprite;
  water!: Phaser.GameObjects.TileSprite;
  score = 0;
  bumps = 0;
  done = false;
  hud!: Phaser.GameObjects.Text;
  private hint?: HTMLElement;
  private offs: (() => void)[] = [];
  constructor() {
    super('Boat');
  }

  create(data: MiniData) {
    this.d = data;
    this.vx = 0;
    this.dist = 0;
    this.score = 0;
    this.bumps = 0;
    this.done = false;
    this.items = [];
    this.offs = [];
    setupView(this, '#24543e');
    UI.showHud(false);
    Input.setTouchVisible(true);
    Sound.bgm('cafe');
    Sound.ambience('river');
    // 물
    this.water = this.add.tileSprite(LEFT - 8, 0, RIGHT - LEFT + 16, VH, canvasTex(this, 'bt_water', () => {
      const { c, x } = makeCanvas(160, 64);
      const p = new P(x);
      p.r(0, 0, 160, 64, '#3d9a8e');
      const R = rng(4);
      for (let i = 0; i < 40; i++) p.r(R() * 160, R() * 64, 4 + R() * 6, 1, R() < 0.5 ? '#5ab8a8' : '#2f7a72');
      for (let i = 0; i < 12; i++) p.px(R() * 160, R() * 64, '#a8e8d8');
      return c;
    })).setOrigin(0);
    // 양쪽 숲 둑
    const bankTex = canvasTex(this, 'bt_bank', () => {
      const { c, x } = makeCanvas(VW, 96);
      const p = new P(x);
      const R = rng(9);
      p.r(0, 0, VW, 96, '#3f8a4a');
      for (let i = 0; i < 300; i++) p.px(R() * VW, R() * 96, R() < 0.5 ? '#4fa05a' : '#2f6a3a');
      x.globalCompositeOperation = 'destination-out';
      x.fillRect(LEFT - 6, 0, RIGHT - LEFT + 12, 96);
      x.globalCompositeOperation = 'source-over';
      for (let y = 0; y < 96; y += 2) { p.r(LEFT - 8 + Math.round(Math.sin(y / 9) * 2), y, 3, 2, '#c9a06a'); p.r(RIGHT + 5 + Math.round(Math.cos(y / 9) * 2), y, 3, 2, '#c9a06a'); }
      return c;
    });
    this.bank = this.add.tileSprite(0, 0, VW, VH, bankTex).setOrigin(0).setDepth(2);
    // 나무/덤불 (스크롤)
    const R = rng(12);
    for (let i = 0; i < 26; i++) {
      const left = i % 2 === 0;
      const x = left ? 10 + R() * (LEFT - 40) : RIGHT + 24 + R() * (VW - RIGHT - 40);
      const n = R() < 0.5 ? 'tree' : R() < 0.5 ? 'monstera' : 'plumeria';
      const o = this.add.image(x, -R() * LEN, ensureProp(this, n)).setOrigin(0.5, 1).setDepth(30);
      this.items.push({ o, kind: 'log', y: o.y, hit: true }); // 장식은 hit=true 로 충돌 제외
    }
    // 연꽃/꽃잎/바위/통나무
    for (let y = 200; y < LEN - 150; y += 46 + R() * 40) {
      const r = R();
      const kind: 'flower' | 'rock' | 'log' | 'bubble' = r < 0.45 ? 'flower' : r < 0.7 ? 'rock' : r < 0.85 ? 'log' : 'bubble';
      const x = LEFT + 14 + R() * (RIGHT - LEFT - 28);
      const tex = kind === 'flower' ? ensureProp(this, 'lily') : kind === 'rock' ? ensureProp(this, 'rock') : kind === 'bubble' ? canvasTex(this, 'bt_bub', () => {
        const { c, x: cx } = makeCanvas(12, 12);
        const p = new P(cx);
        p.circle(6, 6, 5, 'rgba(220,250,255,0.5)');
        p.px(4, 3, '#ffffff'); p.px(3, 4, '#ffffff');
        return c;
      }) : canvasTex(this, 'bt_log', () => {
        const { c, x: cx } = makeCanvas(34, 8);
        const p = new P(cx);
        p.r(0, 1, 34, 6, '#7a4a2a'); p.r(0, 1, 34, 1, '#9a6a3a'); p.circle(32, 4, 3, '#c8955a');
        return c;
      });
      const o = this.add.image(x, -y, tex).setDepth(10);
      if (kind === 'bubble') this.tweens.add({ targets: o, scale: { from: 0.9, to: 1.15 }, duration: 700, yoyo: true, repeat: -1 });
      this.items.push({ o, kind, y: -y, hit: false });
    }
    // 도착 선착장 (Bubble in the Forest)
    const dock = this.add.container(160, -LEN).setDepth(12);
    dock.add(this.add.image(0, 0, ensureProp(this, 'bubble')).setOrigin(0.5, 1));
    dock.add(this.add.rectangle(0, 6, 90, 10, 0x8c5636));
    this.items.push({ o: dock as unknown as Phaser.GameObjects.Image, kind: 'log', y: -LEN, hit: true });
    // 보트
    const { me, other } = playerKeys();
    this.boat = this.add.container(160, 140).setDepth(20);
    const hull = this.add.image(0, 0, canvasTex(this, 'bt_boat', () => {
      const { c, x } = makeCanvas(22, 38);
      const p = new P(x);
      p.ellipse(11, 19, 10, 18, '#8c5636');
      p.ellipse(11, 19, 8, 16, '#c4895a');
      p.r(4, 18, 14, 2, '#8c5636');
      return c;
    }));
    const p1 = this.add.sprite(0, -2, me, 24).setOrigin(0.5, 1).setScale(0.8);
    const p2 = this.add.sprite(0, 14, other, 24).setOrigin(0.5, 1).setScale(0.8);
    const oar = this.add.rectangle(10, 4, 14, 2, 0xdba06b).setOrigin(0, 0.5);
    this.tweens.add({ targets: oar, angle: { from: -30, to: 30 }, duration: 600, yoyo: true, repeat: -1 });
    this.boat.add([hull, p2, p1, oar]);
    // 물결 자국
    this.add.particles(0, 0, 'px2', { follow: this.boat, followOffset: { x: 0, y: 18 }, lifespan: 900, speedY: { min: 30, max: 50 }, speedX: { min: -12, max: 12 }, frequency: 70, alpha: { start: 0.6, end: 0 }, tint: 0xd8fff4 }).setDepth(15);
    // 햇살 & 나뭇잎
    this.add.particles(0, 0, 'px2', { x: { min: 0, max: VW }, y: -4, lifespan: 6000, speedY: { min: 14, max: 26 }, speedX: { min: -10, max: 10 }, frequency: 260, tint: [0x7ac35a, 0xffd36a, 0xff9ab8] }).setDepth(40);
    for (let i = 0; i < 4; i++) this.add.image(40 + i * 80, 40 + (i % 2) * 70, 'light').setScale(1.2).setTint(0xfff0c0).setAlpha(0.18).setBlendMode(Phaser.BlendModes.ADD).setDepth(41);
    this.hud = this.add.text(6, 6, '', { fontFamily: 'Galmuri9', fontSize: '8px', color: '#ffffff', stroke: '#2b1e2e', strokeThickness: 2, resolution: 4 }).setDepth(50);
    this.hint = hintBar(`← → 보트 조종 · 연꽃과 비눗방울을 모으고 바위·통나무는 피하기 · 12시 예약에 늦지 않게!`);
    if (data.free) exitButton('자유 여행 끝내기', () => { this.done = true; finishMini(this, this.d); });
    this.events.once('shutdown', () => { this.hint?.remove(); this.offs.forEach((o) => o()); UI.root.querySelectorAll('.exitbtn').forEach((e) => e.remove()); });
    this.cameras.main.fadeIn(600);
  }

  update(_t: number, dt: number) {
    if (this.done) return;
    const k = dt / 16.67;
    const d = Input.dir();
    this.vx = Phaser.Math.Linear(this.vx, d.x * 1.8, 0.12);
    this.boat.x = Phaser.Math.Clamp(this.boat.x + this.vx * k, LEFT + 10, RIGHT - 10);
    this.boat.angle = this.vx * 6;
    const sp = (this.speed + (d.y < 0 ? 0.6 : d.y > 0 ? -0.4 : 0)) * k;
    this.dist += sp;
    this.water.tilePositionY -= sp;
    this.bank.tilePositionY -= sp;
    for (const it of this.items) {
      it.o.y = it.y + this.dist;
      if (it.hit) continue;
      if (Math.abs(it.o.y - this.boat.y) < 14 && Math.abs(it.o.x - this.boat.x) < (it.kind === 'log' ? 22 : 12)) {
        it.hit = true;
        if (it.kind === 'flower' || it.kind === 'bubble') {
          this.score++;
          Sound.sfx('pick');
          this.tweens.add({ targets: it.o, y: it.o.y - 10, alpha: 0, scale: 1.6, duration: 300, onComplete: () => it.o.setVisible(false) });
          it.y -= 9999;
        } else {
          this.bumps++;
          Sound.sfx('hit');
          this.cameras.main.shake(160, 0.006);
          this.speed = 0.4;
          this.tweens.addCounter({ from: 0.4, to: 0.9, duration: 1200, onUpdate: (tw) => (this.speed = tw.getValue() ?? 0.9) });
        }
      }
    }
    const left = Math.max(0, LEN - this.dist - 140);
    const min = 40 + Math.floor((this.dist / LEN) * 20);
    this.hud.setText(`11:${String(Math.min(59, min)).padStart(2, '0')}  꽃 ${this.score}  ·  남은 거리 ${Math.ceil(left / 10)}m`);
    if (left <= 0) this.arrive();
  }

  async arrive() {
    this.done = true;
    this.hint?.remove();
    Sound.sfx('success');
    const { me, other } = playerKeys();
    await UI.say([
      { who: 'narration', text: '11:59 · Bubble in the Forest 도착. 12시 예약 시간에 딱 맞췄다!' },
      { who: other, text: this.bumps === 0 ? '한 번도 안 부딪혔어! 선장님 최고.' : `꽃 ${this.score}송이나 모았네. 예쁘다!` },
      { who: me, text: '여기 진짜 숲속 비밀 카페 같아. 한 장 찍자!' },
    ]);
    await takePhoto(this, 'bubble_photo', { day: 4, map: 'bubble' });
    finishMini(this, this.d, { score: this.score });
  }
}
