// 지형(바닥) 페인터: 맵 문자 그리드 → 큰 캔버스 1장 + 애니메이션 물 프레임 4장
import { bayer, makeCanvas, rng, shade } from './pixel';

export const TILE = 16;

/** 지형 문자 정의 */
export const WATER = new Set(['W', 'P', 'V', 'N']);
export const SOLID = new Set(['X', 'Z', 'W', 'V', 'N', 'P']);

const colorCache = new Map<string, number>();
function col32(hex: string) {
  let v = colorCache.get(hex);
  if (v === undefined) {
    const n = parseInt(hex.slice(1), 16);
    v = (255 << 24) | ((n & 255) << 16) | (n & 0xff00) | ((n >> 16) & 255);
    v = v >>> 0;
    colorCache.set(hex, v);
  }
  return v;
}

class Buf {
  u32: Uint32Array;
  constructor(public img: ImageData) {
    this.u32 = new Uint32Array(img.data.buffer);
  }
  get w() { return this.img.width; }
  get h() { return this.img.height; }
  px(x: number, y: number, hex: string) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.u32[y * this.w + x] = col32(hex);
  }
  r(x: number, y: number, w: number, h: number, hex: string) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, hex);
  }
  clear(x: number, y: number) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.u32[y * this.w + x] = 0;
  }
}

export interface GroundOpts {
  wall?: string; // 벽지 색
  wallTop?: string;
  seed?: number;
  night?: boolean;
}

type Grid = string[];

function at(g: Grid, x: number, y: number) {
  if (y < 0 || y >= g.length || x < 0 || x >= g[0].length) return '';
  return g[y][x];
}

function paintTile(b: Buf, g: Grid, tx: number, ty: number, t: string, R: () => number, o: GroundOpts) {
  const X = tx * TILE, Y = ty * TILE;
  const noise = (base: string, cols: [string, number][]) => {
    b.r(X, Y, TILE, TILE, base);
    for (const [c, n] of cols) for (let i = 0; i < n; i++) b.px(X + ((R() * TILE) | 0), Y + ((R() * TILE) | 0), c);
  };
  const planks = (base: string, alt: string, line: string, h = 4, vertical = false) => {
    for (let j = 0; j < TILE; j += h) {
      const c = ((ty * 4 + j / h) % 2 === 0) ? base : alt;
      if (!vertical) {
        b.r(X, Y + j, TILE, h, c);
        b.r(X, Y + j + h - 1, TILE, 1, line);
        const seam = ((tx * 7 + ty * 3 + j) * 13) % 16;
        b.r(X + seam, Y + j, 1, h - 1, line);
        b.px(X + ((seam + 3) % 16), Y + j + 1, shade(c, 0.12));
      } else {
        b.r(X + j, Y, h, TILE, c);
        b.r(X + j + h - 1, Y, 1, TILE, line);
        const seam = ((tx * 5 + ty * 11 + j) * 7) % 16;
        b.r(X + j, Y + seam, h - 1, 1, line);
      }
    }
  };
  const tiles = (base: string, grout: string, s = 8, shine?: string) => {
    b.r(X, Y, TILE, TILE, base);
    for (let i = 0; i < TILE; i += s) {
      b.r(X + i, Y, 1, TILE, grout);
      b.r(X, Y + i, TILE, 1, grout);
    }
    if (shine) for (let i = 0; i < TILE; i += s) b.px(X + i + 2, Y + i + 2, shine);
  };
  switch (t) {
    case 'G': {
      noise('#79c35f', [['#64ad51', 14], ['#96d872', 8]]);
      for (let i = 0; i < 5; i++) {
        const x = X + ((R() * 15) | 0), y = Y + ((R() * 14) | 0);
        b.px(x, y, '#5a9f4b'); b.px(x, y + 1, '#5a9f4b'); b.px(x + 1, y, '#a6e07d');
      }
      if (R() < 0.08) {
        const fc = ['#ff8fb1', '#fff6e0', '#ffd75e', '#ff6f5e'][(R() * 4) | 0];
        const x = X + 4 + ((R() * 8) | 0), y = Y + 4 + ((R() * 8) | 0);
        b.px(x, y - 1, fc); b.px(x - 1, y, fc); b.px(x + 1, y, fc); b.px(x, y + 1, fc); b.px(x, y, '#ffe9a6');
      }
      break;
    }
    case 'J':
      noise('#4e8d4c', [['#3f7a42', 18], ['#6aa95a', 10], ['#87bd6a', 3]]);
      break;
    case 'S':
      noise('#f3d8a1', [['#e3c387', 14], ['#fbe9c6', 8]]);
      if (R() < 0.05) { const x = X + 5 + ((R() * 6) | 0), y = Y + 5 + ((R() * 6) | 0); b.r(x, y, 2, 1, '#fff2f0'); b.px(x, y + 1, '#f0b8a8'); }
      break;
    case 'D': planks('#c4895a', '#b87d4f', '#8c5636'); break;
    case 'F': planks('#a8693f', '#9c6039', '#6f4027'); break;
    case 'H': planks('#e6cb9f', '#dcbf92', '#c4a378', 4); break;
    case 'Y': planks('#5c3b2f', '#53352b', '#3a241e'); break;
    case 'T': tiles('#ebe7df', '#d4cec3', 8, '#f8f6f1'); break;
    case 'M': {
      b.r(X, Y, TILE, TILE, '#efe5d3');
      for (let i = 0; i < 3; i++) { let x = X + R() * 16, y = Y + R() * 16; for (let k = 0; k < 6; k++) { b.px(x | 0, y | 0, '#dccdb3'); x += R() * 2 - 0.5; y += R() * 2 - 0.5; } }
      b.r(X, Y, TILE, 1, '#d9ccb4'); b.r(X, Y, 1, TILE, '#d9ccb4');
      break;
    }
    case 'C': {
      b.r(X, Y, TILE, TILE, '#a3343f');
      for (let i = 0; i < 4; i++) { b.px(X + 8, Y + 6 + i, '#d6a24a'); b.px(X + 6 + i, Y + 8, '#d6a24a'); }
      b.px(X + 8, Y + 8, '#f3d27a');
      b.px(X, Y, '#8d2b35'); b.px(X + 15, Y + 15, '#8d2b35');
      break;
    }
    case 'B': {
      b.r(X, Y, TILE, TILE, '#3f5591');
      b.px(X + 4, Y + 4, '#7f97d6'); b.px(X + 12, Y + 12, '#7f97d6'); b.px(X + 12, Y + 4, '#5a71b3'); b.px(X + 4, Y + 12, '#5a71b3');
      break;
    }
    case 'R':
      noise('#56545f', [['#4a4853', 20], ['#64626e', 12]]);
      break;
    case 'K': {
      b.r(X, Y, TILE, TILE, '#d2c6af');
      for (let j = 0; j < TILE; j += 4) {
        b.r(X, Y + j, TILE, 1, '#b5a88f');
        const off = ((j / 4 + ty) % 2) * 4;
        for (let i = off; i < TILE; i += 8) b.r(X + i, Y + j, 1, 4, '#b5a88f');
      }
      break;
    }
    case 'E':
      noise('#c99b66', [['#b88655', 16], ['#d9b07c', 10], ['#a87a4c', 3]]);
      break;
    case 'O': {
      noise('#b88a5c', [['#a77a4f', 14], ['#c9a072', 8]]);
      if (R() < 0.5) { const x = X + ((R() * 12) | 0), y = Y + ((R() * 13) | 0); b.r(x, y, 4, 2, '#a5503a'); b.r(x, y + 2, 4, 1, '#7d3a2b'); }
      break;
    }
    case 'Q': tiles('#e6f2f3', '#c3d9dd', 8, '#ffffff'); break;
    case 'U': tiles('#3d4050', '#2f313d', 8); break;
    case 'L': tiles('#f4ede2', '#e2d6c4', 16); break; // 밝은 카페 바닥
    case 'X': {
      const below = at(g, tx, ty + 1);
      const wall = o.wall || '#efe3cf';
      if (below !== 'X' && below !== 'Z') {
        b.r(X, Y, TILE, TILE, wall);
        for (let i = 0; i < TILE; i += 4) b.r(X + i, Y, 1, TILE - 3, shade(wall, -0.05));
        b.r(X, Y, TILE, 1, shade(wall, 0.15));
        b.r(X, Y + TILE - 3, TILE, 3, shade(wall, -0.3));
        b.r(X, Y + TILE - 3, TILE, 1, shade(wall, -0.15));
      } else {
        b.r(X, Y, TILE, TILE, o.wallTop || '#4a3a4e');
        if (at(g, tx, ty + 2) !== 'X' && at(g, tx, ty + 2) !== 'Z' && below === 'X') {
          b.r(X, Y + TILE - 2, TILE, 2, shade(o.wallTop || '#4a3a4e', 0.2));
        }
      }
      break;
    }
    case 'Z':
      for (let j = 0; j < TILE; j++) for (let i = 0; i < TILE; i++) b.clear(X + i, Y + j);
      break;
    default:
      if (WATER.has(t)) {
        for (let j = 0; j < TILE; j++) for (let i = 0; i < TILE; i++) b.clear(X + i, Y + j);
      } else noise('#ff00ff', []);
  }
}

/** 경계 장식: 잔디 끝단, 젖은 모래 등 */
function paintEdges(b: Buf, g: Grid, R: () => number) {
  const H = g.length, W = g[0].length;
  for (let ty = 0; ty < H; ty++)
    for (let tx = 0; tx < W; tx++) {
      const t = g[ty][tx];
      const X = tx * TILE, Y = ty * TILE;
      if (t === 'G' || t === 'J') {
        const gc = t === 'G' ? '#79c35f' : '#4e8d4c';
        const gd = t === 'G' ? '#5a9f4b' : '#3a6e3c';
        const dirs: [number, number][] = [[0, 1], [0, -1], [1, 0], [-1, 0]];
        for (const [dx, dy] of dirs) {
          const n = at(g, tx + dx, ty + dy);
          if (!n || n === t || n === 'G' || n === 'J' || WATER.has(n) || n === 'X' || n === 'Z') continue;
          for (let i = 0; i < TILE; i++) {
            const len = 1 + ((R() * 3) | 0);
            for (let k = 0; k < len; k++) {
              const px = dx === 0 ? X + i : dx > 0 ? X + TILE + k : X - 1 - k;
              const py = dy === 0 ? Y + i : dy > 0 ? Y + TILE + k : Y - 1 - k;
              b.px(px, py, k === len - 1 ? gd : gc);
            }
          }
        }
      }
      if (t === 'S') {
        for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as [number, number][]) {
          const n = at(g, tx + dx, ty + dy);
          if (n !== 'W') continue;
          for (let i = 0; i < TILE; i++)
            for (let k = 0; k < 4; k++) {
              if (k === 3 && R() < 0.5) continue;
              const px = dx === 0 ? X + i : dx > 0 ? X + TILE - 1 - k : X + k;
              const py = dy === 0 ? Y + i : dy > 0 ? Y + TILE - 1 - k : Y + k;
              b.px(px, py, k < 2 ? '#d9b97f' : '#e6c98f');
            }
        }
      }
      // 물가 테두리 (수영장/수로 벽)
      if (!WATER.has(t) && t !== 'Z') {
        const n = at(g, tx, ty + 1);
        if (n === 'P') b.r(X, Y + TILE - 2, TILE, 2, '#b9d3d8');
        if (n === 'N' || n === 'V') b.r(X, Y + TILE - 2, TILE, 2, '#8c7a5e');
      }
    }
}

/** 물 프레임: 거리장(얕은 물) + 반짝임 + 거품 */
function paintWater(img: ImageData, g: Grid, frame: number, seed: number) {
  const b = new Buf(img);
  const H = g.length, W = g[0].length;
  const PW = W * TILE, PH = H * TILE;
  // 픽셀 단위 땅 거리 (최대 6)
  const land = (x: number, y: number) => {
    const t = at(g, Math.floor(x / TILE), Math.floor(y / TILE));
    return t !== '' && !WATER.has(t);
  };
  const ph = (frame / 4) * Math.PI * 2;
  for (let ty = 0; ty < H; ty++)
    for (let tx = 0; tx < W; tx++) {
      const t = g[ty][tx];
      if (!WATER.has(t)) continue;
      // 이웃 땅 방향 체크 (타일 단위)
      const nU = land(tx * TILE, ty * TILE - 1), nD = land(tx * TILE, ty * TILE + TILE);
      const nL = land(tx * TILE - 1, ty * TILE), nR = land(tx * TILE + TILE, ty * TILE);
      for (let j = 0; j < TILE; j++)
        for (let i = 0; i < TILE; i++) {
          const x = tx * TILE + i, y = ty * TILE + j;
          let d = 99;
          if (nU) d = Math.min(d, j);
          if (nD) d = Math.min(d, TILE - 1 - j);
          if (nL) d = Math.min(d, i);
          if (nR) d = Math.min(d, TILE - 1 - i);
          let c: string;
          if (t === 'W') {
            const deep = Math.min(1, (y / PH) * 0.6 + 0.2);
            c = deep > 0.55 ? '#1f86b0' : '#2a9fc6';
            if (bayer(x, y) < (deep - 0.45) * 2 && deep > 0.45 && deep < 0.65) c = '#1f86b0';
            if (d < 7) c = d < 4 ? '#5cc9d8' : '#43b6d0';
            const w = Math.sin(x * 0.32 + Math.sin(y * 0.15 + seed) * 2.2 + ph) + Math.sin(y * 0.9 + x * 0.05 - ph * 0.5);
            if (w > 1.62) c = '#9fe6ef';
            else if (w > 1.45) c = '#62c7dc';
            if (d <= 1 + ((Math.sin(x * 0.7 + ph * 2) + 1) * 0.9 | 0)) c = '#f4fbff';
          } else if (t === 'P') {
            c = '#45c4e4';
            if (nU && j < 3) c = '#2899c4';
            const v = Math.abs(Math.sin(x * 0.38 + ph * 0.5 + Math.sin(y * 0.2)) + Math.sin(y * 0.42 - ph * 0.5 + x * 0.12));
            if (v < 0.12) c = '#a6eef8';
            else if (v < 0.25) c = '#73dcf0';
          } else if (t === 'V') {
            c = '#6f7357';
            if (d < 3) c = '#5d6049';
            const w = Math.sin(x * 0.22 + ph + Math.sin(y * 0.3) * 1.5) + Math.sin(y * 0.7 - ph * 0.5);
            if (w > 1.55) c = '#a8a77d';
            else if (w > 1.3) c = '#868763';
          } else {
            c = '#3d8a6e';
            if (d < 3) c = '#2e6f58';
            const w = Math.sin(x * 0.28 + ph + Math.sin(y * 0.25) * 1.5) + Math.sin(y * 0.8 - ph * 0.5);
            if (w > 1.6) c = '#8fd3ad';
            else if (w > 1.35) c = '#5aa98a';
          }
          b.px(x, y, c);
        }
    }
}

export interface GroundResult {
  ground: HTMLCanvasElement;
  water: HTMLCanvasElement[] | null;
}

export function paintGround(g: Grid, o: GroundOpts = {}): GroundResult {
  const H = g.length, W = g[0].length;
  const { c, x } = makeCanvas(W * TILE, H * TILE);
  const img = x.createImageData(W * TILE, H * TILE);
  const b = new Buf(img);
  const R = rng(o.seed ?? 7);
  let hasWater = false;
  for (let ty = 0; ty < H; ty++)
    for (let tx = 0; tx < W; tx++) {
      if (WATER.has(g[ty][tx])) hasWater = true;
      paintTile(b, g, tx, ty, g[ty][tx], R, o);
    }
  paintEdges(b, g, R);
  // 물 타일은 투명하게 유지 (가장자리 장식이 덮었으면 다시 비움 X — 물 위로 살짝 덮이는게 자연스러움)
  x.putImageData(img, 0, 0);
  let water: HTMLCanvasElement[] | null = null;
  if (hasWater) {
    water = [];
    for (let f = 0; f < 4; f++) {
      const w = makeCanvas(W * TILE, H * TILE);
      const wi = w.x.createImageData(W * TILE, H * TILE);
      paintWater(wi, g, f, o.seed ?? 3);
      w.x.putImageData(wi, 0, 0);
      water.push(w.c);
    }
  }
  return { ground: c, water };
}
