// 미니게임 공통: 종료 처리 (월드에서 실행 → 월드로 복귀 / 스텝이면 다음 스텝 / 자유여행이면 목록으로)
import Phaser from 'phaser';
import { Flow } from '../core/flow';
import { UI } from '../ui/ui';
import { Input } from '../core/input';

export interface MiniData {
  fromWorld?: boolean;
  obj?: string;
  free?: boolean;
  map?: string;
  [k: string]: unknown;
}

export async function finishMini(scene: Phaser.Scene, data: MiniData, result?: unknown) {
  UI.clearLayer();
  UI.viewfinder(false);
  if (data.fromWorld) {
    await UI.fade(1, 350);
    scene.scene.stop();
    scene.scene.resume('World', { obj: data.obj, result });
    UI.fade(0, 450);
  } else {
    Flow.complete();
  }
}

/** 미니게임 상단 안내 바 */
export function hintBar(text: string) {
  const el = document.createElement('div');
  el.className = 'screen hintbar';
  el.innerHTML = text;
  UI.root.appendChild(el);
  return el;
}

/** 나가기 버튼 (자유 여행/언제든) */
export function exitButton(label: string, cb: () => void) {
  const b = document.createElement('button');
  b.className = 'screen pbtn exitbtn';
  b.textContent = label;
  b.addEventListener('click', () => { if (!Input.lock) cb(); });
  UI.root.appendChild(b);
  return b;
}
