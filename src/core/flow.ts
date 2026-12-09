// 챕터/스텝 진행 관리 — chapters.json 의 steps 를 순서대로 실행합니다.
import Phaser from 'phaser';
import { DB, Step } from './data';
import { Save } from './save';
import { UI } from '../ui/ui';
import { Sound } from './audio';

export type Mode = 'story' | 'free';

class FlowMgr {
  game!: Phaser.Game;
  mode: Mode = 'story';
  busy = false;

  get chapter() {
    return DB.chapters[Save.d.chapter];
  }
  get step(): Step | undefined {
    return this.chapter?.steps[Save.d.step];
  }

  /** 현재 씬 모두 정지 후 새 씬 시작 (페이드 포함) */
  async go(key: string, data: object = {}, fade = true) {
    if (this.busy) return;
    this.busy = true;
    try {
      if (fade) await UI.fade(1, 450);
      UI.clearLayer();
      UI.prompt(null);
      UI.showHud(false);
      UI.viewfinder(false);
      // ScenePlugin.stop 은 큐에 쌓여 재시작한 씬을 늦게 멈출 수 있으므로 SceneManager 로 즉시 정지
      for (const s of this.game.scene.getScenes(false)) if (s.sys.isActive() || s.sys.isPaused() || s.sys.isSleeping()) this.game.scene.stop(s.scene.key);
      this.game.scene.start(key, data);
      setTimeout(() => UI.fade(0, 600), 60);
    } finally {
      setTimeout(() => (this.busy = false), 300);
    }
  }

  newGame() {
    Save.newGame();
    this.mode = 'story';
    this.go('Intro');
  }

  continueGame() {
    this.mode = 'story';
    if (Save.d.ended || Save.d.chapter >= DB.chapters.length) {
      this.go('Ending');
      return;
    }
    this.runStep(true);
  }

  /** 챕터 시작(0번 스텝)이면 챕터 타이틀 카드 먼저 */
  runStep(withTitle = false) {
    const ch = this.chapter;
    if (!ch) {
      this.go('Ending');
      return;
    }
    Save.write();
    if (Save.d.step === 0 && withTitle) {
      this.go('Card', { kind: 'chapter' });
      return;
    }
    const st = this.step;
    if (!st) {
      this.endChapter();
      return;
    }
    switch (st.type) {
      case 'map':
        this.go('World', { map: st.map, step: st });
        break;
      case 'travel':
        this.go('Travel', { step: st });
        break;
      case 'scene':
        this.go(st.scene!, { step: st, ...(st.data || {}) });
        break;
      case 'choice':
      case 'card':
        this.go('Card', { kind: st.type, step: st });
        break;
    }
  }

  /** 현재 스텝 완료 → 다음 */
  complete() {
    if (this.mode === 'free') {
      this.go('Title', { open: 'free' });
      return;
    }
    Save.d.step++;
    Save.write();
    if (Save.d.step >= (this.chapter?.steps.length || 0)) this.endChapter();
    else this.runStep();
  }

  /** 선택 분기 결과로 맵 이동 (현재 스텝은 choice) */
  branch(map: string) {
    Save.d.branch = map;
    Save.write();
    this.go('World', { map, step: { type: 'map', map } });
  }

  endChapter() {
    const ch = this.chapter;
    if (ch && !Save.d.completed.includes(ch.id)) Save.d.completed.push(ch.id);
    Save.write();
    this.go('Card', { kind: 'chapterEnd', chapterId: ch?.id });
  }

  nextChapter() {
    Save.d.chapter++;
    Save.d.step = 0;
    Save.write();
    if (Save.d.chapter >= DB.chapters.length) {
      Save.d.ended = true;
      Save.write();
      this.go('Ending');
    } else this.runStep(true);
  }

  /** 자유 여행 */
  free(target: { map?: string; scene?: string; data?: object }) {
    this.mode = 'free';
    Sound.sfx('open');
    if (target.map) this.go('World', { map: target.map, free: true });
    else if (target.scene) this.go(target.scene, { free: true, ...(target.data || {}) });
  }

  toTitle() {
    this.mode = 'story';
    this.go('Title');
  }
}

export const Flow = new FlowMgr();
