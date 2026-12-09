// 치비 캐릭터 스프라이트 생성기.
// 시트 레이아웃 (프레임 16x24, 8열 x 6행) — 실제 사진 기반 PNG로 교체할 때도 이 배치를 따르면 됩니다.
//  행0: 아래 걷기 0-3 | 행1: 왼쪽 걷기 0-3 | 행2: 오른쪽 걷기 0-3 | 행3: 위 걷기 0-3
//  행4: [0]카메라 들기 [1]셔터 플래시 [2]브이 [3]브이(점프) [4]앉은 뒷모습 [5]눈 깜빡임
//  행5: 수영 아래0-1, 왼쪽2-3, 오른쪽4-5, 위6-7
import Phaser from 'phaser';
import { makeCanvas, P, shade, outline, addSheet, OUT } from './pixel';

export interface Look {
  name?: string;
  skin: string;
  hair: string;
  hairStyle: 'long' | 'bob' | 'pony' | 'short' | 'bun';
  top: string;
  accent: string;
  bottom: string;
  bottomType: 'skirt' | 'shorts' | 'pants';
  shoes: string;
  eyes?: string;
  blush?: string;
  hat?: 'none' | 'sunhat' | 'cap';
  hatColor?: string;
  accessory?: 'camera' | 'bag' | 'none';
  sheet?: string | null;
}

export const FW = 16;
export const FH = 24;
export const COLS = 8;
export const ROWS = 6;

type Mode = 'normal' | 'camera' | 'flash' | 'happy' | 'sit' | 'blink' | 'swim';

interface Ctx {
  p: P;
  L: Look;
  c: Record<string, string>;
}

function colors(L: Look) {
  return {
    skin: L.skin,
    skinS: shade(L.skin, -0.14),
    hair: L.hair,
    hairS: shade(L.hair, -0.28),
    hairL: shade(L.hair, 0.28),
    top: L.top,
    topS: shade(L.top, -0.2),
    acc: L.accent,
    bot: L.bottom,
    botS: shade(L.bottom, -0.22),
    shoe: L.shoes,
    shoeS: shade(L.shoes, -0.35),
    eye: L.eyes || '#2a1f33',
    blush: L.blush || '#f29a9a',
    hat: L.hatColor || '#f3e3b5',
    hatS: shade(L.hatColor || '#f3e3b5', -0.2),
  };
}

function legs(k: Ctx, side: boolean, phase: number, swimClip = false) {
  if (swimClip) return;
  const { p, c, L } = k;
  const legCol = L.bottomType === 'pants' ? c.bot : c.skin;
  const legColS = L.bottomType === 'pants' ? c.botS : c.skinS;
  if (!side) {
    const liftL = phase === 3, liftR = phase === 1;
    p.r(6, 18, 2, liftL ? 2 : 3, legCol);
    p.r(8, 18, 2, liftR ? 2 : 3, legColS);
    p.r(5, liftL ? 20 : 21, 3, 1, c.shoe);
    p.r(5, liftL ? 21 : 22, 3, 1, c.shoeS);
    p.r(8, liftR ? 20 : 21, 3, 1, c.shoe);
    p.r(8, liftR ? 21 : 22, 3, 1, c.shoeS);
  } else {
    if (phase === 0 || phase === 2) {
      p.r(6, 18, 3, 3, legCol);
      p.px(8, 18, legColS); p.px(8, 19, legColS);
      p.r(5, 21, 4, 1, c.shoe);
      p.r(5, 22, 4, 1, c.shoeS);
    } else if (phase === 1) {
      p.r(8, 18, 2, 2, legColS);
      p.r(8, 20, 3, 1, c.shoeS);
      p.r(5, 18, 2, 3, legCol);
      p.r(4, 21, 3, 1, c.shoe);
      p.r(4, 22, 3, 1, c.shoeS);
    } else {
      p.r(5, 18, 2, 2, legColS);
      p.r(4, 20, 3, 1, c.shoeS);
      p.r(8, 18, 2, 3, legCol);
      p.r(8, 21, 3, 1, c.shoe);
      p.r(8, 22, 3, 1, c.shoeS);
    }
  }
}

function bottom(k: Ctx, side: boolean, u: number) {
  const { p, c, L } = k;
  if (!side) {
    if (L.bottomType === 'skirt') {
      p.r(5, 15 + u, 6, 2, c.bot);
      p.r(4, 17 + u, 8, 1, c.botS);
      p.px(7, 16 + u, c.botS);
    } else {
      p.r(5, 15 + u, 6, 2, c.bot);
      p.r(5, 17 + u, 2, 1, c.botS);
      p.r(9, 17 + u, 2, 1, c.botS);
    }
  } else {
    if (L.bottomType === 'skirt') {
      p.r(6, 15 + u, 4, 2, c.bot);
      p.r(5, 17 + u, 6, 1, c.botS);
    } else {
      p.r(6, 15 + u, 4, 2, c.bot);
      p.r(6, 17 + u, 4, 1, c.botS);
    }
  }
}

function headFront(k: Ctx, u: number, mode: Mode) {
  const { p, c, L } = k;
  // 머리 실루엣
  p.r(5, 2 + u, 6, 1, c.hair);
  p.r(4, 3 + u, 8, 1, c.hair);
  p.r(3, 4 + u, 10, 1, c.hair);
  p.r(3, 5 + u, 1, 4, c.hair);
  p.r(12, 5 + u, 1, 4, c.hair);
  // 얼굴
  p.r(4, 5 + u, 8, 5, c.skin);
  p.r(5, 10 + u, 6, 1, c.skin);
  p.px(4, 9 + u, c.skinS);
  p.px(11, 9 + u, c.skinS);
  // 앞머리
  for (const x of [4, 5, 7, 8, 10, 11]) p.px(x, 5 + u, c.hair);
  p.px(4, 6 + u, c.hair);
  p.px(11, 6 + u, c.hair);
  if (L.hairStyle !== 'short') {
    p.px(3, 9 + u, c.hairS);
    p.px(12, 9 + u, c.hairS);
  }
  // 하이라이트
  p.px(5, 3 + u, c.hairL); p.px(6, 3 + u, c.hairL); p.px(4, 4 + u, c.hairL);
  // 눈
  if (mode === 'happy') {
    p.px(5, 7 + u, c.eye); p.px(4, 8 + u, c.eye); p.px(6, 8 + u, c.eye);
    p.px(10, 7 + u, c.eye); p.px(9, 8 + u, c.eye); p.px(11, 8 + u, c.eye);
    p.r(7, 9 + u, 2, 1, '#c65a66');
  } else if (mode === 'blink') {
    p.px(5, 8 + u, c.eye); p.px(10, 8 + u, c.eye);
  } else {
    p.r(5, 7 + u, 1, 2, c.eye);
    p.r(10, 7 + u, 1, 2, c.eye);
    p.px(5, 7 + u, shade(c.eye, 0.35));
    p.px(10, 7 + u, shade(c.eye, 0.35));
  }
  p.px(4, 9 + u, c.blush);
  p.px(11, 9 + u, c.blush);
  if (L.hairStyle === 'bun') {
    p.r(6, 0 + u, 4, 2, c.hair);
    p.px(7, 0 + u, c.hairL);
  }
  hat(k, u, 'front');
}

function headSide(k: Ctx, u: number) {
  const { p, c, L } = k;
  p.r(5, 2 + u, 6, 1, c.hair);
  p.r(4, 3 + u, 8, 1, c.hair);
  p.r(3, 4 + u, 10, 1, c.hair);
  p.r(3, 5 + u, 6, 5, c.skin);
  p.r(4, 10 + u, 5, 1, c.skin);
  p.r(9, 5 + u, 4, 5, c.hair);
  p.r(8, 10 + u, 3, 1, c.hairS);
  p.px(3, 5 + u, c.hair); p.px(4, 5 + u, c.hair); p.px(6, 5 + u, c.hair); p.px(7, 5 + u, c.hair); p.px(8, 5 + u, c.hair);
  p.px(8, 6 + u, c.hair);
  // 귀
  p.px(9, 7 + u, c.skin); p.px(9, 8 + u, c.skinS);
  p.r(4, 7 + u, 1, 2, c.eye);
  p.px(4, 7 + u, shade(c.eye, 0.35));
  p.px(5, 9 + u, c.blush);
  p.px(6, 3 + u, c.hairL); p.px(7, 3 + u, c.hairL); p.px(5, 4 + u, c.hairL);
  if (L.hairStyle === 'pony') {
    p.r(12, 4 + u, 2, 4, c.hair);
    p.px(13, 8 + u, c.hair);
    p.px(12, 4 + u, c.acc);
  }
  if (L.hairStyle === 'bun') {
    p.r(9, 0 + u, 4, 3, c.hair);
    p.px(10, 0 + u, c.hairL);
  }
  hat(k, u, 'side');
}

function headBack(k: Ctx, u: number) {
  const { p, c, L } = k;
  p.r(5, 2 + u, 6, 1, c.hair);
  p.r(4, 3 + u, 8, 1, c.hair);
  p.r(3, 4 + u, 10, 6, c.hair);
  p.r(4, 10 + u, 8, 1, c.hairS);
  p.px(6, 3 + u, c.hairL); p.px(7, 3 + u, c.hairL); p.px(5, 4 + u, c.hairL); p.px(9, 4 + u, c.hairL);
  if (L.hairStyle === 'bob' || L.hairStyle === 'short') p.r(6, 10 + u, 4, 1, c.skinS);
  if (L.hairStyle === 'pony') {
    p.r(7, 8 + u, 2, 5, c.hairS);
    p.r(7, 7 + u, 2, 1, c.acc);
  }
  if (L.hairStyle === 'bun') {
    p.r(6, 0 + u, 4, 3, c.hair);
    p.px(7, 0 + u, c.hairL);
  }
  hat(k, u, 'back');
}

function hat(k: Ctx, u: number, view: 'front' | 'side' | 'back') {
  const { p, c, L } = k;
  if (!L.hat || L.hat === 'none') return;
  if (L.hat === 'sunhat') {
    p.r(1, 4 + u, 14, 1, c.hat);
    p.r(2, 5 + u, 12, 1, c.hatS);
    p.r(4, 1 + u, 8, 3, c.hat);
    p.r(4, 3 + u, 8, 1, c.acc);
    p.px(5, 1 + u, shade(c.hat, 0.3));
  } else {
    p.r(3, 2 + u, 10, 3, c.hat);
    p.px(5, 2 + u, shade(c.hat, 0.3));
    if (view === 'front') p.r(3, 5 + u, 10, 1, c.hatS);
    if (view === 'side') p.r(0, 4 + u, 4, 1, c.hatS);
  }
}

function torso(k: Ctx, side: boolean, back: boolean, u: number, swing: number) {
  const { p, c, L } = k;
  if (!side) {
    p.r(5, 11 + u, 6, 4, c.top);
    p.r(10, 11 + u, 1, 4, c.topS);
    p.r(5, 14 + u, 6, 1, c.topS);
    if (!back) {
      p.px(7, 11 + u, c.acc); p.px(8, 11 + u, c.acc);
      if (L.accessory === 'camera') {
        p.px(6, 11 + u, '#3a3346'); p.px(9, 11 + u, '#3a3346');
        p.r(7, 13 + u, 2, 2, '#3a3346');
        p.px(7, 13 + u, '#9fd7ef');
      }
    }
    if (L.accessory === 'bag') {
      p.px(back ? 9 : 6, 11 + u, '#7a4a32');
      p.r(back ? 4 : 10, 14 + u, 2, 2, '#b8744a');
    }
    // 팔
    p.r(4, 11 + u, 1, 2, c.top);
    p.r(4, 13 + u + (swing > 0 ? 1 : 0), 1, 2, c.skin);
    p.r(11, 11 + u, 1, 2, c.topS);
    p.r(11, 13 + u + (swing < 0 ? 1 : 0), 1, 2, c.skinS);
  } else {
    p.r(6, 11 + u, 4, 4, c.top);
    p.r(9, 11 + u, 1, 4, c.topS);
    p.r(6, 14 + u, 4, 1, c.topS);
    if (L.accessory === 'bag') p.r(9, 13 + u, 2, 2, '#b8744a');
    p.r(7 + swing, 11 + u, 1, 2, c.topS);
    p.r(7 + swing, 13 + u, 1, 2, c.skin);
  }
}

function backHairLayer(k: Ctx, dir: number, u: number) {
  const { p, c, L } = k;
  if (dir === 0) {
    if (L.hairStyle === 'long') { p.r(2, 6 + u, 2, 8, c.hairS); p.r(12, 6 + u, 2, 8, c.hairS); }
    if (L.hairStyle === 'bob') { p.r(2, 5 + u, 2, 5, c.hair); p.r(12, 5 + u, 2, 5, c.hair); }
  } else if (dir === 1) {
    if (L.hairStyle === 'long') p.r(9, 6 + u, 4, 9, c.hairS);
    if (L.hairStyle === 'bob') p.r(9, 5 + u, 4, 6, c.hairS);
  }
}

function frontHairLayer(k: Ctx, dir: number, u: number) {
  const { p, c, L } = k;
  if (dir === 3 && L.hairStyle === 'long') {
    p.r(4, 11 + u, 8, 4, c.hair);
    p.r(5, 15 + u, 6, 1, c.hairS);
    p.px(6, 12 + u, c.hairL);
  }
}

/** 한 프레임 그리기. dir: 0아래 1왼쪽 3위 (오른쪽은 왼쪽을 반전) */
function drawFrame(k: Ctx, dir: number, phase: number, mode: Mode = 'normal') {
  const { p, c } = k;
  const side = dir === 1;
  const back = dir === 3;
  let u = phase === 1 || phase === 3 ? -1 : 0;
  if (mode === 'happy' && phase === 3) u = -1;
  if (mode === 'sit') u = 2;
  const swim = mode === 'swim';
  if (swim) u = 8;
  const swing = phase === 1 ? -1 : phase === 3 ? 1 : 0;

  backHairLayer(k, dir, u);
  if (mode === 'sit') {
    p.r(3, 18, 10, 3, c.bot);
    p.r(3, 20, 10, 1, c.botS);
  } else {
    legs(k, side, mode === 'happy' && phase === 3 ? 0 : phase, swim);
    if (!swim) bottom(k, side, u);
  }
  torso(k, side, back, u, side ? swing : swing);
  if (dir === 0) headFront(k, u, mode);
  else if (dir === 1) headSide(k, u);
  else headBack(k, u);
  frontHairLayer(k, dir, u);

  if (mode === 'camera' || mode === 'flash') {
    p.r(4, 10 + u, 1, 3, c.skin);
    p.r(11, 10 + u, 1, 3, c.skinS);
    p.r(5, 6 + u, 6, 4, '#3b3550');
    p.r(5, 6 + u, 6, 1, '#575070');
    p.r(7, 7 + u, 2, 2, '#7fd0ef');
    p.px(7, 7 + u, '#e6f9ff');
    p.r(9, 5 + u, 2, 1, '#3b3550');
    if (mode === 'flash') {
      p.r(9, 4 + u, 2, 1, '#ffffff');
      p.px(8, 3 + u, '#fff6c2');
      p.px(11, 3 + u, '#fff6c2');
    }
  }
  if (mode === 'happy') {
    p.px(12, 11 + u, c.top);
    p.r(12, 8 + u, 1, 3, c.skin);
    p.px(12, 7 + u, c.skin);
    p.px(13, 7 + u, c.skin);
  }
  if (swim) {
    k.p.x.clearRect(k.p.ox, k.p.oy + 19, FW, FH - 19);
    p.r(4, 18, 8, 1, c.skin);
    if (phase % 2 === 0) { p.px(3, 18, c.skin); p.px(12, 17, c.skin); }
    else { p.px(3, 17, c.skin); p.px(12, 18, c.skin); }
  }
}

export function buildCharacterCanvas(L: Look) {
  const { c: cv, x } = makeCanvas(FW * COLS, FH * ROWS);
  const col = colors(L);
  const at = (i: number, j: number, flip = false) => {
    const p = new P(x, i * FW, j * FH, flip ? FW : 0);
    return { p, L, c: col } as Ctx;
  };
  const dirs: [number, number, boolean][] = [
    [0, 0, false],
    [1, 1, false],
    [2, 1, true],
    [3, 3, false],
  ];
  for (const [row, dir, flip] of dirs) for (let f = 0; f < 4; f++) drawFrame(at(f, row, flip), dir, f);
  drawFrame(at(0, 4), 0, 0, 'camera');
  drawFrame(at(1, 4), 0, 0, 'flash');
  drawFrame(at(2, 4), 0, 0, 'happy');
  drawFrame(at(3, 4), 0, 3, 'happy');
  drawFrame(at(4, 4), 3, 0, 'sit');
  drawFrame(at(5, 4), 0, 0, 'blink');
  drawFrame(at(6, 4), 1, 0, 'normal');
  drawFrame(at(7, 4), 1, 0, 'normal');
  const swimDirs: [number, number, boolean][] = [
    [0, 0, false],
    [2, 1, false],
    [4, 1, true],
    [6, 3, false],
  ];
  for (const [colI, dir, flip] of swimDirs)
    for (let f = 0; f < 2; f++) drawFrame(at(colI + f, 5, flip), dir, f, 'swim');
  outline(cv, OUT);
  return cv;
}

export const charCanvases: Record<string, HTMLCanvasElement> = {};

/** 텍스처 + 애니메이션 등록. 같은 키에 외부 PNG가 로드되어 있으면 그것을 우선 사용 */
export function registerCharacter(scene: Phaser.Scene, key: string, L: Look) {
  const ext = `${key}__ext`;
  if (scene.textures.exists(ext)) {
    const src = scene.textures.get(ext).getSourceImage() as HTMLImageElement;
    const { c, x } = makeCanvas(FW * COLS, FH * ROWS);
    x.drawImage(src, 0, 0);
    charCanvases[key] = c;
  } else if (!charCanvases[key]) {
    charCanvases[key] = buildCharacterCanvas(L);
  }
  if (!scene.textures.exists(key)) addSheet(scene, key, charCanvases[key], FW, FH);
  const A = scene.anims;
  const mk = (name: string, frames: number[], rate: number, repeat = -1) => {
    const k = `${key}-${name}`;
    if (A.exists(k)) return;
    A.create({ key: k, frames: frames.map((f) => ({ key, frame: f })), frameRate: rate, repeat });
  };
  const names = ['down', 'left', 'right', 'up'];
  names.forEach((n, row) => {
    mk(`walk-${n}`, [row * 8, row * 8 + 1, row * 8 + 2, row * 8 + 3], 8);
    mk(`run-${n}`, [row * 8, row * 8 + 1, row * 8 + 2, row * 8 + 3], 13);
    mk(`idle-${n}`, [row * 8], 1);
  });
  mk('idle-down', [0], 1);
  A.exists(`${key}-blink`) ||
    A.create({
      key: `${key}-blink`,
      frames: [
        { key, frame: 0, duration: 2600 },
        { key, frame: 37, duration: 120 },
        { key, frame: 0, duration: 1800 },
        { key, frame: 37, duration: 110 },
      ],
      repeat: -1,
    });
  mk('photo', [32, 33, 32], 4, 0);
  mk('happy', [34, 35], 4);
  mk('sit', [36], 1);
  mk('swim-down', [40, 41], 3);
  mk('swim-left', [42, 43], 3);
  mk('swim-right', [44, 45], 3);
  mk('swim-up', [46, 47], 3);
}

/** NPC 외형 랜덤 생성 */
export function npcLook(seed: number, override: Partial<Look> = {}): Look {
  const r = (n: number) => {
    seed = (seed * 9301 + 49297) % 233280;
    return Math.floor((seed / 233280) * n);
  };
  const skins = ['#f1c7a5', '#e3b08a', '#d69e78', '#c98e68', '#f6d6bd'];
  const hairs = ['#2a2026', '#3d2b25', '#1f1a22', '#5a3b2b', '#24202a'];
  const tops = ['#f7f3ea', '#e85d5d', '#5bb3d9', '#f2b84b', '#7cc56a', '#b48ee0', '#2f4b7c', '#ef8fb1', '#3e8f7a'];
  const bots = ['#3e4a6b', '#2d2d3a', '#7a5a43', '#5b7bb5', '#d9cfb8', '#4f3d5c'];
  const styles: Look['hairStyle'][] = ['short', 'bob', 'long', 'pony', 'short', 'bun'];
  const bt: Look['bottomType'][] = ['pants', 'shorts', 'skirt', 'pants'];
  return {
    skin: skins[r(skins.length)],
    hair: hairs[r(hairs.length)],
    hairStyle: styles[r(styles.length)],
    top: tops[r(tops.length)],
    accent: tops[r(tops.length)],
    bottom: bots[r(bots.length)],
    bottomType: bt[r(bt.length)],
    shoes: ['#3a3340', '#f3efe6', '#8a5a3c'][r(3)],
    hat: 'none',
    accessory: 'none',
    ...override,
  };
}
