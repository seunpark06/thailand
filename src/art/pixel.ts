// 픽셀아트를 코드로 그리기 위한 작은 도구 모음.
// 모든 텍스처는 런타임에 캔버스로 그려 Phaser 텍스처로 등록됩니다 (외부 이미지 에셋 불필요).
import Phaser from 'phaser';

export const OUT = '#2b1e2e';

export function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  const x = c.getContext('2d', { willReadFrequently: true })!;
  x.imageSmoothingEnabled = false;
  return { c, x };
}

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashStr(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHex(r: number, g: number, b: number) {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return '#' + c(r) + c(g) + c(b);
}
/** amt > 0 밝게, amt < 0 어둡게 (-1..1). 어둡게 할 때 살짝 보라빛으로 (따뜻한 픽셀아트 느낌) */
export function shade(hex: string, amt: number) {
  const [r, g, b] = hexToRgb(hex);
  if (amt >= 0) return rgbToHex(r + (255 - r) * amt, g + (255 - g) * amt, b + (255 - b) * amt * 0.9);
  const k = 1 + amt;
  return rgbToHex(r * k, g * k * 0.97, b * k + 18 * -amt);
}
export function mix(a: string, b: string, t: number) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return rgbToHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
}
export function hexNum(hex: string) {
  return parseInt(hex.replace('#', ''), 16);
}

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export function bayer(x: number, y: number) {
  return (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
}

/** 픽셀 단위 페인터 */
export class P {
  constructor(public x: CanvasRenderingContext2D, public ox = 0, public oy = 0, public flip = 0) {}
  px(x: number, y: number, col: string) {
    this.x.fillStyle = col;
    const fx = this.flip ? this.flip - 1 - x : x;
    this.x.fillRect(Math.floor(fx + this.ox), Math.floor(y + this.oy), 1, 1);
  }
  r(x: number, y: number, w: number, h: number, col: string) {
    if (w <= 0 || h <= 0) return;
    this.x.fillStyle = col;
    const fx = this.flip ? this.flip - x - w : x;
    this.x.fillRect(Math.floor(fx + this.ox), Math.floor(y + this.oy), Math.floor(w), Math.floor(h));
  }
  hline(x0: number, x1: number, y: number, col: string) {
    this.r(Math.min(x0, x1), y, Math.abs(x1 - x0) + 1, 1, col);
  }
  vline(x: number, y0: number, y1: number, col: string) {
    this.r(x, Math.min(y0, y1), 1, Math.abs(y1 - y0) + 1, col);
  }
  line(x0: number, y0: number, x1: number, y1: number, col: string) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.px(x0, y0, col);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  ellipse(cx: number, cy: number, rx: number, ry: number, col: string) {
    for (let y = -ry; y <= ry; y++) {
      const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry + 0.0001))));
      this.r(cx - w, cy + y, w * 2 + 1, 1, col);
    }
  }
  circle(cx: number, cy: number, r: number, col: string) {
    this.ellipse(cx, cy, r, r, col);
  }
  /** 문자열 그리드 그리기. '.'/' ' = 투명 */
  grid(rows: string[], pal: Record<string, string>, x = 0, y = 0) {
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        const ch = row[i];
        if (ch === '.' || ch === ' ') continue;
        const col = pal[ch];
        if (col) this.px(x + i, y + j, col);
      }
    });
  }
  /** 디더링된 세로 그라디언트 (레트로 하늘) */
  vgrad(x: number, y: number, w: number, h: number, stops: string[]) {
    const n = stops.length - 1;
    for (let j = 0; j < h; j++) {
      const t = (j / Math.max(1, h - 1)) * n;
      const i = Math.min(n - 1, Math.floor(t));
      const f = t - i;
      for (let k = 0; k < w; k++) {
        const col = f > bayer(x + k, y + j) ? stops[i + 1] : stops[i];
        this.px(x + k, y + j, col);
      }
    }
  }
  /** 디더링 채우기: 비율 t 만큼 col2 섞기 */
  dither(x: number, y: number, w: number, h: number, c1: string, c2: string, t: number) {
    for (let j = 0; j < h; j++)
      for (let k = 0; k < w; k++) this.px(x + k, y + j, t > bayer(x + k, y + j) ? c2 : c1);
  }
}

/** 불투명 픽셀 주변 투명 픽셀에 1px 외곽선 */
export function outline(c: HTMLCanvasElement, color = OUT, alphaThreshold = 10) {
  const ctx = c.getContext('2d')!;
  const img = ctx.getImageData(0, 0, c.width, c.height);
  const d = img.data, w = c.width, h = c.height;
  const solid = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) solid[i] = d[i * 4 + 3] > alphaThreshold ? 1 : 0;
  const [r, g, b] = hexToRgb(color);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (solid[i]) continue;
      if ((x > 0 && solid[i - 1]) || (x < w - 1 && solid[i + 1]) || (y > 0 && solid[i - w]) || (y < h - 1 && solid[i + w])) {
        d[i * 4] = r; d[i * 4 + 1] = g; d[i * 4 + 2] = b; d[i * 4 + 3] = 255;
      }
    }
  ctx.putImageData(img, 0, 0);
}

/** 캔버스를 프레임 단위 텍스처로 등록 */
export function addSheet(scene: Phaser.Scene, key: string, c: HTMLCanvasElement, fw: number, fh: number) {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.addCanvas(key, c)!;
  const cols = Math.floor(c.width / fw), rows = Math.floor(c.height / fh);
  let n = 0;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) tex.add(n++, 0, i * fw, j * fh, fw, fh);
  return tex;
}
export function addTex(scene: Phaser.Scene, key: string, c: HTMLCanvasElement) {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  return scene.textures.addCanvas(key, c)!;
}

/** 부드러운 원형 빛 텍스처 (조명용) */
export function ensureLightTex(scene: Phaser.Scene) {
  if (scene.textures.exists('light')) return;
  const S = 128;
  const { c, x } = makeCanvas(S, S);
  const g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, S, S);
  scene.textures.addCanvas('light', c);
  // 작은 픽셀 점 / 원
  const d = makeCanvas(4, 4);
  d.x.fillStyle = '#fff';
  d.x.fillRect(0, 0, 4, 4);
  scene.textures.addCanvas('px4', d.c);
  const s = makeCanvas(2, 2);
  s.x.fillStyle = '#fff';
  s.x.fillRect(0, 0, 2, 2);
  scene.textures.addCanvas('px2', s.c);
  const o = makeCanvas(1, 1);
  o.x.fillStyle = '#fff';
  o.x.fillRect(0, 0, 1, 1);
  scene.textures.addCanvas('px1', o.c);
}
