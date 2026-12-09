// 시간대 조명: 주변광(곱하기 블렌드) + 가산 광원 + 네온 글로우
import Phaser from 'phaser';
import { ensureLightTex, makeCanvas, P, addTex, OUT, outline } from '../art/pixel';
import type { TimeOfDay } from './types';

export const AMBIENT: Record<TimeOfDay, number | null> = {
  morning: 0xfff3e4,
  noon: null,
  afternoon: 0xffeedb,
  sunset: 0xffc192,
  dusk: 0x9c88c8,
  night: 0x5a58a0,
  deep: 0x44447e,
  indoor: null,
  indoorNight: 0xd8c6d8,
};

export interface Light {
  x: number;
  y: number;
  r: number;
  color: number;
  flicker?: boolean;
  phase: number;
  follow?: Phaser.GameObjects.Components.Transform;
  oy?: number;
  intensity?: number;
}

export class Lighting {
  rt: Phaser.GameObjects.RenderTexture | null = null;
  lights: Light[] = [];
  glows: Phaser.GameObjects.Image[] = [];
  ambient: number | null;

  constructor(private scene: Phaser.Scene, private w: number, private h: number, time: TimeOfDay) {
    ensureLightTex(scene);
    this.ambient = AMBIENT[time];
    if (this.ambient !== null) {
      this.rt = scene.add.renderTexture(0, 0, w, h).setOrigin(0).setDepth(9000);
      this.rt.setBlendMode(Phaser.BlendModes.MULTIPLY);
    }
  }

  get dark() {
    if (this.ambient === null) return false;
    const r = (this.ambient >> 16) & 255, g = (this.ambient >> 8) & 255, b = this.ambient & 255;
    return (r + g + b) / 3 < 200;
  }

  add(l: Omit<Light, 'phase'> & { phase?: number }) {
    const L: Light = { phase: Math.random() * 10, ...l };
    lightTexFor(this.scene, l.r);
    this.lights.push(L);
    if (this.dark) {
      const g = this.scene.add.image(l.x, l.y, 'light').setBlendMode(Phaser.BlendModes.ADD).setDepth(9001).setTint(l.color);
      g.setScale((l.r * 0.9) / 64).setAlpha(0.22 * (l.intensity ?? 1));
      (g as unknown as { __light: Light }).__light = L;
      this.glows.push(g);
    }
    return L;
  }

  setAmbient(c: number | null) {
    this.ambient = c;
    if (c === null && this.rt) this.rt.setVisible(false);
    if (c !== null && this.rt) this.rt.setVisible(true);
  }

  update(t: number) {
    for (const g of this.glows) {
      const L = (g as unknown as { __light: Light }).__light;
      if (L.follow) g.setPosition(L.follow.x, L.follow.y + (L.oy || 0));
      if (L.flicker) g.setAlpha((0.2 + Math.sin(t * 0.008 + L.phase) * 0.03 + Math.random() * 0.02) * (L.intensity ?? 1));
    }
    if (!this.rt || this.ambient === null) return;
    const cam = this.scene.cameras.main;
    const v = cam.worldView;
    this.rt.clear();
    this.rt.fill(this.ambient, 1, v.x - 4, v.y - 4, v.width + 8, v.height + 8);
    this.rt.beginDraw();
    for (const L of this.lights) {
      const x = L.follow ? L.follow.x : L.x;
      const y = L.follow ? L.follow.y + (L.oy || 0) : L.y;
      if (x + L.r < v.x || x - L.r > v.right || y + L.r < v.y || y - L.r > v.bottom) continue;
      let a = L.intensity ?? 1;
      if (L.flicker) a *= 0.88 + Math.sin(t * 0.01 + L.phase) * 0.06 + Math.random() * 0.06;
      this.rt.batchDraw(lightTexFor(this.scene, L.r), x - L.r, y - L.r, a, L.color);
    }
    this.rt.endDraw();
  }
}

/** 크기가 다른 광원을 위해 광원 텍스처를 반지름별로 캐시 */
export function lightTexFor(scene: Phaser.Scene, r: number) {
  const key = 'light_' + Math.round(r);
  if (scene.textures.exists(key)) return key;
  const S = Math.round(r * 2);
  const { c, x } = makeCanvas(S, S);
  const g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.6)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, S, S);
  scene.textures.addCanvas(key, c);
  return key;
}

/** 마커 텍스처 (화살표, 느낌표, 반짝이) */
export function ensureMarkers(scene: Phaser.Scene) {
  if (scene.textures.exists('mk_arrow')) return;
  const mk = (key: string, rows: string[], pal: Record<string, string>) => {
    const { c, x } = makeCanvas(rows[0].length + 2, rows.length + 2);
    new P(x, 1, 1).grid(rows, pal);
    outline(c, OUT);
    addTex(scene, key, c);
  };
  mk('mk_arrow', ['.aaaaa.', '.aaaaa.', '.abbba.', 'aabbbaa', '.abbba.', '..aba..', '...a...'], { a: '#ffd36a', b: '#ffffff' });
  mk('mk_bang', ['.aaa.', 'aabaa', 'aabaa', 'aabaa', 'aaaaa', 'aabaa', '.aaa.'], { a: '#ffffff', b: '#e8453a' });
  mk('mk_dots', ['aaaaaaaaa', 'abbabbabb'.slice(0, 9).replace(/./g, (c, i) => (i % 3 === 1 ? 'b' : 'a')), 'aaaaaaaaa'], { a: '#ffffff', b: '#3a3346' });
  mk('mk_spark', ['...a...', '...a...', '..aba..', 'aabbbaa', '..aba..', '...a...', '...a...'], { a: '#fff6c2', b: '#ffffff' });
  mk('mk_search', ['.aaa..', 'abbba.', 'ab.ba.', 'abbba.', '.aaaa.', '....aa'], { a: '#ffffff', b: '#7fd0ef' });
  // 그림자
  const { c, x } = makeCanvas(14, 5);
  const p = new P(x);
  p.ellipse(7, 2, 6, 2, 'rgba(30,20,40,0.28)');
  addTex(scene, 'shadow', c);
  const big = makeCanvas(96, 48);
  const bx = big.x;
  const gr = bx.createRadialGradient(48, 24, 2, 48, 24, 46);
  gr.addColorStop(0, 'rgba(20,20,50,0.5)');
  gr.addColorStop(1, 'rgba(20,20,50,0)');
  bx.fillStyle = gr;
  bx.save();
  bx.scale(1, 0.5);
  bx.beginPath();
  bx.arc(48, 48, 46, 0, Math.PI * 2);
  bx.restore();
  bx.fillRect(0, 0, 96, 48);
  addTex(scene, 'cloudshadow', big.c);
  // 물결 링
  const rp = makeCanvas(16, 6);
  const rpp = new P(rp.x);
  rpp.ellipse(8, 3, 7, 2, '#e8fbff');
  rpp.ellipse(8, 3, 5, 1, 'rgba(0,0,0,0)');
  rp.x.clearRect(3, 2, 10, 2);
  addTex(scene, 'ripple', rp.c);
}
