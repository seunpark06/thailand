// 맵 환경 효과: 구름 그림자, 꽃잎, 반딧불, 눈, 증기, 새, 물 반짝임, 안개
import Phaser from 'phaser';
import type { MapDef } from './types';
import type { Lighting } from './lighting';
import { ensureLightTex } from '../art/pixel';
import { TILE } from '../art/ground';
import { ensureProp } from '../art/props';

export function onUpdate(scene: Phaser.Scene, fn: (dt: number, t: number) => void) {
  const h = (t: number, dt: number) => fn(dt, t);
  scene.events.on('update', h);
  scene.events.once('shutdown', () => scene.events.off('update', h));
}

export function addFx(scene: Phaser.Scene, d: MapDef, lighting: Lighting) {
  ensureLightTex(scene);
  const W = d.w * TILE, H = d.h * TILE;
  for (const fx of d.fx || []) {
    switch (fx) {
      case 'clouds': {
        for (let i = 0; i < Math.ceil((W * H) / 90000) + 2; i++) {
          const s = scene.add.image(Math.random() * W, Math.random() * H, 'cloudshadow').setDepth(8000).setAlpha(0.35).setScale(1.5 + Math.random() * 1.5);
          const speed = 6 + Math.random() * 5;
          onUpdate(scene, (dt: number) => {
            s.x += (speed * dt) / 1000;
            s.y += (speed * 0.3 * dt) / 1000;
            if (s.x > W + 100) { s.x = -100; s.y = Math.random() * H; }
            if (s.y > H + 60) s.y = -60;
          });
        }
        break;
      }
      case 'petals':
      case 'leaves':
      case 'snow': {
        const tint = fx === 'petals' ? [0xffffff, 0xffd6e6, 0xfff2b0] : fx === 'leaves' ? [0x8ed06a, 0x5aa857, 0xd8c060] : [0xffffff, 0xe8f0ff];
        scene.add.particles(0, 0, fx === 'snow' ? 'px2' : 'px2', {
          x: { min: -40, max: W },
          y: -10,
          lifespan: 9000,
          speedY: fx === 'snow' ? { min: 12, max: 26 } : { min: 10, max: 20 },
          speedX: fx === 'snow' ? { min: -6, max: 6 } : { min: 6, max: 18 },
          frequency: fx === 'snow' ? 60 : 380,
          quantity: 1,
          tint,
          alpha: { start: 1, end: 0.6 },
          rotate: { min: 0, max: 360 },
          scale: fx === 'snow' ? { min: 0.5, max: 1 } : 1,
        }).setDepth(8800);
        break;
      }
      case 'fireflies': {
        for (let i = 0; i < Math.ceil((W * H) / 12000); i++) {
          const f = scene.add.image(Math.random() * W, Math.random() * H, 'px2').setTint(0xe8ff9a).setBlendMode(Phaser.BlendModes.ADD).setDepth(9100);
          const g = scene.add.image(f.x, f.y, 'light').setScale(0.12).setTint(0xc8ff6a).setAlpha(0.5).setBlendMode(Phaser.BlendModes.ADD).setDepth(9100);
          let a = Math.random() * 10;
          onUpdate(scene, (dt: number) => {
            a += dt * 0.0012;
            f.x += Math.cos(a * 1.3) * 0.25;
            f.y += Math.sin(a) * 0.18;
            g.setPosition(f.x, f.y);
            const al = 0.4 + Math.sin(a * 3) * 0.4;
            f.setAlpha(al);
            g.setAlpha(al * 0.6);
          });
        }
        break;
      }
      case 'stars_rain': {
        // 루프탑: 위로 떠오르는 작은 빛 입자
        scene.add.particles(0, 0, 'px2', {
          x: { min: 0, max: W }, y: H, lifespan: 7000, speedY: { min: -18, max: -8 }, frequency: 200,
          tint: [0xc8b8ff, 0x9ae0ff, 0xffb8f0], blendMode: 'ADD', alpha: { start: 0.9, end: 0 },
        }).setDepth(9100);
        break;
      }
      case 'birds': {
        const spawn = () => {
          const y = Math.random() * H * 0.6;
          const flock = scene.add.container(-30, y).setDepth(8900);
          for (let i = 0; i < 3 + Math.floor(Math.random() * 3); i++) {
            const b = scene.add.graphics();
            b.lineStyle(1, 0x2b1e2e, 1);
            b.beginPath(); b.moveTo(-3, 0); b.lineTo(0, 2); b.lineTo(3, 0); b.strokePath();
            b.setPosition(i * 9 + Math.random() * 4, (i % 2) * 5 + Math.random() * 4);
            flock.add(b);
            scene.tweens.add({ targets: b, scaleY: { from: 1, to: -0.4 }, duration: 220, yoyo: true, repeat: -1, delay: Math.random() * 200 });
          }
          scene.tweens.add({ targets: flock, x: W + 60, y: y - 30, duration: 16000, onComplete: () => flock.destroy() });
        };
        scene.time.addEvent({ delay: 9000, loop: true, callback: spawn });
        scene.time.delayedCall(1500, spawn);
        break;
      }
      case 'sparkle': {
        scene.time.addEvent({
          delay: 140,
          loop: true,
          callback: () => {
            const x = Math.random() * W, y = Math.random() * H;
            const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
            const g = (scene as unknown as { grid: string[] }).grid;
            const t = g?.[ty]?.[tx];
            if (t !== 'W' && t !== 'P' && t !== 'V' && t !== 'N') return;
            const s = scene.add.image(x, y, 'px2').setDepth(-1800).setTint(0xffffff).setAlpha(0);
            scene.tweens.add({ targets: s, alpha: { from: 0, to: 0.9 }, duration: 300, yoyo: true, onComplete: () => s.destroy() });
          },
        });
        break;
      }
      case 'riverboats': {
        const g = (scene as unknown as { grid: string[] }).grid;
        const rows: number[] = [];
        g.forEach((r, i) => { if (r[0] === 'V') rows.push(i); });
        if (!rows.length) break;
        const spawn = () => {
          const dir = Math.random() < 0.5 ? 1 : -1;
          const y = (rows[0] + 1 + Math.random() * (rows.length - 1.5)) * TILE;
          const boat = scene.add.image(dir > 0 ? -60 : W + 60, y, ensureProp(scene, 'ferry')).setOrigin(0.5, 1).setDepth(-1500).setFlipX(dir < 0);
          const L = lighting.add({ x: boat.x, y: boat.y - 8, r: 44, color: 0xffd28a, follow: boat, oy: -8, flicker: true });
          const glow = scene.add.image(boat.x, boat.y + 4, 'light').setScale(0.6, 0.15).setTint(0xffc070).setAlpha(0.5).setBlendMode(Phaser.BlendModes.ADD).setDepth(-1499);
          scene.tweens.add({ targets: boat, y: y + 1, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
          scene.tweens.add({
            targets: boat, x: dir > 0 ? W + 60 : -60, duration: 26000 + Math.random() * 8000,
            onUpdate: () => glow.setPosition(boat.x, boat.y + 3),
            onComplete: () => { boat.destroy(); glow.destroy(); L.intensity = 0; },
          });
        };
        spawn();
        scene.time.addEvent({ delay: 11000, loop: true, callback: spawn });
        break;
      }
      case 'mist': {
        for (let i = 0; i < 6; i++) {
          const m = scene.add.image(Math.random() * W, Math.random() * H, 'light').setScale(2 + Math.random() * 1.5, 0.8).setAlpha(0.12).setDepth(8700).setTint(0xeaf6ff);
          scene.tweens.add({ targets: m, x: m.x + 60, alpha: { from: 0.05, to: 0.16 }, duration: 7000 + Math.random() * 4000, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
        }
        break;
      }
      case 'drizzle': {
        scene.add.particles(0, 0, 'px1', {
          x: { min: 0, max: W + 40 }, y: -10, lifespan: 1600, speedY: { min: 150, max: 190 }, speedX: -20, frequency: 25,
          tint: 0xcfe8ff, alpha: { start: 0.55, end: 0.2 }, scaleY: 4,
        }).setDepth(8800);
        break;
      }
    }
  }
  // 증기 (포장마차 위치에)
  if (d.fx?.includes('steam')) {
    for (const p of d.props.filter((pp) => pp.n === 'stall' && (pp.v || '').startsWith('food'))) {
      scene.add.particles(p.x * TILE + 14, p.y * TILE - 26, 'px2', {
        lifespan: 1800, speedY: { min: -14, max: -8 }, speedX: { min: -3, max: 5 }, frequency: 240,
        tint: 0xffffff, alpha: { start: 0.5, end: 0 }, scale: { start: 1, end: 2.5 },
      }).setDepth(p.y * TILE + 1);
    }
  }
  void lighting;
}
