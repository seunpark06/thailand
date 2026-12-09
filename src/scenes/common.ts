// 커스텀 씬 공용 도우미 (320x180 논리 해상도, 카메라 2배 줌)
import Phaser from 'phaser';
import { addTex, makeCanvas, P, bayer, ensureLightTex } from '../art/pixel';
import { SKIES, stars } from '../art/backdrops';
import { registerCharacter } from '../art/characters';
import { DB } from '../core/data';
import { Save } from '../core/save';
import { ensureMarkers } from '../world/lighting';

export const VW = 320;
export const VH = 180;

export function setupView(scene: Phaser.Scene, bg = '#151226') {
  const cam = scene.cameras.main;
  cam.setZoom(2);
  cam.centerOn(VW / 2, VH / 2);
  cam.setRoundPixels(true);
  cam.setBackgroundColor(bg);
  ensureLightTex(scene);
  ensureMarkers(scene);
  for (const k of ['seeun', 'euna']) registerCharacter(scene, k, DB.characters[k]);
}

export function playerKeys() {
  const p = Save.d.settings.player;
  return { me: p, other: p === 'seeun' ? 'euna' : 'seeun' };
}

/** 캔버스 생성 함수 결과를 텍스처로 캐시 */
export function canvasTex(scene: Phaser.Scene, key: string, make: () => HTMLCanvasElement) {
  if (!scene.textures.exists(key)) addTex(scene, key, make());
  return key;
}

/** 두 하늘을 좌우로 디더 블렌딩 (타이틀) */
export function blendSky(w: number, h: number, a: string[], b: string[]) {
  const { c, x } = makeCanvas(w, h);
  const pa = new P(x);
  const ca = makeCanvas(w, h), cb = makeCanvas(w, h);
  new P(ca.x).vgrad(0, 0, w, h, a);
  new P(cb.x).vgrad(0, 0, w, h, b);
  stars(new P(cb.x), w, h * 0.7, 120, 4);
  const da = ca.x.getImageData(0, 0, w, h).data, db = cb.x.getImageData(0, 0, w, h).data;
  const out = x.createImageData(w, h);
  for (let y = 0; y < h; y++)
    for (let xx = 0; xx < w; xx++) {
      const t = Math.min(1, Math.max(0, (xx / w - 0.3) / 0.45));
      const src = t > bayer(xx, y) ? db : da;
      const i = (y * w + xx) * 4;
      out.data[i] = src[i]; out.data[i + 1] = src[i + 1]; out.data[i + 2] = src[i + 2]; out.data[i + 3] = 255;
    }
  x.putImageData(out, 0, 0);
  void pa;
  return c;
}

export function skyFor(key: string, w = VW, h = VH, starN = 0) {
  const { c, x } = makeCanvas(w, h);
  const p = new P(x);
  p.vgrad(0, 0, w, h, SKIES[key] || SKIES.night);
  if (starN) stars(p, w, h * 0.7, starN, 3);
  return c;
}

export function wait(scene: Phaser.Scene, ms: number) {
  return new Promise<void>((r) => scene.time.delayedCall(ms, () => r()));
}
