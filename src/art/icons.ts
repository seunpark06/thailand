// 아이템 아이콘 (16x16) — items.json 의 shape/c/c2 로 그림
import Phaser from 'phaser';
import { makeCanvas, P, shade, outline, addTex, OUT } from './pixel';

type Draw = (p: P, c: string, c2: string) => void;

const ELE = ['..aaaa....', '.aaaaaa...', 'aabaaaaaa.', 'aaaaaaaaaa', 'a.aaaaaaaa', 'a.aaaaaaaa', 'a.aa..aa..', '..aa..aa..'];

export const SHAPES: Record<string, Draw> = {
  book: (p, c) => { p.r(3, 1, 10, 14, c); p.r(3, 1, 10, 1, shade(c, 0.3)); p.r(12, 1, 1, 14, shade(c, -0.3)); p.circle(8, 7, 2, '#f2c14e'); p.r(5, 11, 6, 1, '#f2c14e'); },
  paper: (p, c) => { p.r(3, 1, 10, 14, '#fbf7ef'); p.r(3, 1, 10, 3, c); for (let y = 6; y < 14; y += 2) p.r(5, y, 6, 1, '#c8c0b0'); },
  ticket: (p, c) => { p.r(1, 4, 14, 8, '#fbf7ef'); p.r(1, 4, 4, 8, c); for (let y = 5; y < 12; y += 2) p.px(5, y, '#c8c0b0'); p.r(7, 6, 6, 1, '#8a8a9a'); p.r(7, 8, 4, 1, '#8a8a9a'); p.px(12, 10, c); },
  notes: (p, c) => { p.r(1, 4, 14, 8, shade(c, -0.15)); p.r(2, 3, 14, 8, c); p.circle(9, 7, 2, shade(c, 0.35)); p.r(3, 4, 2, 6, shade(c, -0.25)); },
  card: (p, c) => { p.r(1, 3, 14, 10, c); p.r(1, 3, 14, 1, shade(c, 0.3)); p.r(3, 6, 3, 3, '#f2c14e'); p.r(3, 10, 8, 1, shade(c, 0.4)); },
  tube: (p, c) => { p.r(5, 1, 6, 3, '#fbf7ef'); p.r(4, 4, 8, 11, c); p.r(4, 4, 8, 1, shade(c, 0.3)); p.r(6, 7, 4, 4, '#fbf7ef'); p.px(7, 8, '#ff9a3a'); },
  spray: (p, c) => { p.r(6, 0, 3, 3, '#3a3346'); p.r(4, 3, 8, 12, c); p.r(4, 3, 8, 1, shade(c, 0.3)); p.r(5, 7, 6, 4, '#fbf7ef'); p.r(11, 3, 1, 12, shade(c, -0.3)); },
  swimsuit: (p, c, c2) => { p.r(5, 1, 1, 4, c); p.r(10, 1, 1, 4, c); p.r(4, 4, 8, 6, c); p.r(5, 10, 6, 3, c); p.r(6, 13, 4, 1, c); p.r(4, 6, 8, 1, c2 || '#fff'); },
  glasses: (p, c) => { p.r(1, 6, 14, 1, '#3a3346'); p.r(1, 6, 6, 5, c); p.r(9, 6, 6, 5, c); p.px(2, 7, '#ffffff'); p.px(10, 7, '#ffffff'); },
  hat: (p, c, c2) => { p.ellipse(8, 10, 7, 3, c); p.r(4, 4, 8, 6, c); p.r(4, 8, 8, 2, c2 || '#e8453a'); p.px(5, 5, shade(c, 0.3)); },
  battery: (p, c) => { p.r(3, 2, 10, 13, c); p.r(3, 2, 10, 1, shade(c, 0.3)); p.r(5, 5, 6, 3, '#7cf07c'); p.r(7, 0, 2, 2, '#3a3346'); },
  pouch: (p, c) => { p.r(2, 3, 12, 11, c); p.r(2, 3, 12, 2, '#3a3346'); p.r(4, 6, 8, 6, shade(c, 0.35)); p.px(13, 2, '#3a3346'); },
  sandals: (p, c) => { p.ellipse(5, 8, 3, 6, c); p.ellipse(11, 8, 3, 6, c); p.line(4, 5, 5, 8, '#fbf7ef'); p.line(6, 5, 5, 8, '#fbf7ef'); p.line(10, 5, 11, 8, '#fbf7ef'); p.line(12, 5, 11, 8, '#fbf7ef'); },
  towel: (p, c) => { p.r(2, 4, 12, 8, c); p.circle(3, 8, 3, shade(c, -0.15)); p.r(5, 4, 1, 8, '#fbf7ef'); p.r(9, 4, 1, 8, '#fbf7ef'); },
  charger: (p, c) => { p.r(4, 2, 8, 7, c); p.r(5, 0, 2, 2, '#9aa2b0'); p.r(9, 0, 2, 2, '#9aa2b0'); p.line(8, 9, 8, 13, '#3a3346'); p.line(8, 13, 13, 15, '#3a3346'); },
  umbrella: (p, c) => { p.ellipse(8, 6, 7, 5, c); p.r(1, 6, 15, 2, 'rgba(0,0,0,0)' as string); p.r(1, 6, 14, 1, shade(c, -0.3)); p.r(8, 6, 1, 8, '#3a3346'); p.px(7, 14, '#3a3346'); },
  goggles: (p, c) => { p.r(1, 7, 14, 2, c); p.ellipse(5, 8, 3, 3, '#3a3346'); p.ellipse(11, 8, 3, 3, '#3a3346'); p.ellipse(5, 8, 2, 2, '#7fd0ef'); p.ellipse(11, 8, 2, 2, '#7fd0ef'); },
  duck: (p) => { p.ellipse(8, 11, 6, 4, '#ffd23a'); p.circle(10, 6, 3, '#ffd23a'); p.r(13, 6, 2, 1, '#ff8a3a'); p.px(10, 5, '#3a3346'); p.px(5, 9, '#ffe98a'); },
  ball: (p) => { p.circle(8, 8, 6, '#ffffff'); p.r(2, 6, 13, 2, '#e8453a'); p.r(7, 2, 2, 13, '#3a86e0'); p.r(3, 10, 11, 1, '#ffd23a'); p.px(6, 4, '#ffffff'); },
  flamingo: (p) => { p.ellipse(7, 11, 6, 3, '#ff8fb1'); p.r(11, 3, 2, 8, '#ff8fb1'); p.r(11, 2, 4, 2, '#ff8fb1'); p.px(15, 3, '#3a3346'); p.px(4, 10, '#ffc0d4'); },
  ring: (p, c) => { p.circle(8, 8, 7, c); p.circle(8, 8, 3, 'rgba(0,0,0,0)' as string); p.x.clearRect(p.ox + 6, p.oy + 6, 5, 5); p.r(1, 7, 3, 2, '#ffffff'); p.r(12, 7, 3, 2, '#ffffff'); p.r(7, 1, 2, 3, '#ffffff'); p.r(7, 12, 2, 3, '#ffffff'); },
  bowl: (p, c, c2) => { p.ellipse(8, 9, 7, 3, c2 || '#f5a742'); p.px(5, 8, shade(c2 || '#f5a742', 0.35)); p.px(10, 8, '#7cc56a'); p.px(8, 7, '#e85a3a'); p.r(2, 10, 13, 3, c); p.r(4, 13, 9, 1, shade(c, -0.3)); },
  plate: (p, c, c2) => { p.ellipse(8, 11, 7, 3, '#ffffff'); p.ellipse(6, 9, 4, 3, '#fbf3dc'); p.ellipse(11, 9, 4, 2, c || '#ffc43a'); p.px(10, 8, shade(c || '#ffc43a', 0.4)); p.px(5, 7, c2 || '#3a3346'); },
  skewer: (p, c) => { p.line(2, 14, 14, 2, '#d8b88a'); for (let i = 0; i < 3; i++) { p.circle(5 + i * 3, 11 - i * 3, 2, c); p.px(5 + i * 3, 10 - i * 3, shade(c, 0.4)); } },
  cup: (p, c) => { p.r(4, 4, 8, 11, '#e6f4f8'); p.r(5, 6, 6, 9, c); p.r(4, 3, 8, 1, '#ffffff'); p.r(9, 0, 1, 4, '#ff6f8e'); p.px(6, 7, shade(c, 0.4)); },
  coconut: (p) => { p.circle(8, 9, 6, '#6fb35a'); p.circle(8, 8, 4, '#8ed06a'); p.ellipse(8, 5, 3, 1, '#fbf7ef'); p.r(10, 0, 1, 5, '#ff6f8e'); },
  roti: (p, c) => { p.ellipse(8, 9, 7, 4, '#e8c07a'); p.ellipse(8, 8, 6, 3, '#f4d898'); p.px(6, 7, c || '#fff6c2'); p.px(9, 8, c || '#fff6c2'); p.line(4, 9, 11, 7, '#c08a4a'); },
  pants: (p, c) => { p.r(3, 2, 10, 4, c); p.r(3, 6, 4, 9, c); p.r(9, 6, 4, 9, c); for (let i = 0; i < 3; i++) { p.px(5, 4 + i * 4, '#ffd36a'); p.px(10, 8 + i * 2, '#ffd36a'); } p.r(3, 2, 10, 1, shade(c, 0.4)); },
  bag: (p, c) => { p.r(2, 6, 12, 9, c); p.r(2, 6, 12, 1, shade(c, 0.3)); p.line(5, 6, 5, 2, '#3a3346'); p.line(11, 6, 11, 2, '#3a3346'); p.r(5, 2, 7, 1, '#3a3346'); p.px(8, 10, '#ffd36a'); },
  inhaler: (p, c) => { p.r(6, 2, 4, 12, c); p.r(6, 2, 4, 3, '#fbf7ef'); p.r(6, 8, 4, 2, '#fbf7ef'); p.px(7, 3, '#ffffff'); },
  elephant: (p, c) => { p.grid(ELE, { a: c, b: '#3a3346' }, 3, 5); p.r(7, 0, 1, 5, '#f2c14e'); p.circle(7, 1, 1, '#f2c14e'); },
  doll: (p, c) => { p.grid(ELE, { a: c, b: '#3a3346' }, 3, 6); p.circle(5, 6, 2, shade(c, 0.2)); p.px(12, 9, '#ff8fb1'); },
  wallet: (p, c) => { p.r(2, 4, 12, 9, c); p.r(2, 4, 12, 2, shade(c, 0.3)); p.r(10, 7, 4, 3, shade(c, -0.25)); p.px(11, 8, '#f2c14e'); },
  toastie: (p) => { p.r(2, 5, 12, 8, '#e8b46a'); p.r(2, 5, 12, 2, '#f8d48a'); p.r(2, 9, 12, 1, '#ffe36a'); p.r(2, 10, 12, 1, '#ff9aa8'); p.r(2, 12, 12, 1, '#b88040'); },
  noodle: (p, c) => { p.r(4, 4, 8, 11, c); p.r(3, 3, 10, 2, '#fbf7ef'); p.r(5, 8, 6, 3, '#fbf7ef'); p.px(7, 9, '#e85a3a'); },
  scarf: (p, c, c2) => { p.r(3, 2, 10, 10, c); for (let y = 3; y < 12; y += 3) p.r(3, y, 10, 1, c2 || '#f2c14e'); p.r(4, 12, 1, 3, c); p.r(7, 12, 1, 3, c); p.r(10, 12, 1, 3, c); },
  box: (p, c, c2) => { p.r(2, 5, 12, 10, c); p.r(2, 5, 12, 2, shade(c, 0.3)); p.r(7, 5, 2, 10, c2 || '#ffd36a'); p.r(5, 3, 2, 2, c2 || '#ffd36a'); p.r(9, 3, 2, 2, c2 || '#ffd36a'); },
  jar: (p, c) => { p.r(4, 3, 8, 2, '#c8a87a'); p.r(3, 5, 10, 10, c); p.r(4, 6, 2, 7, shade(c, 0.4)); p.r(6, 9, 4, 3, '#fbf7ef'); },
  ornament: (p, c) => { p.circle(8, 9, 5, c); p.px(6, 7, '#ffffff'); p.r(7, 2, 2, 2, '#f2c14e'); p.r(2, 9, 12, 1, '#f2c14e'); },
  shirt: (p, c) => { p.r(4, 3, 8, 11, c); p.r(1, 3, 3, 4, c); p.r(12, 3, 3, 4, c); p.r(6, 3, 4, 1, shade(c, -0.3)); p.grid(ELE, { a: '#fbf7ef', b: c }, 3, 6); },
  cocktail: (p, c) => { p.line(2, 3, 8, 9, '#cfe8f0'); p.line(14, 3, 8, 9, '#cfe8f0'); p.r(4, 4, 9, 2, c); p.r(6, 6, 5, 2, c); p.r(8, 9, 1, 4, '#cfe8f0'); p.r(5, 13, 7, 1, '#cfe8f0'); p.circle(12, 3, 1, '#ff6f8e'); },
  camera: (p) => { p.r(2, 5, 12, 9, '#3b3550'); p.r(5, 3, 4, 2, '#3b3550'); p.circle(8, 9, 3, '#7fd0ef'); p.px(7, 8, '#e6f9ff'); p.px(12, 6, '#ffd36a'); },
  heart: (p, c) => { p.grid(['.aa.aa.', 'abaaaaa', 'aaaaaaa', '.aaaaa.', '..aaa..', '...a...'], { a: c, b: '#ffffff' }, 4, 5); },
  flower: (p, c) => { for (const [x, y] of [[8, 4], [4, 8], [12, 8], [8, 12], [5, 5], [11, 5]]) p.circle(x, y, 2, c); p.circle(8, 8, 2, '#ffe36a'); },
  shell: (p, c) => { p.ellipse(8, 9, 6, 5, c); for (let i = -2; i <= 2; i++) p.line(8, 14, 8 + i * 3, 5, shade(c, -0.2)); },
  star: (p, c) => { p.grid(['...a...', '...a...', '.aaaaa.', 'aaabaaa', '.aaaaa.', '.aa.aa.', 'a.....a'], { a: c, b: '#ffffff' }, 4, 4); },
};

export function iconKey(shape: string, c = '', c2 = '') {
  return `ico_${shape}_${c}_${c2}`.replace(/#/g, '');
}

const iconCanvases = new Map<string, HTMLCanvasElement>();

export function iconCanvas(shape: string, c = '#e86fa6', c2 = '') {
  const k = iconKey(shape, c, c2);
  let cv = iconCanvases.get(k);
  if (cv) return cv;
  const { c: canvas, x } = makeCanvas(18, 18);
  const p = new P(x, 1, 1);
  (SHAPES[shape] || SHAPES.star)(p, c, c2);
  outline(canvas, OUT);
  iconCanvases.set(k, canvas);
  return canvas;
}

export function ensureIcon(scene: Phaser.Scene, shape: string, c = '#e86fa6', c2 = '') {
  const k = iconKey(shape, c, c2);
  if (!scene.textures.exists(k)) addTex(scene, k, iconCanvas(shape, c, c2));
  return k;
}

/** DOM 용 data URL */
export function iconURL(shape: string, c = '#e86fa6', c2 = '') {
  return iconCanvas(shape, c, c2).toDataURL();
}
