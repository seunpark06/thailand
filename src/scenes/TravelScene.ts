// 이동 장면: 비행기 창밖 / 밤의 태국 도로 / 고속도로 / 공항 가는 길 회상
import Phaser from 'phaser';
import { setupView, VW, VH, canvasTex, skyFor, playerKeys } from './common';
import { skyline, hills, palmRow, cloudSprite, SKIES, stars } from '../art/backdrops';
import { makeCanvas, P, rng } from '../art/pixel';
import { ensureProp } from '../art/props';
import { drawText } from '../art/font3';
import { DB, Step } from '../core/data';
import { Save } from '../core/save';
import { Sound } from '../core/audio';
import { Flow } from '../core/flow';
import { Input } from '../core/input';
import { UI } from '../ui/ui';
import { onUpdate } from '../world/fx';

type Layer = { ts: Phaser.GameObjects.TileSprite; speed: number };

export class TravelScene extends Phaser.Scene {
  layers: Layer[] = [];
  speed = 1;
  private offs: (() => void)[] = [];
  private done = false;
  private runId = 0;
  constructor() {
    super('Travel');
  }

  create(data: { step: Step }) {
    this.layers = [];
    this.done = false;
    this.runId++;
    this.offs = [];
    setupView(this, '#0a0c1e');
    UI.showHud(false);
    const st = data.step;
    const kind = st.kind || 'taxi_night';
    if (kind.startsWith('plane')) this.plane(kind);
    else this.road(kind);
    this.events.once('shutdown', () => this.offs.forEach((o) => o()));
    this.runCaptions(st.captions || [], kind);
  }

  update(_t: number, dt: number) {
    for (const L of this.layers) L.ts.tilePositionX += L.speed * this.speed * (dt / 16.67);
  }

  layer(key: string, make: () => HTMLCanvasElement, y: number, speed: number, depth = 0) {
    const k = canvasTex(this, key, make);
    const src = this.textures.get(k).getSourceImage() as HTMLCanvasElement;
    const ts = this.add.tileSprite(0, y, VW, src.height, k).setOrigin(0, 0).setDepth(depth);
    this.layers.push({ ts, speed });
    return ts;
  }

  // ───────── 비행기 창밖 ─────────
  plane(kind: string) {
    Sound.bgm('flight');
    Sound.ambience('cabin');
    const sunrise = kind === 'plane_sunrise';
    const takeoff = kind === 'plane_takeoff';
    const sky1 = this.add.image(0, 0, canvasTex(this, sunrise ? 'pl_dawn0' : 'pl_sunset', () => skyFor(sunrise ? 'night' : 'sunset', VW, VH, sunrise ? 90 : 0))).setOrigin(0);
    const sky2 = this.add.image(0, 0, canvasTex(this, sunrise ? 'pl_dawn' : 'pl_night', () => skyFor(sunrise ? 'dawn' : 'night', VW, VH, sunrise ? 10 : 110))).setOrigin(0).setAlpha(0);
    this.tweens.add({ targets: sky2, alpha: 1, duration: takeoff ? 1000 : 9000, delay: takeoff ? 0 : 2500 });
    if (sunrise) {
      const sun = this.add.circle(230, 140, 14, 0xffe0a0).setAlpha(0);
      const glow = this.add.image(230, 140, 'light').setScale(2.2).setTint(0xffa060).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
      this.tweens.add({ targets: [sun, glow], alpha: 1, y: 112, duration: 11000, delay: 2000 });
    }
    // 구름 바다
    this.layer('pl_cloudsfar', () => {
      const { c, x } = makeCanvas(640, 60);
      const p = new P(x);
      const R = rng(4);
      for (let i = 0; i < 18; i++) {
        const cl = cloudSprite(80, 30, 10 + i, sunrise ? '#ffd8c0' : '#f0c8d8', sunrise ? '#c88aa0' : '#8a6a9a');
        x.drawImage(cl, i * 36 - 20, 10 + R() * 26);
      }
      void p;
      return c;
    }, 108, 0.4);
    this.layer('pl_cloudsnear', () => {
      const { c, x } = makeCanvas(640, 70);
      const R = rng(8);
      for (let i = 0; i < 10; i++) x.drawImage(cloudSprite(120, 44, 40 + i, sunrise ? '#fff0e0' : '#e8d0e8', sunrise ? '#d8a8b8' : '#7a6a9a'), i * 70 - 30, 18 + R() * 20);
      return c;
    }, 126, 1.1);
    if (!sunrise) {
      // 밤이 되면 아래로 도시 불빛
      const city = this.layer('pl_lights', () => {
        const { c, x } = makeCanvas(640, 30);
        const p = new P(x);
        const R = rng(3);
        for (let i = 0; i < 220; i++) p.px(R() * 640, R() * 30, ['#ffd88a', '#fff0c0', '#ff9a6a'][(R() * 3) | 0]);
        return c;
      }, 150, 0.7);
      city.setAlpha(0);
      this.tweens.add({ targets: city, alpha: 1, duration: 5000, delay: 9000 });
    }
    // 날개
    const wing = this.add.image(0, 0, canvasTex(this, 'pl_wing', () => {
      const { c, x } = makeCanvas(VW, VH);
      const p = new P(x);
      for (let y = 0; y < 30; y++) p.r(70 + y * 3, 120 + y, 220 - y * 2, 1, y < 2 ? '#e8ecf2' : y % 6 === 0 ? '#9aa2b0' : '#c8ced8');
      p.r(230, 112, 8, 12, '#c8ced8');
      return c;
    })).setOrigin(0);
    const blink = this.add.circle(238, 112, 2, 0xff4a5a);
    this.tweens.add({ targets: blink, alpha: { from: 1, to: 0.1 }, duration: 160, yoyo: true, repeat: -1, repeatDelay: 1100 });
    this.tweens.add({ targets: wing, y: 2, duration: 2600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    // 창틀 (타원 구멍)
    this.add.image(0, 0, canvasTex(this, 'pl_frame', () => {
      const { c, x } = makeCanvas(VW, VH);
      x.fillStyle = '#e8e2d8';
      x.fillRect(0, 0, VW, VH);
      x.globalCompositeOperation = 'destination-out';
      x.beginPath();
      x.ellipse(VW / 2, VH / 2 - 6, 118, 70, 0, 0, Math.PI * 2);
      x.fill();
      x.globalCompositeOperation = 'source-over';
      x.strokeStyle = '#b8b0a4';
      x.lineWidth = 6;
      x.beginPath();
      x.ellipse(VW / 2, VH / 2 - 6, 121, 73, 0, 0, Math.PI * 2);
      x.stroke();
      x.strokeStyle = '#d4ccc0';
      x.lineWidth = 3;
      x.beginPath();
      x.ellipse(VW / 2, VH / 2 - 6, 127, 79, 0, 0, Math.PI * 2);
      x.stroke();
      const p = new P(x);
      p.r(0, VH - 20, VW, 20, '#5a6a8a');
      p.r(0, VH - 20, VW, 2, '#7a8aaa');
      return c;
    })).setOrigin(0).setDepth(10);
    // 창가에 기댄 두 사람 (뒷모습)
    const { me, other } = playerKeys();
    this.add.sprite(118, VH - 6, me, 36).setOrigin(0.5, 1).setDepth(11).setScale(1.3);
    this.add.sprite(200, VH - 6, other, 36).setOrigin(0.5, 1).setDepth(11).setScale(1.3);
  }

  // ───────── 도로 (택시/밴/그랩) ─────────
  road(kind: string) {
    const night = kind.includes('night') || kind === 'airport_flashback';
    const dusk = kind.includes('dusk');
    const day = !night && !dusk;
    Sound.bgm(kind === 'airport_flashback' ? 'farewell' : night ? 'city' : 'pattaya');
    Sound.ambience('city');
    const skyKey = night ? 'night' : dusk ? 'sunset' : 'noon';
    this.add.image(0, 0, canvasTex(this, 'rd_sky_' + skyKey, () => skyFor(skyKey, VW, VH, night ? 100 : 0))).setOrigin(0);
    if (night) {
      const moon = this.add.circle(260, 28, 6, 0xfff6d8);
      this.add.image(260, 28, 'light').setScale(0.4).setTint(0xfff0c0).setAlpha(0.4).setBlendMode(Phaser.BlendModes.ADD);
      void moon;
    }
    if (day || dusk) {
      for (let i = 0; i < 6; i++) {
        const c = this.add.image(Math.random() * VW, 14 + Math.random() * 40, canvasTex(this, 'rd_cl' + i + skyKey, () => cloudSprite(60, 22, i + 3, dusk ? '#ffc8a0' : '#ffffff', dusk ? '#e08a7a' : '#d6e4f0')));
        this.tweens.add({ targets: c, x: c.x - 80, duration: 40000, repeat: -1 });
      }
    }
    const isCity = kind.includes('city') || kind === 'airport_flashback' || kind === 'grab_night';
    if (isCity || kind === 'van_day') this.layer('rd_city_' + skyKey, () => skyline(640, 80, 17, { night, tall: true }), 52, 0.3);
    else this.layer('rd_hills_' + skyKey, () => hills(640, 50, night ? '#1a1a3a' : dusk ? '#6a3a5a' : '#6aa08a', 5, 0.7), 82, 0.3);
    this.layer('rd_palms_' + skyKey, () => palmRow(640, 70, night ? '#0e0c1e' : dusk ? '#3a2240' : '#2f6a4a', 12, 46), 70, 1.2);
    // 도로
    this.layer('rd_road', () => {
      const { c, x } = makeCanvas(640, 46);
      const p = new P(x);
      p.r(0, 0, 640, 4, night ? '#3a3a4a' : '#9aa0aa');
      p.r(0, 4, 640, 42, night ? '#2a2834' : '#55535e');
      for (let i = 0; i < 640; i += 32) p.r(i, 24, 16, 2, '#f2e6a0');
      p.r(0, 44, 640, 2, '#d8d0c0');
      return c;
    }, 134, 4);
    // 가로등 / 표지판
    this.layer('rd_poles_' + skyKey, () => {
      const { c, x } = makeCanvas(640, 70);
      const p = new P(x);
      for (let i = 20; i < 640; i += 160) {
        p.r(i, 10, 2, 60, '#3c3a48');
        p.r(i - 8, 8, 12, 3, '#3c3a48');
        p.r(i - 8, 11, 5, 2, night ? '#ffe7a3' : '#d8d8d8');
      }
      // 표지판 (초록 고속도로)
      p.r(100, 18, 54, 20, '#2f8a5e'); p.r(101, 19, 52, 18, '#3aa06e'); p.r(125, 38, 3, 32, '#5a5a68');
      drawText(p, kind === 'van_day' ? 'BANGKOK' : kind === 'taxi_night' ? 'PATTAYA' : 'BKK', 104, 22, '#ffffff');
      drawText(p, kind === 'van_day' ? '120 KM' : kind === 'taxi_night' ? '147 KM' : '30 KM', 104, 30, '#ffffff');
      if (night) for (let i = 0; i < 4; i++) p.r(400 + i * 40, 30, 20, 10, ['#ff5fa2', '#4ff0ff', '#ffe066', '#9a7aff'][i]);
      return c;
    }, 72, 3);
    if (night) {
      // 가로등 빛 (스크롤에 맞춰 이동)
      for (let i = 0; i < 3; i++) {
        const g = this.add.image(20 + i * 160, 92, 'light').setScale(0.9).setTint(0xffd08a).setAlpha(0.45).setBlendMode(Phaser.BlendModes.ADD).setDepth(5);
        onUpdate(this, (dt: number) => {
          g.x -= 3 * this.speed * (dt / 16.67);
          if (g.x < -40) g.x += 480;
        });
      }
    }
    // 차량 + 창문의 두 사람
    const vkey = kind === 'van_day' ? 'van' : kind.includes('taxi') ? 'car' : 'car';
    const vv = kind.includes('taxi') ? '#ff6fae' : kind === 'van_day' ? '' : '#3aa35a';
    const car = this.add.container(150, 150).setDepth(6);
    const body = this.add.image(0, 0, ensureProp(this, vkey, vv)).setOrigin(0.5, 1).setScale(1.5);
    const { me, other } = playerKeys();
    const winY = vkey === 'van' ? -30 : -30;
    const h1 = this.add.sprite(vkey === 'van' ? -8 : -6, winY, me, 16).setOrigin(0.5, 0).setScale(1.1);
    const h2 = this.add.sprite(vkey === 'van' ? 12 : 12, winY, other, 16).setOrigin(0.5, 0).setScale(1.1);
    h1.setCrop(0, 0, 16, 12);
    h2.setCrop(0, 0, 16, 12);
    car.add([h1, h2, body]);
    this.tweens.add({ targets: car, y: 151, duration: 160, yoyo: true, repeat: -1 });
    if (night) {
      const beam = this.add.image(200, 140, 'light').setScale(1.1, 0.35).setTint(0xfff2c0).setAlpha(0.5).setBlendMode(Phaser.BlendModes.ADD).setDepth(7);
      void beam;
    }
    if (kind === 'airport_flashback') this.flashback();
  }

  /** 공항 가는 길: 지난 사진들이 폴라로이드로 흘러감 */
  flashback() {
    const photos = DB.photospots.filter((s) => Save.d.photos[s.id]);
    let i = 0;
    const spawn = () => {
      if (!photos.length || this.done) return;
      const s = photos[i % photos.length];
      i++;
      const key = 'fb_' + s.id;
      const make = () => {
        const img = new Image();
        img.src = Save.d.photos[s.id].img;
        return img;
      };
      const show = () => {
        const pol = this.add.container(VW + 40, 40 + Math.random() * 30).setDepth(20).setAngle(Math.random() * 10 - 5);
        const bg = this.add.rectangle(0, 0, 76, 56, 0xfbf7ef).setStrokeStyle(1, 0x2b1e2e);
        const im = this.add.image(0, -5, key).setDisplaySize(68, 38);
        pol.add([bg, im]);
        this.tweens.add({ targets: pol, x: -60, duration: 9000, ease: 'Linear', onComplete: () => pol.destroy() });
      };
      if (this.textures.exists(key)) show();
      else {
        const img = make();
        img.onload = () => {
          if (!this.textures.exists(key)) this.textures.addImage(key, img);
          show();
        };
      }
    };
    this.time.addEvent({ delay: 2600, loop: true, callback: spawn });
    spawn();
  }

  async runCaptions(caps: { time?: string; text: string }[], kind: string) {
    const id = this.runId;
    const alive = () => id === this.runId && this.scene.isActive();
    const skip = UI.caption('', Input.touch ? '터치하면 건너뛰기' : 'Space 로 건너뛰기', 'skiphint');
    let skipping = false;
    const off = Input.on('action', () => { skipping = true; });
    this.offs.push(off);
    UI.root.querySelector('.skiphint')?.addEventListener('click', () => (skipping = true));
    const list = caps.length ? caps : [{ text: '' }];
    await new Promise((r) => setTimeout(r, 900));
    for (const c of list) {
      if (skipping || !alive()) break;
      const cap = UI.caption(c.text, c.time || '', 'travel');
      for (let t = 0; t < 34 && !skipping; t++) await new Promise((r) => setTimeout(r, 100));
      cap.hide();
      await new Promise((r) => setTimeout(r, 400));
    }
    skip.hide();
    if (this.done || !alive()) return;
    this.done = true;
    void kind;
    Flow.complete();
  }
}
void SKIES;
void stars;
