// 다시, 태국에서 — 진입점
import Phaser from 'phaser';
import './styles.css';
import { loadData, DB } from './core/data';
import { Sound } from './core/audio';
import { Input } from './core/input';
import { Flow } from './core/flow';
import { Save } from './core/save';
import { UI } from './ui/ui';
import { TitleScene } from './scenes/TitleScene';
import { IntroScene } from './scenes/IntroScene';
import { CardScene } from './scenes/CardScene';
import { TravelScene } from './scenes/TravelScene';
import { WorldScene } from './world/WorldScene';
import { YachtScene } from './scenes/YachtScene';
import { BTSScene } from './scenes/BTSScene';
import { BoatScene } from './scenes/BoatScene';
import { WatArunScene } from './scenes/WatArunScene';
import { RhythmScene } from './scenes/RhythmScene';
import { SuitcaseScene } from './scenes/SuitcaseScene';
import { EndingScene } from './scenes/EndingScene';

/** 선택: characters.json 의 sheet 경로에 PNG 스프라이트시트가 있으면 절차적 캐릭터 대신 사용 */
class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }
  preload() {
    for (const [k, c] of Object.entries(DB.characters)) {
      if (c.sheet) this.load.spritesheet(`${k}__ext`, c.sheet, { frameWidth: 16, frameHeight: 24 });
    }
    this.load.on('loaderror', (f: Phaser.Loader.File) => console.warn('스프라이트 로드 실패(절차적 스프라이트 사용):', f.src));
  }
  create() {
    document.getElementById('boot-msg')?.remove();
    const q = new URLSearchParams(location.search);
    // 디버그: ?map=night_market / ?scene=Yacht 로 바로 이동
    if (q.get('map')) Flow.free({ map: q.get('map')! });
    else if (q.get('scene')) Flow.free({ scene: q.get('scene')! });
    else this.scene.start('Title');
  }
}

async function main() {
  await Promise.all([
    loadData(),
    document.fonts?.load('11px Galmuri11').catch(() => {}),
    document.fonts?.load('9px Galmuri9').catch(() => {}),
    document.fonts?.load('bold 11px Galmuri11').catch(() => {}),
  ]);
  UI.init();
  Input.init(document.getElementById('app')!);
  Sound.applySettings();
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: 640,
    height: 360,
    backgroundColor: '#151226',
    pixelArt: true,
    roundPixels: true,
    antialias: false,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    physics: { default: 'arcade', arcade: { gravity: { x: 0, y: 0 }, debug: false } },
    input: { activePointers: 3 },
    render: { preserveDrawingBuffer: true },
    scene: [BootScene, TitleScene, IntroScene, CardScene, TravelScene, WorldScene, YachtScene, BTSScene, BoatScene, WatArunScene, RhythmScene, SuitcaseScene, EndingScene],
  });
  Flow.game = game;
  const sync = () => UI.sync();
  game.scale.on('resize', sync);
  window.addEventListener('resize', () => setTimeout(sync, 50));
  game.events.once('ready', sync);
  setTimeout(sync, 300);
  Object.assign(window as unknown as Record<string, unknown>, { __game: game, __flow: Flow, __ui: UI, __db: DB, __save: Save });
}

main().catch((e) => {
  console.error(e);
  const m = document.getElementById('boot-msg');
  if (m) m.textContent = '게임을 불러오지 못했어요: ' + (e?.message || e);
});
