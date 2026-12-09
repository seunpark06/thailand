// 추억 카메라: 게임 화면 스냅샷 → 폴라로이드 → 앨범 저장. 실제 사진이 있으면 전환.
import Phaser from 'phaser';
import { DB } from './data';
import { Save } from './save';
import { Sound } from './audio';
import { UI } from '../ui/ui';

export function realPhotoFor(spotId: string) {
  const p = DB.photoManifest[spotId];
  return p ? 'assets/photos/' + p : undefined;
}

function snapshot(game: Phaser.Game): Promise<string> {
  return new Promise((resolve) => {
    game.renderer.snapshot((img) => {
      const el = img as HTMLImageElement;
      const done = () => {
        const c = document.createElement('canvas');
        c.width = 320;
        c.height = 180;
        const x = c.getContext('2d')!;
        x.imageSmoothingEnabled = false;
        x.drawImage(el, 0, 0, 320, 180);
        resolve(c.toDataURL('image/jpeg', 0.86));
      };
      if (el.complete) done();
      else el.onload = done;
    });
  });
}

export async function takePhoto(scene: Phaser.Scene, spotId: string, opts: { caption?: string; day?: number; map?: string; silent?: boolean } = {}) {
  const spot = DB.photospots.find((s) => s.id === spotId);
  const day = opts.day ?? spot?.day ?? 1;
  const caption = opts.caption ?? spot?.caption ?? spot?.title ?? '';
  Sound.sfx('shutter');
  const img = await snapshot(scene.game);
  UI.flash();
  scene.cameras.main.flash(180, 255, 255, 255);
  const first = !Save.d.photos[spotId];
  Save.d.photos[spotId] = { img, t: Date.now(), map: opts.map ?? spot?.map ?? '', day };
  Save.write();
  if (opts.silent) return img;
  await new Promise((r) => setTimeout(r, 380));
  await UI.polaroid(img, caption, `2025.12.${16 + day}`, realPhotoFor(spotId));
  if (first) UI.toast(`앨범에 사진이 추가됐어요 <b>(${Object.keys(Save.d.photos).length}장)</b>`, 2200);
  return img;
}
