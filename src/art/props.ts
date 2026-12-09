// 소품(오브젝트) 픽셀아트 레지스트리. 원점 = 아래쪽 중앙.
import Phaser from 'phaser';
import { makeCanvas, P, rng, shade, outline, addTex, hashStr, OUT } from './pixel';
import { drawText, textWidth } from './font3';

export interface PropDef {
  w: number;
  h: number;
  draw: (p: P, R: () => number, v: string, w: number, h: number) => void;
  /** 충돌 박스 [dx, dy, w, h] — 원점(아래 중앙) 기준. dy 는 보통 음수 */
  body?: [number, number, number, number] | null;
  light?: { x: number; y: number; r: number; color: number; flicker?: boolean };
  outline?: boolean;
  flat?: boolean;
  /** 가변 폭: v 문자열로부터 폭 계산 */
  width?: (v: string) => number;
  anim?: 'sway' | 'flicker' | 'bob' | 'glow' | 'pulse';
}

const C = {
  leaf: '#4fa64a', leafD: '#2f7d3f', leafL: '#86cf5c', leafLL: '#b6e67a',
  trunk: '#9a6a43', trunkD: '#6f4a2f', trunkL: '#c08a5a',
  wood: '#b9784a', woodD: '#7f4e30', woodL: '#dba06b',
  white: '#fbf7ef', whiteS: '#dcd6ca', metal: '#9aa2b0', metalD: '#6b7180', dark: '#3a3346',
  gold: '#f2c14e', goldD: '#c08a2a', red: '#d0473a', redD: '#9a2f2a',
  brick: '#b4563c', brickD: '#874031', brickL: '#cf7754',
};

function leafCluster(p: P, cx: number, cy: number, rx: number, ry: number, R: () => number, base = C.leaf, dark = C.leafD, light = C.leafL) {
  p.ellipse(cx, cy, rx, ry, dark);
  p.ellipse(cx, cy - 1, rx - 1, ry - 1, base);
  for (let i = 0; i < rx * ry * 0.5; i++) {
    const a = R() * Math.PI * 2, d = Math.sqrt(R());
    const x = cx + Math.cos(a) * (rx - 2) * d, y = cy - 1 + Math.sin(a) * (ry - 2) * d;
    p.px(x, y, R() < 0.5 ? light : dark);
  }
  p.ellipse(cx - rx * 0.3, cy - ry * 0.4, rx * 0.35, ry * 0.3, light);
}

export const PROPS: Record<string, PropDef> = {
  palm_trunk: {
    w: 20, h: 52,
    body: [-4, -6, 8, 6],
    draw: (p, R, v, w, h) => {
      const lean = v === 'l' ? -1 : 1;
      for (let y = h - 1; y >= 4; y--) {
        const t = (h - y) / h;
        const cx = 10 + Math.round(Math.sin(t * 1.8) * 5 * lean);
        const wd = t < 0.15 ? 5 : 4;
        p.r(cx - (wd >> 1) - 1, y, wd, 1, C.trunk);
        p.px(cx + (wd >> 1) - 1, y, C.trunkD);
        p.px(cx - (wd >> 1) - 1, y, C.trunkL);
        if (y % 4 === 0) p.r(cx - (wd >> 1) - 1, y, wd, 1, C.trunkD);
      }
      p.r(5, h - 2, 10, 2, C.trunkD);
    },
  },
  palm_top: {
    w: 56, h: 34, body: null,
    draw: (p, R) => {
      const cx = 28, cy = 14;
      const fronds = [[-26, 10], [-22, -2], [-12, -12], [0, -14], [12, -12], [22, -2], [26, 10], [-14, 14], [14, 14]];
      for (const [fx, fy] of fronds) {
        const steps = 18;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const x = cx + fx * t, y = cy + fy * t + Math.sin(t * Math.PI) * -3 + t * t * 6;
          p.px(x, y, C.leafD);
          const lw = Math.round(Math.sin(t * Math.PI) * 3);
          for (let k = 1; k <= lw; k++) {
            p.px(x, y + k, k === lw ? C.leafD : C.leaf);
            p.px(x - (fx > 0 ? 0 : 0), y - k + (k > 1 ? 1 : 0), C.leafL);
          }
        }
      }
      p.circle(cx - 3, cy + 3, 2, '#7a5a2a');
      p.circle(cx + 2, cy + 4, 2, '#8a6a32');
      p.px(cx - 4, cy + 2, '#b08a4a');
      p.circle(cx, cy, 3, C.leafL);
    },
  },
  plumeria: {
    w: 44, h: 48, body: [-4, -5, 8, 5],
    draw: (p, R) => {
      p.r(20, 26, 4, 22, C.trunk); p.r(23, 26, 1, 22, C.trunkD);
      p.line(21, 32, 13, 24, C.trunk); p.line(23, 30, 31, 22, C.trunk);
      leafCluster(p, 14, 18, 12, 10, R);
      leafCluster(p, 30, 17, 12, 10, R);
      leafCluster(p, 22, 12, 13, 10, R);
      for (let i = 0; i < 14; i++) {
        const x = 6 + R() * 32, y = 6 + R() * 20;
        p.px(x, y, '#fffaf0'); p.px(x + 1, y, '#fffaf0'); p.px(x, y + 1, '#fffaf0'); p.px(x + 1, y + 1, '#ffd86b');
      }
    },
  },
  tree: {
    w: 48, h: 56, body: [-5, -6, 10, 6],
    draw: (p, R, v) => {
      const dark = v === 'dark';
      p.r(21, 32, 6, 24, C.trunk); p.r(25, 32, 2, 24, C.trunkD); p.r(19, 52, 10, 4, C.trunkD);
      const b = dark ? '#3f8a48' : C.leaf, d = dark ? '#28603a' : C.leafD, l = dark ? '#62ad58' : C.leafL;
      leafCluster(p, 14, 28, 12, 10, R, b, d, l);
      leafCluster(p, 34, 28, 12, 10, R, b, d, l);
      leafCluster(p, 24, 16, 17, 14, R, b, d, l);
    },
  },
  bush: {
    w: 22, h: 16, body: [-9, -6, 18, 6],
    draw: (p, R, v) => {
      leafCluster(p, 11, 9, 10, 6, R);
      if (v) {
        const fc = v === 'hibiscus' ? '#ff4f5e' : v === 'pink' ? '#ff9ac3' : v === 'yellow' ? '#ffd24a' : '#fff3e8';
        for (let i = 0; i < 6; i++) { const x = 3 + R() * 16, y = 4 + R() * 8; p.px(x, y, fc); p.px(x + 1, y, fc); p.px(x, y + 1, shade(fc, -0.2)); }
      }
    },
  },
  tuft: {
    w: 10, h: 8, body: null, flat: false, outline: false,
    draw: (p) => {
      p.line(2, 7, 1, 2, C.leafD); p.line(4, 7, 4, 0, C.leaf); p.line(6, 7, 7, 2, C.leafD); p.line(5, 7, 6, 3, C.leafL);
    },
  },
  fern: {
    w: 20, h: 14, body: null,
    draw: (p, R) => {
      for (const [dx, dy] of [[-8, -6], [-4, -9], [0, -10], [4, -9], [8, -6]]) {
        for (let i = 0; i <= 8; i++) { const t = i / 8; p.px(10 + dx * t, 13 + dy * t + t * t * 2, i % 2 ? C.leafD : '#3f9a4a'); p.px(10 + dx * t + 1, 13 + dy * t + t * t * 2, C.leafL); }
      }
    },
  },
  flowerpot: {
    w: 14, h: 20, body: [-5, -5, 10, 5],
    draw: (p, R, v) => {
      p.r(3, 13, 8, 7, '#c56a42'); p.r(2, 12, 10, 2, '#d9804f'); p.r(9, 14, 2, 6, '#9c4f31');
      leafCluster(p, 7, 8, 6, 5, R);
      const fc = v || '#ff6f8e';
      for (let i = 0; i < 4; i++) { const x = 3 + R() * 8, y = 4 + R() * 6; p.px(x, y, fc); p.px(x + 1, y, fc); }
    },
  },
  monstera: {
    w: 20, h: 30, body: [-5, -5, 10, 5],
    draw: (p, R) => {
      p.r(5, 22, 10, 8, '#efe9dc'); p.r(5, 22, 10, 1, '#ffffff'); p.r(13, 23, 2, 7, '#cfc6b4');
      for (const [x, y, r] of [[6, 12, 5], [14, 10, 5], [10, 6, 5], [4, 18, 4], [16, 17, 4]]) {
        p.circle(x, y, r, C.leafD); p.circle(x, y - 1, r - 1, '#3f9c52');
        p.px(x, y, C.leafD); p.px(x - 2, y - 1, '#6fc26a');
      }
    },
  },
  lamp: {
    w: 10, h: 38, body: [-2, -3, 4, 3],
    light: { x: 0, y: -33, r: 56, color: 0xffc977, flicker: true },
    draw: (p) => {
      p.r(4, 8, 2, 30, '#3c3a48'); p.r(3, 34, 4, 4, '#3c3a48');
      p.r(2, 2, 6, 7, '#3c3a48'); p.r(3, 3, 4, 5, '#ffe7a3'); p.px(3, 3, '#ffffff'); p.r(1, 1, 8, 1, '#3c3a48'); p.px(4, 0, '#3c3a48');
    },
  },
  torch: {
    w: 8, h: 26, body: [-2, -3, 4, 3],
    light: { x: 0, y: -24, r: 48, color: 0xff9a4a, flicker: true },
    draw: (p) => {
      p.r(3, 8, 2, 18, '#6f4a2f');
      p.r(2, 5, 4, 3, '#3a2a22');
      p.r(2, 1, 4, 4, '#ff9a3a'); p.r(3, 0, 2, 3, '#ffe37a');
    },
  },
  lounger: {
    w: 14, h: 26, body: [-6, -24, 12, 22],
    draw: (p) => {
      p.r(1, 2, 12, 22, '#ffffff'); p.r(2, 3, 10, 20, '#7cc8e8');
      for (let y = 4; y < 22; y += 3) p.r(2, y, 10, 1, '#5aaed6');
      p.r(2, 3, 10, 5, '#f2f6fa'); p.r(1, 24, 2, 2, C.metalD); p.r(11, 24, 2, 2, C.metalD);
    },
  },
  parasol: {
    w: 30, h: 34, body: [-1, -3, 2, 3],
    draw: (p, R, v) => {
      const a = v || '#ff7a59', b = '#fff4e6';
      p.r(14, 14, 2, 20, '#e8dcc6');
      for (let y = 0; y < 14; y++) {
        const half = Math.round(3 + y * 0.9 + Math.min(y, 6) * 0.4);
        for (let x = -half; x <= half; x++) {
          const seg = Math.floor(((x + half) / (half * 2 + 1)) * 6);
          p.px(15 + x, y + 1, seg % 2 ? a : b);
        }
      }
      p.r(0, 13, 30, 1, shade(a, -0.3));
      p.px(15, 0, '#e8dcc6');
    },
  },
  towels: {
    w: 16, h: 14, body: [-7, -8, 14, 8],
    draw: (p) => {
      p.r(1, 3, 14, 10, C.wood); p.r(1, 12, 14, 2, C.woodD);
      for (let i = 0; i < 3; i++) { const c = ['#ffffff', '#7cc8e8', '#ffb3c7'][i]; p.r(3, 1 + i * 3, 10, 3, c); p.r(3, 3 + i * 3, 10, 1, shade(c, -0.15)); }
    },
  },
  cafe_set: {
    w: 34, h: 24, body: [-10, -10, 20, 8],
    draw: (p, R, v) => {
      const cc = v || '#e9d2b0';
      p.r(2, 8, 7, 12, shade(cc, -0.25)); p.r(2, 8, 7, 3, cc);
      p.r(25, 8, 7, 12, shade(cc, -0.25)); p.r(25, 8, 7, 3, cc);
      p.ellipse(17, 10, 9, 5, '#fdfaf3'); p.ellipse(17, 11, 9, 4, '#e6dfd2'); p.ellipse(17, 9, 8, 3, '#fffdf8');
      p.r(16, 14, 2, 9, C.woodD); p.r(13, 22, 8, 2, C.woodD);
      p.r(13, 6, 3, 4, '#f4a7b9'); p.r(13, 6, 3, 1, '#ffffff'); p.r(19, 6, 3, 4, '#8bd0b6'); p.r(19, 6, 3, 1, '#ffffff');
    },
  },
  dining_set: {
    w: 40, h: 28, body: [-14, -14, 28, 10],
    light: { x: 0, y: -16, r: 38, color: 0xffb35c, flicker: true },
    draw: (p) => {
      p.r(4, 6, 32, 14, '#f7f1e6'); p.r(4, 18, 32, 4, '#d9cfbe'); p.r(6, 22, 3, 6, C.woodD); p.r(31, 22, 3, 6, C.woodD);
      p.ellipse(13, 11, 4, 2, '#ffffff'); p.ellipse(13, 11, 2, 1, '#e7a24a');
      p.ellipse(27, 11, 4, 2, '#ffffff'); p.ellipse(27, 11, 2, 1, '#6fb35a');
      p.r(19, 7, 2, 4, '#f6e7c8'); p.px(19, 5, '#ffcf5a'); p.px(20, 6, '#ff9a3a'); p.px(19, 6, '#ffef9a');
      p.r(9, 8, 1, 3, '#c9e6f2'); p.r(30, 8, 1, 3, '#c9e6f2');
    },
  },
  buffet: {
    w: 56, h: 24, body: [-27, -14, 54, 12],
    draw: (p, R) => {
      p.r(1, 6, 54, 12, '#fffaf2'); p.r(1, 16, 54, 6, '#e8dfcf'); p.r(1, 21, 54, 1, '#cbbfa9');
      const foods = ['#f0a33a', '#e05a3a', '#7fc06a', '#f6e27a', '#d98ad1', '#fff0d6', '#c9713a'];
      for (let i = 0; i < 6; i++) {
        const x = 5 + i * 8.5;
        p.ellipse(x + 2, 11, 3, 2, '#d0d4dc'); p.ellipse(x + 2, 10, 3, 1, foods[(i * 3) % foods.length]);
        p.px(x + 1, 9, shade(foods[(i * 3) % foods.length], 0.3));
      }
      p.r(46, 2, 6, 7, '#c0c6d2'); p.r(47, 3, 4, 5, '#f39a3a'); p.r(46, 1, 6, 1, '#8d94a3');
    },
  },
  counter: {
    w: 56, h: 26, body: [-28, -16, 56, 14],
    draw: (p, R, v) => {
      const c = v || '#4c78c4';
      p.r(0, 8, 56, 16, '#e6e2da'); p.r(0, 8, 56, 3, '#ffffff'); p.r(0, 22, 56, 4, '#aaa59a');
      p.r(0, 13, 56, 4, c); p.r(0, 16, 56, 1, shade(c, -0.3));
      p.r(8, 2, 10, 7, C.dark); p.r(9, 3, 8, 5, '#7ad0f0');
      p.r(38, 2, 10, 7, C.dark); p.r(39, 3, 8, 5, '#7ad0f0');
    },
  },
  board: {
    w: 64, h: 34, body: null,
    draw: (p, R) => {
      p.r(0, 0, 64, 30, '#20202a'); p.r(1, 1, 62, 28, '#14141c');
      for (let row = 0; row < 5; row++)
        for (let i = 0; i < 14; i++) {
          if (R() < 0.25) continue;
          const col = i < 4 ? '#ffd36a' : i < 10 ? '#f2f2f2' : row === 0 ? '#7cf07c' : '#ffd36a';
          p.r(3 + i * 4, 3 + row * 5, 3, 3, col);
        }
      p.r(30, 30, 4, 4, '#3a3a46');
    },
  },
  seats: {
    w: 52, h: 18, body: [-25, -10, 50, 8],
    draw: (p) => {
      for (let i = 0; i < 5; i++) {
        p.r(1 + i * 10, 2, 9, 8, '#3a5aa0'); p.r(1 + i * 10, 2, 9, 2, '#5a7ac4'); p.r(1 + i * 10, 10, 9, 4, '#2e4a86');
      }
      p.r(0, 14, 52, 2, C.metalD); p.r(4, 16, 2, 2, C.metalD); p.r(46, 16, 2, 2, C.metalD);
    },
  },
  suitcase: {
    w: 12, h: 18, body: [-5, -5, 10, 5],
    draw: (p, R, v) => {
      const c = v || '#ff8fa3';
      p.r(4, 0, 4, 1, C.metalD); p.r(4, 0, 1, 4, C.metalD); p.r(7, 0, 1, 4, C.metalD);
      p.r(1, 4, 10, 12, c); p.r(1, 4, 10, 1, shade(c, 0.3)); p.r(9, 5, 2, 11, shade(c, -0.2));
      p.r(3, 6, 1, 9, shade(c, -0.15)); p.r(6, 6, 1, 9, shade(c, -0.15));
      p.r(2, 16, 2, 2, C.dark); p.r(8, 16, 2, 2, C.dark);
    },
  },
  trolley: {
    w: 22, h: 22, body: [-9, -6, 18, 6],
    draw: (p) => {
      p.r(2, 14, 18, 3, C.metal); p.r(18, 2, 2, 15, C.metal); p.r(17, 1, 4, 2, C.metalD);
      p.r(4, 6, 12, 8, '#4a7ab8'); p.r(5, 3, 9, 4, '#e8b04a');
      p.r(3, 18, 3, 3, C.dark); p.r(15, 18, 3, 3, C.dark);
    },
  },
  car: {
    w: 48, h: 28, body: [-22, -14, 44, 12],
    draw: (p, R, v) => {
      const c = v || '#ff6fae';
      const d = shade(c, -0.25);
      p.r(4, 10, 40, 12, c); p.r(10, 3, 26, 9, c); p.r(12, 4, 10, 7, '#9fd7ef'); p.r(24, 4, 10, 7, '#9fd7ef');
      p.px(12, 4, '#e6f9ff'); p.px(24, 4, '#e6f9ff');
      p.r(4, 18, 40, 4, d); p.r(2, 14, 3, 5, d); p.r(43, 14, 3, 5, d);
      p.r(42, 12, 3, 3, '#fff6c2'); p.r(3, 12, 2, 3, '#ff5a5a');
      p.circle(13, 22, 4, C.dark); p.circle(13, 22, 2, C.metal); p.circle(35, 22, 4, C.dark); p.circle(35, 22, 2, C.metal);
      if (v === '#ff6fae' || !v) { p.r(19, 1, 10, 3, '#ffe27a'); drawText(p, 'TAXI', 18, 0, '#3a3346'); }
    },
  },
  tuktuk: {
    w: 40, h: 30, body: [-18, -12, 36, 10],
    draw: (p) => {
      p.r(4, 2, 30, 4, '#2f6fc4'); p.r(4, 6, 2, 12, '#2f6fc4'); p.r(30, 6, 2, 10, '#2f6fc4');
      p.r(2, 0, 34, 3, '#3a86e0'); for (let i = 2; i < 36; i += 4) p.r(i, 3, 2, 1, '#ffd23a');
      p.r(4, 16, 26, 8, '#3a86e0'); p.r(6, 12, 14, 5, '#d94a5a'); p.r(6, 12, 14, 1, '#f07080');
      p.r(30, 14, 8, 8, '#3a86e0'); p.r(32, 8, 2, 7, C.metalD); p.r(29, 8, 8, 1, C.metalD); p.r(36, 16, 2, 3, '#fff6c2');
      p.circle(9, 24, 4, C.dark); p.circle(9, 24, 2, C.metal); p.circle(33, 24, 4, C.dark); p.circle(33, 24, 2, C.metal);
    },
  },
  van: {
    w: 56, h: 30, body: [-26, -14, 52, 12],
    draw: (p) => {
      p.r(2, 4, 52, 20, '#f4f4f0'); p.r(2, 4, 52, 2, '#ffffff'); p.r(2, 18, 52, 6, '#d4d6dc');
      for (let i = 0; i < 4; i++) p.r(6 + i * 11, 7, 9, 7, '#6a8fb0');
      p.r(48, 7, 5, 8, '#9fd7ef'); p.r(52, 16, 3, 3, '#fff6c2');
      p.r(2, 15, 52, 1, '#4c9bd6');
      p.circle(13, 24, 5, C.dark); p.circle(13, 24, 2, C.metal); p.circle(43, 24, 5, C.dark); p.circle(43, 24, 2, C.metal);
    },
  },
  stall: {
    w: 48, h: 46, body: [-22, -14, 44, 12],
    light: { x: 0, y: -30, r: 52, color: 0xffd08a, flicker: true },
    draw: (p, R, v) => {
      const [kind, colr] = (v || 'food|#e8553e').split('|');
      const a = colr || '#e8553e';
      // 기둥
      p.r(3, 10, 2, 34, C.woodD); p.r(43, 10, 2, 34, C.woodD);
      // 차양
      for (let x = 0; x < 48; x++) {
        const seg = Math.floor(x / 6) % 2;
        p.r(x, 2, 1, 9, seg ? a : '#fff4e6');
        p.px(x, 11 + (x % 6 < 3 ? 0 : 1), seg ? shade(a, -0.25) : '#e8d8c0');
      }
      p.r(0, 1, 48, 1, shade(a, -0.35));
      // 전구
      p.r(23, 12, 2, 2, '#fff2b0'); p.px(23, 14, '#ffd36a');
      // 매대
      p.r(1, 28, 46, 14, C.wood); p.r(1, 28, 46, 2, C.woodL); p.r(1, 40, 46, 4, C.woodD);
      const goods: Record<string, string[]> = {
        food: ['#f5a742', '#e85a3a', '#ffe08a', '#8ed06a', '#c7703a'],
        fruit: ['#ffd23a', '#ff8a3a', '#9ad04a', '#e0405a', '#ffe9a0'],
        drink: ['#ff8fb1', '#7ad0f0', '#ffd36a', '#a6e08a', '#f6efe0'],
        souvenir: ['#5a7ad6', '#e86fa6', '#f2c14e', '#7cc56a', '#c08ae0'],
        cloth: ['#4a6ad0', '#e0506a', '#2fa68a', '#f2a63a', '#8a5ad0'],
      };
      const g = goods[kind] || goods.food;
      if (kind === 'cloth' || kind === 'souvenir') {
        for (let i = 0; i < 7; i++) { const c = g[i % g.length]; p.r(4 + i * 6, 16, 4, 10, c); p.r(4 + i * 6, 16, 4, 1, shade(c, 0.3)); p.px(5 + i * 6, 20, shade(c, -0.3)); }
        for (let i = 0; i < 9; i++) { const c = g[(i + 2) % g.length]; p.r(3 + i * 5, 24, 4, 4, c); p.px(3 + i * 5, 24, shade(c, 0.35)); }
      } else {
        for (let i = 0; i < 6; i++) {
          const x = 4 + i * 7, c = g[i % g.length];
          p.ellipse(x + 3, 26, 3, 2, '#e6e9ee'); p.ellipse(x + 3, 25, 2, 1, c); p.px(x + 2, 24, shade(c, 0.4));
        }
        if (kind === 'food') { p.ellipse(38, 21, 6, 3, '#3a3346'); p.ellipse(38, 20, 5, 2, '#5a5266'); p.px(36, 19, '#f5a742'); p.px(39, 19, '#e85a3a'); }
        if (kind === 'drink') for (let i = 0; i < 5; i++) { const c = g[i]; p.r(6 + i * 8, 18, 4, 7, '#e6f4f8'); p.r(6 + i * 8, 20, 4, 5, c); }
      }
    },
  },
  crate: {
    w: 16, h: 16, body: [-7, -8, 14, 8],
    draw: (p, R, v) => {
      p.r(1, 3, 14, 12, C.wood); p.r(1, 3, 14, 1, C.woodL); p.r(1, 9, 14, 1, C.woodD); p.r(13, 3, 2, 12, C.woodD);
      if (v) for (let i = 0; i < 5; i++) { p.circle(3 + i * 2.5, 3, 2, v); p.px(3 + i * 2.5, 2, shade(v, 0.4)); }
    },
  },
  bench: {
    w: 28, h: 14, body: [-13, -7, 26, 6],
    draw: (p) => {
      p.r(1, 2, 26, 3, C.wood); p.r(1, 6, 26, 3, C.wood); p.r(1, 4, 26, 1, C.woodD); p.r(1, 8, 26, 1, C.woodD);
      p.r(3, 9, 2, 5, C.dark); p.r(23, 9, 2, 5, C.dark);
    },
  },
  sign: {
    w: 24, h: 22, body: [-2, -3, 4, 3],
    width: (v) => Math.max(20, textWidth(v || '', 1) + 8),
    draw: (p, R, v, w) => {
      p.r(w / 2 - 1, 10, 2, 12, C.woodD);
      p.r(0, 1, w, 10, C.wood); p.r(0, 1, w, 1, C.woodL); p.r(0, 10, w, 1, C.woodD);
      drawText(p, v || 'HELLO', 4, 3, '#fff4dc');
    },
  },
  neon: {
    w: 40, h: 14, body: null, anim: 'flicker',
    light: { x: 0, y: -7, r: 48, color: 0xff5fa2 },
    width: (v) => textWidth((v || 'BAR|#ff5fa2').split('|')[0], 2) + 8,
    draw: (p, R, v, w) => {
      const [t, col] = (v || 'BAR|#ff5fa2').split('|');
      p.r(0, 0, w, 14, '#241c33'); p.r(1, 1, w - 2, 12, '#1a1426');
      drawText(p, t, 4, 2, shade(col || '#ff5fa2', 0.2), 2);
      drawText(p, t, 5, 2, col || '#ff5fa2', 2);
    },
  },
  bollard: {
    w: 8, h: 10, body: [-3, -4, 6, 4],
    draw: (p) => { p.r(1, 2, 6, 8, '#4a4a58'); p.r(1, 2, 6, 2, '#6a6a7a'); p.r(0, 4, 8, 1, '#c8b88a'); },
  },
  lily: {
    w: 12, h: 8, body: null, flat: true, outline: false,
    draw: (p, R, v) => {
      p.ellipse(6, 4, 5, 3, '#3f9a4a'); p.ellipse(6, 3, 4, 2, '#5ab85a'); p.line(6, 4, 10, 2, '#3a8a42');
      if (v) { p.r(5, 2, 3, 2, '#ffb3d1'); p.px(6, 1, '#ffd6e6'); p.px(6, 3, '#ffe36a'); }
    },
  },
  rock: {
    w: 18, h: 12, body: [-7, -6, 14, 5],
    draw: (p) => { p.ellipse(9, 7, 8, 5, '#8f8a86'); p.ellipse(8, 6, 6, 3, '#aaa5a0'); p.px(6, 4, '#c8c4c0'); },
  },
  pillar: {
    w: 12, h: 34, body: [-5, -6, 10, 5],
    draw: (p, R) => {
      const top = 4 + ((R() * 10) | 0);
      p.r(1, top, 10, 34 - top, C.brick); p.r(8, top, 3, 34 - top, C.brickD);
      for (let y = top; y < 34; y += 3) { p.r(1, y, 10, 1, C.brickD); p.px(2 + ((y / 3) % 2) * 4, y + 1, C.brickL); }
      p.r(1, top, 10, 1, C.brickL);
      for (let i = 0; i < 3; i++) p.px(1 + R() * 10, top + R() * 3, '#6a9a4a');
    },
  },
  ruin_wall: {
    w: 40, h: 22, body: [-19, -8, 38, 7],
    draw: (p, R) => {
      for (let x = 0; x < 40; x++) {
        const hgt = 10 + Math.round(Math.sin(x * 0.4) * 3 + R() * 4);
        p.r(x, 22 - hgt, 1, hgt, C.brick);
        p.px(x, 22 - hgt, C.brickL);
      }
      for (let y = 6; y < 22; y += 3) for (let x = (y % 2) * 3; x < 40; x += 6) { p.r(x, y, 1, 3, C.brickD); }
      for (let y = 6; y < 22; y += 3) p.r(0, y, 40, 1, shade(C.brick, -0.12));
      p.r(0, 20, 40, 2, C.brickD);
    },
  },
  prang: {
    w: 48, h: 100, body: [-18, -16, 36, 14],
    draw: (p, R) => {
      // 아유타야 양식 쁘랑(옥수수 모양 탑) — 풍화된 벽돌
      p.r(2, 84, 44, 16, C.brick); p.r(2, 84, 44, 2, C.brickL); p.r(38, 84, 8, 16, C.brickD);
      p.r(6, 74, 36, 10, C.brick); p.r(6, 74, 36, 2, C.brickL); p.r(35, 74, 7, 10, C.brickD);
      p.r(18, 76, 12, 8, '#3a2224'); p.r(19, 77, 10, 7, '#24161a');
      for (let y = 8; y < 74; y++) {
        const t = (y - 8) / 66;
        const half = Math.round(4 + Math.sin(t * Math.PI * 0.55) * 13);
        p.r(24 - half, y, half * 2, 1, C.brick);
        p.r(24 + half - 4, y, 4, 1, C.brickD);
        p.px(24 - half, y, C.brickL);
        if (y % 7 === 0) p.r(24 - half, y, half * 2, 1, C.brickD);
        if (y % 7 === 1) p.r(24 - half + 1, y, half * 2 - 2, 1, C.brickL);
      }
      p.r(22, 0, 4, 9, C.brickD); p.r(23, 0, 2, 9, C.brick);
      for (let i = 0; i < 40; i++) p.px(6 + R() * 36, 10 + R() * 88, R() < 0.3 ? '#7a9a4a' : '#9a8a7a');
      for (let i = 0; i < 6; i++) { const x = 8 + R() * 30, y = 30 + R() * 50; p.r(x, y, 3, 2, '#d8cfc0'); }
    },
  },
  chedi: {
    w: 40, h: 64, body: [-15, -12, 30, 10],
    draw: (p, R) => {
      p.r(2, 54, 36, 10, C.brick); p.r(2, 54, 36, 2, C.brickL); p.r(31, 54, 7, 10, C.brickD);
      p.r(6, 48, 28, 6, C.brick); p.r(6, 48, 28, 1, C.brickL);
      p.ellipse(20, 38, 13, 11, C.brick); p.ellipse(24, 40, 8, 9, C.brickD); p.ellipse(17, 35, 7, 6, C.brickL);
      p.r(17, 20, 6, 8, C.brick); p.r(18, 8, 4, 12, C.brick); p.r(19, 2, 2, 8, C.brickD);
      for (let y = 8; y < 26; y += 3) p.r(17, y, 6, 1, C.brickD);
      for (let i = 0; i < 30; i++) p.px(4 + R() * 32, 10 + R() * 52, R() < 0.4 ? '#7a9a4a' : '#c8b8a0');
    },
  },
  buddha: {
    w: 30, h: 34, body: [-12, -10, 24, 8],
    draw: (p) => {
      // 풍화된 좌불상
      p.r(3, 26, 24, 8, '#8a8378'); p.r(3, 26, 24, 2, '#a59e92');
      p.ellipse(15, 24, 11, 4, '#77716a'); p.ellipse(15, 23, 10, 3, '#8f887d');
      p.r(9, 13, 12, 10, '#857e73'); p.r(10, 13, 6, 9, '#9a9387');
      p.circle(15, 8, 5, '#8f887d'); p.circle(14, 7, 3, '#a59e92'); p.r(14, 1, 2, 3, '#857e73');
      p.r(13, 8, 1, 1, '#5a554e'); p.r(17, 8, 1, 1, '#5a554e');
      p.r(8, 18, 3, 6, '#7a7369'); p.r(19, 18, 3, 6, '#7a7369');
      p.r(12, 21, 6, 2, '#9a9387');
      p.r(4, 22, 3, 1, '#e8a33a'); p.r(23, 22, 3, 1, '#e8a33a');
    },
  },
  temple: {
    w: 104, h: 92, body: [-48, -26, 96, 24],
    draw: (p, R, v) => {
      const roof = v === 'green' ? '#2f8a5e' : '#c8402e';
      const roofD = shade(roof, -0.3), roofL = shade(roof, 0.25);
      // 기단 + 벽
      p.r(4, 74, 96, 18, '#f1ece2'); p.r(4, 74, 96, 2, '#ffffff'); p.r(4, 88, 96, 4, '#cfc6b6');
      p.r(10, 52, 84, 24, '#fbf7ef'); p.r(86, 52, 8, 24, '#e0d9cc');
      for (let i = 0; i < 6; i++) p.r(14 + i * 14, 52, 3, 24, '#e9dfcf');
      p.r(44, 56, 16, 20, '#8a2a24'); p.r(45, 57, 14, 19, '#a8352c'); p.r(51, 57, 2, 19, C.goldD);
      p.r(42, 54, 20, 2, C.gold); p.r(46, 50, 12, 4, C.gold);
      // 3단 지붕
      const tiers: [number, number, number][] = [[0, 104, 36], [10, 84, 20], [22, 60, 6]];
      for (const [x0, w, y0] of tiers) {
        for (let y = 0; y < 16; y++) {
          const inset = Math.round(y * 0.0 + (16 - y) * 0.9);
          p.r(x0 + inset, y0 + y, w - inset * 2, 1, y % 4 === 3 ? roofD : roof);
        }
        p.r(x0, y0 + 15, w, 2, C.gold);
        p.r(x0 + 14, y0 + 2, w - 28, 1, roofL);
        // 차파 (끝장식)
        p.r(x0 - 1, y0 + 10, 2, 7, C.gold); p.px(x0 - 2, y0 + 9, C.gold); p.px(x0 - 3, y0 + 8, C.gold);
        p.r(x0 + w - 1, y0 + 10, 2, 7, C.gold); p.px(x0 + w + 1, y0 + 9, C.gold); p.px(x0 + w + 2, y0 + 8, C.gold);
      }
      // 박공 장식
      p.r(46, 4, 12, 18, C.gold); p.r(48, 6, 8, 14, roofD); p.r(51, 8, 2, 10, C.gold);
      p.px(52, 0, C.gold); p.r(51, 1, 2, 3, C.gold);
    },
  },
  bed: {
    w: 36, h: 44, body: [-17, -40, 34, 38],
    draw: (p, R, v) => {
      const c = v || '#f3f0ea';
      p.r(1, 0, 34, 8, C.woodD); p.r(2, 1, 32, 6, C.wood);
      p.r(2, 7, 32, 33, '#ffffff'); p.r(2, 7, 32, 1, '#e8e4dc');
      p.r(5, 9, 11, 7, '#fbfbfb'); p.r(5, 15, 11, 1, '#d8d4cc'); p.r(20, 9, 11, 7, '#fbfbfb'); p.r(20, 15, 11, 1, '#d8d4cc');
      p.r(2, 20, 32, 20, c); p.r(2, 20, 32, 2, shade(c, 0.2)); p.r(2, 30, 32, 2, '#e4b7a0');
      p.r(1, 40, 34, 4, C.woodD);
    },
  },
  sofa: {
    w: 40, h: 22, body: [-19, -12, 38, 10],
    draw: (p, R, v) => {
      const c = v || '#7a9ac4', d = shade(c, -0.25);
      p.r(2, 2, 36, 9, d); p.r(2, 2, 36, 2, c); p.r(0, 6, 5, 14, c); p.r(35, 6, 5, 14, c);
      p.r(5, 11, 30, 8, c); p.r(5, 11, 30, 1, shade(c, 0.25)); p.r(20, 11, 1, 8, d); p.r(0, 19, 40, 3, d);
      p.r(8, 6, 6, 5, '#f4d06a'); p.r(27, 6, 6, 5, '#f4a6b8');
    },
  },
  rug: {
    w: 48, h: 32, body: null, flat: true, outline: false,
    draw: (p, R, v) => {
      const c = v || '#d9a86a';
      p.r(0, 0, 48, 32, shade(c, -0.2)); p.r(2, 2, 44, 28, c); p.r(6, 6, 36, 20, shade(c, 0.2));
      for (let i = 0; i < 48; i += 4) { p.px(i, 0, '#fff4e0'); p.px(i, 31, '#fff4e0'); }
      p.r(20, 12, 8, 8, shade(c, -0.25));
    },
  },
  window: {
    w: 28, h: 20, body: null, flat: false,
    draw: (p, R, v) => {
      const sky = v === 'night' ? ['#1d2142', '#2c3366'] : v === 'snow' ? ['#c9d6e8', '#eef3fa'] : ['#7fd0f5', '#c8f0ff'];
      p.r(0, 0, 28, 20, '#f5efe4'); p.r(2, 2, 24, 15, sky[0]); p.r(2, 10, 24, 7, sky[1]);
      p.r(13, 2, 2, 15, '#f5efe4'); p.r(0, 17, 28, 3, '#dcd2c2');
      if (v === 'snow') for (let i = 0; i < 10; i++) p.px(3 + R() * 22, 3 + R() * 13, '#ffffff');
      if (v === 'night') for (let i = 0; i < 6; i++) p.px(3 + R() * 22, 3 + R() * 7, '#ffe9a0');
    },
  },
  wardrobe: {
    w: 28, h: 40, body: [-13, -12, 26, 10],
    draw: (p) => {
      p.r(1, 0, 26, 40, C.wood); p.r(1, 0, 26, 2, C.woodL); p.r(14, 2, 1, 36, C.woodD); p.r(23, 0, 4, 40, C.woodD);
      p.px(12, 20, C.gold); p.px(16, 20, C.gold); p.r(1, 38, 26, 2, C.woodD);
    },
  },
  desk: {
    w: 32, h: 22, body: [-15, -10, 30, 8],
    draw: (p, R, v) => {
      p.r(0, 4, 32, 6, C.wood); p.r(0, 4, 32, 1, C.woodL); p.r(1, 10, 3, 12, C.woodD); p.r(28, 10, 3, 12, C.woodD);
      p.r(18, 10, 10, 8, C.wood); p.px(22, 13, C.gold);
      if (v === 'lamp') { p.r(4, 0, 4, 4, '#ffe9a6'); p.r(5, 3, 2, 2, C.dark); }
      else { p.r(5, 1, 8, 3, '#7ad0f0'); p.r(4, 0, 10, 1, C.dark); }
    },
  },
  bathtub: {
    w: 40, h: 26, body: [-19, -22, 38, 20],
    draw: (p) => {
      p.r(1, 2, 38, 22, '#ffffff'); p.r(1, 22, 38, 3, '#d8dde4'); p.r(4, 5, 32, 15, '#9fe0f0'); p.r(4, 5, 32, 2, '#7cc8e0');
      for (let i = 0; i < 8; i++) p.circle(8 + i * 3.5, 8 + (i % 3) * 3, 2, '#ffffff');
      p.r(34, 0, 3, 4, C.metal); p.px(9, 12, '#ff9ac3'); p.px(10, 12, '#ff9ac3');
    },
  },
  shelf: {
    w: 36, h: 30, body: [-17, -10, 34, 8],
    draw: (p, R, v) => {
      p.r(0, 0, 36, 30, '#d8dbe2'); p.r(1, 1, 34, 28, '#eef0f4');
      for (let s = 0; s < 3; s++) {
        const y = 3 + s * 9;
        p.r(1, y + 7, 34, 2, '#b8bcc6');
        for (let i = 0; i < 8; i++) {
          const c = ['#e85a5a', '#5ab0e8', '#f2c14e', '#7cc56a', '#f08ac0', '#ffffff', '#ff9a3a', '#8a6ad0'][(i + s * 3 + ((R() * 3) | 0)) % 8];
          p.r(2 + i * 4, y + 1 + (i % 2), 3, 6 - (i % 2), c); p.px(2 + i * 4, y + 1 + (i % 2), shade(c, 0.35));
        }
      }
    },
  },
  fridge: {
    w: 28, h: 34, body: [-13, -10, 26, 8],
    light: { x: 0, y: -16, r: 40, color: 0xbfefff },
    draw: (p) => {
      p.r(0, 0, 28, 34, '#cfd4de'); p.r(2, 2, 24, 28, '#e6fbff');
      for (let s = 0; s < 4; s++) for (let i = 0; i < 6; i++) {
        const c = ['#ff6f6f', '#ffe36a', '#6fd0ff', '#8ee08a', '#ffb3d1', '#ff9a3a'][(i + s) % 6];
        p.r(4 + i * 4, 4 + s * 7, 2, 5, c); p.px(4 + i * 4, 4 + s * 7, '#ffffff');
      }
      p.r(13, 2, 2, 28, '#cfd4de'); p.r(0, 30, 28, 4, '#9aa2b0');
    },
  },
  cashier: {
    w: 40, h: 24, body: [-19, -12, 38, 10],
    draw: (p) => {
      p.r(0, 6, 40, 16, '#e6e2da'); p.r(0, 6, 40, 2, '#ffffff'); p.r(0, 14, 40, 3, '#3aa35a'); p.r(0, 17, 40, 2, '#ef7a2e');
      p.r(4, 0, 10, 7, C.dark); p.r(5, 1, 8, 4, '#7ad0f0'); p.r(26, 2, 10, 5, '#f2c14e'); p.r(27, 3, 8, 3, '#ff9a3a');
    },
  },
  piano: {
    w: 40, h: 30, body: [-19, -12, 38, 10],
    draw: (p) => {
      p.r(0, 0, 40, 22, '#1e1a24'); p.r(1, 1, 38, 3, '#3a3346'); p.r(2, 14, 36, 6, '#ffffff');
      for (let i = 0; i < 36; i += 3) { p.px(2 + i, 14, '#cfcfd6'); if (i % 7 !== 6) p.r(3 + i, 14, 2, 3, '#1e1a24'); }
      p.r(2, 22, 3, 8, '#1e1a24'); p.r(35, 22, 3, 8, '#1e1a24'); p.px(6, 2, '#8a8aa0');
    },
  },
  stage: {
    w: 80, h: 36, body: [-40, -36, 80, 22], flat: true, outline: false,
    draw: (p) => {
      p.r(0, 0, 80, 32, '#4a2c2a'); for (let i = 0; i < 80; i += 8) p.r(i, 0, 1, 32, '#3a2220');
      p.r(0, 30, 80, 6, '#2a1a1a'); p.r(0, 30, 80, 1, '#7a4a3a');
    },
  },
  bar: {
    w: 72, h: 26, body: [-36, -16, 72, 14],
    draw: (p) => {
      p.r(0, 4, 72, 6, '#7a4a2a'); p.r(0, 4, 72, 1, '#b07a4a'); p.r(0, 10, 72, 14, '#4a2c22');
      for (let i = 4; i < 72; i += 10) p.r(i, 12, 6, 10, '#5a3a2a');
      for (let i = 0; i < 5; i++) { const x = 6 + i * 14; p.r(x, 0, 2, 4, ['#e8c05a', '#c05a8a', '#5ac0a0', '#f08a3a', '#9a7ae0'][i]); }
      p.r(0, 24, 72, 2, '#2a1a14');
    },
  },
  bottles: {
    w: 64, h: 26, body: null,
    draw: (p, R) => {
      p.r(0, 0, 64, 26, '#3a2420');
      for (let s = 0; s < 2; s++) {
        p.r(0, 11 + s * 12, 64, 2, '#7a4a2a');
        for (let i = 0; i < 12; i++) {
          const c = ['#7a3a2a', '#3a6a3a', '#c89a3a', '#d8e0e8', '#7a2a4a'][(i * 7 + s) % 5];
          const h = 6 + ((R() * 3) | 0);
          p.r(3 + i * 5, 11 + s * 12 - h, 3, h, c); p.px(4 + i * 5, 11 + s * 12 - h - 1, c); p.px(3 + i * 5, 11 + s * 12 - h + 1, shade(c, 0.5));
        }
      }
    },
  },
  micstand: {
    w: 8, h: 26, body: null,
    draw: (p) => { p.r(3, 4, 1, 20, '#9aa2b0'); p.r(1, 24, 6, 2, '#5a5a68'); p.r(2, 0, 3, 4, '#3a3346'); p.px(3, 1, '#9aa2b0'); },
  },
  drums: {
    w: 30, h: 24, body: [-13, -8, 26, 6],
    draw: (p) => {
      p.ellipse(15, 16, 8, 6, '#c84a3a'); p.ellipse(15, 15, 7, 4, '#f4efe6');
      p.ellipse(5, 11, 4, 2, '#e8c05a'); p.r(5, 12, 1, 10, '#9aa2b0'); p.ellipse(25, 9, 4, 2, '#e8c05a'); p.r(25, 10, 1, 12, '#9aa2b0');
      p.ellipse(9, 14, 3, 2, '#f4efe6'); p.ellipse(21, 14, 3, 2, '#f4efe6');
    },
  },
  boat: {
    w: 56, h: 24, body: [-26, -14, 52, 12],
    draw: (p, R, v) => {
      // 수상시장 나룻배 (위에서 본 3/4)
      p.ellipse(28, 14, 27, 7, '#5a3a24'); p.ellipse(28, 13, 25, 5, '#8a5a34'); p.ellipse(28, 12, 22, 3, '#6a4428');
      p.r(4, 12, 4, 2, '#5a3a24'); p.r(48, 12, 4, 2, '#5a3a24');
      const goods = v === 'flower' ? ['#ff8fb1', '#fff3e0', '#ffd36a'] : v === 'fruit' ? ['#ffd23a', '#ff8a3a', '#9ad04a', '#e0405a'] : ['#f5a742', '#e85a3a', '#ffe08a', '#8ed06a'];
      for (let i = 0; i < 7; i++) { const x = 12 + i * 4; p.ellipse(x, 11, 2, 1, '#e6e9ee'); p.px(x, 10, goods[i % goods.length]); p.px(x + 1, 10, goods[(i + 1) % goods.length]); }
      // 상인 (농라 모자)
      p.r(42, 4, 6, 8, '#3a6ab0'); p.r(41, 2, 8, 3, '#e8d49a'); p.r(43, 0, 4, 2, '#d8c48a');
      p.r(43, 5, 4, 2, '#e3b08a');
    },
  },
  yacht: {
    w: 120, h: 56, body: [-56, -22, 112, 20],
    draw: (p) => {
      p.r(30, 0, 2, 26, '#d8dde4');
      for (let y = 2; y < 24; y++) p.r(32, y, Math.round((y - 2) * 1.2), 1, y % 3 ? '#ffffff' : '#eef2f6');
      p.r(10, 26, 100, 4, '#ffffff');
      for (let y = 30; y < 50; y++) { const ins = Math.round((y - 30) * 0.9); p.r(4 + ins, y, 112 - ins * 2 - (y > 40 ? 6 : 0), 1, y < 34 ? '#ffffff' : y < 38 ? '#2f6fb0' : '#f4f6f8'); }
      p.r(44, 18, 30, 10, '#f4f6f8'); p.r(46, 20, 26, 5, '#4a6a8a');
      for (let i = 0; i < 6; i++) p.circle(16 + i * 16, 42, 1, '#4a6a8a');
      p.r(8, 24, 104, 1, '#c0c8d0');
    },
  },
  ferry: {
    w: 64, h: 26, body: null,
    draw: (p) => {
      // 차오프라야 강 유람선 (불 켜진 창)
      p.r(2, 16, 60, 6, '#3a2a3a'); p.r(4, 22, 56, 2, '#2a1e2a'); p.r(0, 15, 64, 2, '#c08a4a');
      p.r(8, 6, 46, 10, '#f4ece0'); p.r(8, 5, 46, 2, '#c8402e'); p.r(6, 4, 50, 2, '#e05a3a');
      for (let i = 0; i < 8; i++) p.r(11 + i * 5, 9, 3, 4, '#ffd88a');
      p.r(54, 9, 6, 6, '#f4ece0'); p.px(57, 7, '#ff4a5a');
    },
  },
  christmas_tree: {
    w: 56, h: 92, body: [-14, -10, 28, 8],
    light: { x: 0, y: -50, r: 90, color: 0xffd88a },
    draw: (p, R) => {
      p.r(24, 78, 8, 12, '#7a4a2a');
      for (let tier = 0; tier < 4; tier++) {
        const top = 10 + tier * 17, h = 24;
        for (let y = 0; y < h; y++) { const half = Math.round(4 + y * (0.6 + tier * 0.12)); p.r(28 - half, top + y, half * 2, 1, y % 5 === 4 ? '#1f6a3a' : '#2f8a4a'); p.px(28 - half, top + y, '#4fae5a'); }
      }
      for (let i = 0; i < 40; i++) { const y = 14 + R() * 68, half = 4 + (y - 10) * 0.5; const x = 28 + (R() * 2 - 1) * half * 0.85; p.px(x, y, ['#ffe36a', '#ff6f8e', '#7ad0ff', '#ffffff'][(R() * 4) | 0]); }
      p.r(26, 2, 4, 8, '#ffe36a'); p.r(23, 5, 10, 2, '#ffe36a'); p.px(28, 1, '#fff8d0');
      p.r(10, 84, 8, 7, '#e05a5a'); p.r(13, 84, 2, 7, '#ffe36a'); p.r(38, 82, 9, 9, '#5aa0e0'); p.r(41, 82, 2, 9, '#ffffff');
    },
  },
  shopfront: {
    w: 72, h: 56, body: [-36, -24, 72, 22],
    draw: (p, R, v) => {
      const [txt, colr] = (v || 'SHOP|#e86fa6').split('|');
      const c = colr || '#e86fa6';
      p.r(0, 0, 72, 56, '#f6f2ec'); p.r(0, 0, 72, 12, shade(c, -0.15)); p.r(0, 11, 72, 1, shade(c, -0.4));
      drawText(p, txt, Math.round(36 - textWidth(txt, 1) / 2), 4, '#ffffff');
      p.r(4, 16, 40, 36, '#bfe6f2'); p.r(5, 17, 38, 2, '#e8f8ff');
      for (let i = 0; i < 4; i++) { const cc = ['#ff8fb1', '#ffd36a', '#7ad0f0', '#8ee08a'][(i + txt.length) % 4]; p.r(8 + i * 9, 34, 6, 12, cc); p.r(8 + i * 9, 30, 6, 4, '#f3d2b5'); }
      p.r(4, 46, 40, 6, '#d8d2c8');
      p.r(50, 18, 18, 38, '#d0c8bc'); p.r(52, 20, 14, 36, '#a6d4e4'); p.px(63, 38, C.gold);
    },
  },
  fountain: {
    w: 40, h: 34, body: [-17, -14, 34, 12],
    draw: (p) => {
      p.ellipse(20, 24, 18, 8, '#d0cbc2'); p.ellipse(20, 23, 16, 6, '#6fc8e0'); p.ellipse(20, 22, 13, 4, '#9fe0ef');
      p.r(18, 8, 4, 16, '#d0cbc2'); p.ellipse(20, 9, 7, 3, '#d0cbc2'); p.ellipse(20, 8, 5, 2, '#9fe0ef');
      p.r(19, 0, 2, 8, '#bff0ff'); p.px(17, 3, '#bff0ff'); p.px(22, 2, '#bff0ff'); p.px(15, 6, '#bff0ff'); p.px(24, 5, '#bff0ff');
    },
  },
  arch: {
    w: 56, h: 50, body: null,
    draw: (p, R) => {
      p.r(2, 10, 5, 40, '#ffffff'); p.r(49, 10, 5, 40, '#ffffff');
      for (let x = 2; x < 54; x++) { const y = 10 - Math.round(Math.sin(((x - 2) / 52) * Math.PI) * 9); p.r(x, y, 1, 4, '#ffffff'); }
      for (let i = 0; i < 70; i++) {
        const t = R();
        const x = 2 + t * 52, y = 10 - Math.sin(t * Math.PI) * 9 + R() * 4 - 2;
        p.px(x, y, R() < 0.6 ? C.leaf : C.leafD);
        if (R() < 0.3) p.px(x, y, ['#ff8fb1', '#ffffff', '#c78ae0'][(R() * 3) | 0]);
      }
      for (let i = 0; i < 10; i++) { const x = 4 + R() * 48, len = 4 + R() * 10; for (let k = 0; k < len; k++) p.px(x, 10 + k, k % 2 ? C.leafD : C.leaf); }
    },
  },
  bubble: {
    w: 48, h: 40, body: [-20, -16, 40, 14],
    light: { x: 0, y: -14, r: 40, color: 0xfff0c0 },
    draw: (p) => {
      p.ellipse(24, 24, 22, 15, '#cfeef8'); p.ellipse(24, 24, 20, 13, '#e8f8fc');
      p.ellipse(24, 30, 16, 6, '#f6e7c8'); p.r(14, 26, 8, 4, '#ffb3c7'); p.r(26, 26, 8, 4, '#ffe08a');
      p.r(22, 14, 4, 4, '#fff6c2');
      p.px(12, 16, '#ffffff'); p.px(13, 15, '#ffffff'); p.px(14, 14, '#ffffff'); p.r(10, 18, 1, 3, '#ffffff');
    },
  },
  light_tree: {
    w: 72, h: 96, body: [-8, -8, 16, 6],
    light: { x: 0, y: -60, r: 110, color: 0x9a7aff },
    anim: 'pulse',
    draw: (p, R) => {
      p.r(33, 50, 6, 46, '#e8e4ff'); p.r(36, 50, 3, 46, '#b8b0e8');
      for (let i = 0; i < 9; i++) { const a = -Math.PI + (i / 8) * Math.PI; p.line(36, 50, 36 + Math.cos(a) * 30, 46 + Math.sin(a) * 30, '#d8d0ff'); }
      p.ellipse(36, 32, 34, 22, '#4a3a8a');
      p.ellipse(36, 30, 32, 19, '#6a54c0');
      for (let i = 0; i < 160; i++) { const a = R() * Math.PI * 2, d = Math.sqrt(R()); p.px(36 + Math.cos(a) * 31 * d, 30 + Math.sin(a) * 18 * d, ['#ffffff', '#c8b8ff', '#9ae0ff', '#ffb8f0'][(R() * 4) | 0]); }
      for (let i = 0; i < 26; i++) { const x = 6 + R() * 60, len = 6 + R() * 22; for (let k = 0; k < len; k += 2) p.px(x, 40 + k, k % 4 ? '#c8b8ff' : '#ffffff'); }
    },
  },
  railing: {
    w: 16, h: 12, body: [-8, -4, 16, 3],
    draw: (p, R, v) => {
      const c = v || '#d8dde4';
      p.r(0, 0, 16, 2, c); p.r(0, 2, 16, 1, shade(c, -0.3));
      for (let i = 1; i < 16; i += 4) p.r(i, 3, 1, 8, shade(c, -0.15));
      p.r(0, 10, 16, 2, shade(c, -0.3));
    },
  },
  glass_rail: {
    w: 16, h: 14, body: [-8, -4, 16, 3], outline: false,
    draw: (p) => {
      p.r(0, 0, 16, 2, '#c8ccd8'); p.r(0, 2, 16, 10, 'rgba(180,220,255,0.25)' as unknown as string); p.r(0, 12, 16, 2, '#8a8ea0');
    },
  },
  door: {
    w: 20, h: 30, body: null,
    draw: (p, R, v) => {
      const c = v || C.wood;
      p.r(0, 0, 20, 30, '#e8dcc8'); p.r(2, 2, 16, 28, c); p.r(2, 2, 16, 1, shade(c, 0.3)); p.r(15, 2, 3, 28, shade(c, -0.25));
      p.px(14, 16, C.gold); p.r(4, 5, 10, 9, shade(c, -0.12));
    },
  },
  gate_desk: {
    w: 40, h: 26, body: [-19, -12, 38, 10],
    draw: (p, R, v) => {
      p.r(0, 8, 40, 16, '#5a6a8a'); p.r(0, 8, 40, 2, '#7a8aaa'); p.r(4, 0, 32, 8, '#20202a'); drawText(p, v || 'GATE', 8, 2, '#ffd36a');
    },
  },
  booth: {
    w: 32, h: 34, body: [-15, -12, 30, 10],
    draw: (p) => {
      p.r(0, 6, 32, 28, '#c8ccd6'); p.r(2, 8, 28, 12, '#9fd7ef'); p.r(0, 4, 32, 3, '#4a5a7a'); p.r(0, 24, 32, 10, '#8a92a6');
      p.r(12, 12, 8, 8, '#e3b08a'); p.r(11, 10, 10, 3, '#2a2026'); p.r(11, 19, 10, 2, '#2a4a7a');
    },
  },
  carousel: {
    w: 96, h: 30, body: [-48, -24, 96, 20],
    draw: (p, R) => {
      p.r(0, 2, 96, 24, '#6a7080'); p.r(4, 6, 88, 16, '#3a3e4a');
      for (let i = 4; i < 92; i += 6) p.r(i, 6, 1, 16, '#2e323c');
      const cols = ['#ff8fa3', '#5a7ad6', '#f2c14e', '#3a3346', '#7cc56a', '#c08ae0'];
      for (let i = 0; i < 6; i++) { const c = cols[i]; p.r(8 + i * 14, 9, 10, 8, c); p.r(8 + i * 14, 9, 10, 1, shade(c, 0.3)); p.r(12 + i * 14, 8, 2, 1, C.dark); }
      p.r(0, 26, 96, 4, '#4a4e5a');
    },
  },
  plane: {
    w: 160, h: 48, body: null,
    draw: (p) => {
      p.ellipse(80, 26, 74, 12, '#f4f6f8'); p.r(20, 26, 120, 10, '#e4e8ee'); p.r(10, 30, 130, 2, '#4c78c4');
      p.r(130, 4, 20, 22, '#f4f6f8'); for (let y = 4; y < 24; y++) p.r(130 + (24 - y) * 0.5, y, 4, 1, '#4c78c4');
      for (let i = 0; i < 16; i++) p.r(30 + i * 6, 22, 3, 3, '#3a4a6a');
      p.r(12, 21, 8, 5, '#3a4a6a'); p.r(60, 34, 40, 6, '#d4d8e0'); p.r(70, 40, 14, 6, '#9aa2b0');
    },
  },
  pier_post: {
    w: 6, h: 14, body: [-3, -4, 6, 4],
    draw: (p) => { p.r(1, 0, 4, 14, C.woodD); p.r(1, 0, 4, 1, C.woodL); p.r(1, 6, 4, 1, '#e8e0c8'); },
  },
  lantern: {
    w: 10, h: 14, body: null, anim: 'sway',
    light: { x: 0, y: -7, r: 34, color: 0xff9a5a },
    draw: (p, R, v) => {
      const c = v || '#e8453a';
      p.r(4, 0, 2, 2, C.dark); p.ellipse(5, 7, 4, 5, c); p.r(2, 4, 6, 1, shade(c, 0.3)); p.r(2, 9, 6, 1, shade(c, -0.3));
      p.r(3, 12, 4, 1, C.gold); p.r(4, 13, 2, 1, C.gold);
    },
  },
  cushion: {
    w: 18, h: 10, body: null,
    draw: (p, R, v) => { const c = v || '#e8a33a'; p.r(1, 2, 16, 7, c); p.r(1, 2, 16, 2, shade(c, 0.25)); p.r(1, 8, 16, 1, shade(c, -0.3)); },
  },
  tv: {
    w: 30, h: 22, body: null,
    draw: (p) => { p.r(0, 0, 30, 18, '#1e1a24'); p.r(2, 2, 26, 14, '#2c3a5a'); p.r(4, 4, 8, 3, '#4a6a9a'); p.r(13, 18, 4, 4, '#3a3346'); },
  },
  luggage_set: {
    w: 26, h: 20, body: [-12, -7, 24, 6],
    draw: (p) => {
      p.r(1, 4, 11, 14, '#ff8fa3'); p.r(1, 4, 11, 1, '#ffc0cc'); p.r(4, 1, 5, 3, C.metalD);
      p.r(13, 7, 12, 11, '#5a8ad6'); p.r(13, 7, 12, 1, '#8ab0f0'); p.r(16, 4, 6, 3, C.metalD);
      p.r(2, 18, 2, 2, C.dark); p.r(9, 18, 2, 2, C.dark); p.r(14, 18, 2, 2, C.dark); p.r(22, 18, 2, 2, C.dark);
    },
  },
  snowman: {
    w: 18, h: 24, body: [-6, -6, 12, 5],
    draw: (p) => {
      p.circle(9, 17, 7, '#f4f8ff'); p.circle(9, 7, 5, '#ffffff'); p.px(7, 6, C.dark); p.px(11, 6, C.dark); p.r(9, 8, 3, 1, '#ff8a3a');
      p.r(4, 11, 10, 2, '#e8453a'); p.px(9, 15, C.dark); p.px(9, 18, C.dark);
    },
  },
  photo_sign: {
    w: 16, h: 22, body: null, anim: 'bob',
    draw: (p) => {
      p.r(1, 2, 14, 11, '#ffffff'); p.r(2, 3, 12, 9, '#3b3550'); p.circle(8, 7, 3, '#7fd0ef'); p.circle(8, 7, 1, '#e6f9ff');
      p.r(10, 1, 3, 2, '#3b3550'); p.px(3, 4, '#ffd36a');
    },
  },
  memory: {
    w: 12, h: 16, body: null, anim: 'bob', outline: false,
    light: { x: 0, y: -8, r: 26, color: 0xffe6a0 },
    draw: (p) => {
      // 반짝이는 추억 조각 (크리스탈)
      p.grid([
        '.....aa.....',
        '....abba....',
        '...abccba...',
        '..abccccba..',
        '.abcccddcba.',
        'abcccddddcba',
        '.abccddddba.',
        '..abccddba..',
        '...abcdba...',
        '....abba....',
        '.....aa.....',
      ], { a: '#c0567a', b: '#ff8fb1', c: '#ffd0e0', d: '#ffffff' }, 0, 2);
    },
  },
};

const made = new Set<string>();

export function propKey(name: string, v = '') {
  return v ? `p_${name}_${hashStr(v)}` : `p_${name}`;
}

/** 소품 텍스처 확보 (없으면 그림) */
export function ensureProp(scene: Phaser.Scene, name: string, v = ''): string {
  const key = propKey(name, v);
  if (scene.textures.exists(key)) return key;
  const def = PROPS[name];
  if (!def) throw new Error('unknown prop ' + name);
  const w = def.width ? def.width(v) : def.w;
  const { c, x } = makeCanvas(w + 2, def.h + 2);
  const p = new P(x, 1, 1);
  def.draw(p, rng(hashStr(name + v) + 11), v, w, def.h);
  if (def.outline !== false) outline(c, OUT);
  addTex(scene, key, c);
  made.add(key);
  return key;
}
