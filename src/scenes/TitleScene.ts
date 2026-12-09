// 타이틀: 파타야의 노을 바다 ↔ 방콕의 야경, 부두에 나란히 앉은 두 사람
import Phaser from 'phaser';
import { setupView, VW, VH, canvasTex, blendSky } from './common';
import { SKIES, skyline, cloudSprite, palmRow, hills } from '../art/backdrops';
import { makeCanvas, P, rng } from '../art/pixel';
import { ensureProp } from '../art/props';
import { Sound } from '../core/audio';
import { Save } from '../core/save';
import { Flow } from '../core/flow';
import { Input } from '../core/input';
import { UI, h } from '../ui/ui';
import { openAlbum } from '../ui/album';
import { openSettings, openFreeTravel } from '../ui/menus';

export class TitleScene extends Phaser.Scene {
  private screen?: HTMLElement;
  private offs: (() => void)[] = [];
  constructor() {
    super('Title');
  }

  create(data: { open?: string }) {
    setupView(this);
    UI.showHud(false);
    Sound.bgm('title');
    Sound.ambience('waves');
    const horizon = 112;
    this.add.image(0, 0, canvasTex(this, 't_sky', () => blendSky(VW, horizon, SKIES.sunset, SKIES.night))).setOrigin(0);
    // 노을 해
    const sun = this.add.image(70, horizon - 6, canvasTex(this, 't_sun', () => {
      const { c, x } = makeCanvas(40, 40);
      const p = new P(x);
      p.circle(20, 20, 16, '#ffd27a');
      p.circle(20, 20, 13, '#ffe9a8');
      p.circle(20, 20, 10, '#fff6d8');
      return c;
    }));
    this.tweens.add({ targets: sun, y: sun.y + 2, duration: 4000, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.add.image(70, horizon - 6, 'light').setScale(1.6).setTint(0xffb070).setAlpha(0.45).setBlendMode(Phaser.BlendModes.ADD);
    // 달
    this.add.image(262, 26, canvasTex(this, 't_moon', () => {
      const { c, x } = makeCanvas(14, 14);
      const p = new P(x);
      p.circle(7, 7, 6, '#fff6d8');
      p.circle(9, 6, 5, 'rgba(0,0,0,0)');
      x.globalCompositeOperation = 'destination-out';
      p.circle(10, 5, 5, '#000');
      return c;
    }));
    // 구름
    for (let i = 0; i < 5; i++) {
      const k = canvasTex(this, 't_cloud' + i, () => cloudSprite(60, 24, 30 + i, i < 3 ? '#ffc8a0' : '#6a5a9a', i < 3 ? '#e88a7a' : '#4a3a7a'));
      const cl = this.add.image(Math.random() * VW, 14 + i * 11, k).setAlpha(0.9);
      this.tweens.add({ targets: cl, x: cl.x + 40 + i * 6, duration: 30000 + i * 4000, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
    // 섬과 방콕 스카이라인
    this.add.image(0, horizon - 14, canvasTex(this, 't_hills', () => hills(150, 14, '#5a3a6a', 5, 0.7))).setOrigin(0);
    this.add.image(150, horizon - 54, canvasTex(this, 't_city', () => skyline(170, 54, 11, { night: true, tall: true }))).setOrigin(0);
    // 바다 (애니메이션 반짝임)
    const sea = canvasTex(this, 't_sea', () => {
      const { c, x } = makeCanvas(VW, VH - horizon);
      const p = new P(x);
      for (let xx = 0; xx < VW; xx++) {
        const t = Math.min(1, Math.max(0, (xx / VW - 0.3) / 0.45));
        p.vgrad(xx, 0, 1, VH - horizon, t < 0.5 ? ['#e8806a', '#8a4a7a', '#2a2a5a'] : ['#3a3a7a', '#1d2142', '#10122e']);
      }
      return c;
    });
    this.add.image(0, horizon, sea).setOrigin(0);
    const R = rng(5);
    for (let i = 0; i < 70; i++) {
      const x = R() * VW, y = horizon + 2 + R() * (VH - horizon - 4);
      const warm = x < 150;
      const near = Math.abs(x - 70) < 20 + (y - horizon) * 0.4;
      const l = this.add.rectangle(x, y, 3 + R() * 8, 1, near ? 0xffe0a0 : warm ? 0xffb08a : x > 170 ? 0xffd88a : 0x8a8ac8).setAlpha(0);
      this.tweens.add({ targets: l, alpha: { from: 0, to: near ? 0.95 : 0.6 }, x: l.x + 4, duration: 1200 + R() * 1600, yoyo: true, repeat: -1, delay: R() * 2000 });
    }
    // 도시 불빛 반사
    for (let i = 0; i < 24; i++) {
      const l = this.add.rectangle(160 + R() * 160, horizon + 3 + R() * 30, 1, 2 + R() * 5, 0xffd88a).setAlpha(0.4);
      this.tweens.add({ targets: l, alpha: { from: 0.1, to: 0.6 }, duration: 700 + R() * 900, yoyo: true, repeat: -1 });
    }
    // 부두
    const pier = canvasTex(this, 't_pier', () => {
      const { c, x } = makeCanvas(120, 40);
      const p = new P(x);
      p.r(0, 6, 120, 6, '#5a3a2a');
      p.r(0, 6, 120, 1, '#8a5a3a');
      for (let i = 0; i < 120; i += 8) p.r(i, 7, 1, 5, '#3a2420');
      for (const px of [6, 40, 80, 112]) p.r(px, 12, 4, 28, '#3a2420');
      return c;
    });
    this.add.image(100, 148, pier).setOrigin(0, 0);
    this.add.image(170, 141, ensureProp(this, 'lamp')).setOrigin(0.5, 1).setScale(0.7);
    this.add.image(170, 120, 'light').setScale(0.55).setTint(0xffc070).setAlpha(0.6).setBlendMode(Phaser.BlendModes.ADD);
    // 두 사람 (앉은 뒷모습)
    const a = this.add.sprite(146, 157, 'seeun', 36).setOrigin(0.5, 1);
    const b = this.add.sprite(160, 157, 'euna', 36).setOrigin(0.5, 1);
    this.tweens.add({ targets: [a], y: a.y - 1, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.tweens.add({ targets: [b], y: b.y - 1, duration: 2100, yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: 400 });
    // 하트 반짝
    this.time.addEvent({
      delay: 3200, loop: true, callback: () => {
        const s = this.add.image(153, 134, 'mk_spark').setScale(0.5);
        this.tweens.add({ targets: s, y: 120, alpha: 0, duration: 1600, onComplete: () => s.destroy() });
      },
    });
    // 전경 야자수 실루엣 (흔들림)
    const pl = this.add.image(-6, VH, canvasTex(this, 't_palmL', () => palmRow(90, 110, '#140f22', 2, 200))).setOrigin(0, 1);
    const pr = this.add.image(VW + 6, VH, canvasTex(this, 't_palmR', () => palmRow(90, 120, '#0c0a18', 9, 200))).setOrigin(1, 1).setFlipX(true);
    this.tweens.add({ targets: pl, angle: { from: -1, to: 1 }, duration: 3400, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.tweens.add({ targets: pr, angle: { from: 1, to: -1 }, duration: 3800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    // 반딧불
    for (let i = 0; i < 16; i++) {
      const f = this.add.image(R() * VW, 90 + R() * 80, 'px1').setTint(0xfff2a0).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: f, x: f.x + (R() * 30 - 15), y: f.y - 10 - R() * 20, alpha: { from: 0, to: 1 }, duration: 2000 + R() * 2000, yoyo: true, repeat: -1, delay: R() * 3000 });
    }
    // 별똥별
    this.time.addEvent({
      delay: 6000, loop: true, callback: () => {
        const s = this.add.rectangle(200 + Math.random() * 100, 10 + Math.random() * 20, 8, 1, 0xffffff).setAngle(-20);
        this.tweens.add({ targets: s, x: s.x - 60, y: s.y + 22, alpha: 0, duration: 900, onComplete: () => s.destroy() });
      },
    });
    this.cameras.main.fadeIn(900, 20, 18, 38);
    this.buildMenu();
    this.events.once('shutdown', () => { this.screen?.remove(); this.offs.forEach((o) => o()); });
    if (data?.open === 'free') this.time.delayedCall(400, () => openFreeTravel());
  }

  buildMenu() {
    const s = h('div', 'screen title-screen');
    const has = Save.hasProgress();
    s.innerHTML = `<div class="title-wrap"><h1 class="game-title">다시, 태국에서</h1><div class="game-sub">Euna &amp; Seeun's Thailand Adventure</div></div>
      <nav class="title-menu">
        <button data-a="new">여행 시작하기</button>
        <button data-a="cont" ${has ? '' : 'disabled'}>이어서 여행하기</button>
        <button data-a="album">추억 앨범</button>
        <button data-a="free">자유 여행</button>
        <button data-a="settings">설정</button>
      </nav>
      <div class="title-foot">2025.12.17 — 2025.12.22 · 방콕 · 파타야</div>`;
    UI.root.appendChild(s);
    this.screen = s;
    const btns = [...s.querySelectorAll('.title-menu button')] as HTMLButtonElement[];
    let sel = has ? 1 : 0;
    const upd = () => btns.forEach((b, i) => b.classList.toggle('sel', i === sel));
    upd();
    const act = async (a: string) => {
      Sound.unlock();
      Sound.sfx('click');
      if (a === 'new') {
        if (has) {
          const i = await UI.ask('처음부터 다시 여행할까요? (사진과 추억 조각은 앨범에 남아요)', [{ label: '네, 다시 떠날래요' }, { label: '아니요' }]);
          if (i !== 0) return;
        }
        Flow.newGame();
      } else if (a === 'cont') Flow.continueGame();
      else if (a === 'album') openAlbum();
      else if (a === 'free') openFreeTravel();
      else if (a === 'settings') openSettings();
    };
    btns.forEach((b, i) => {
      b.addEventListener('click', () => act(b.dataset.a!));
      b.addEventListener('pointerenter', () => { if (!b.disabled) { sel = i; upd(); } });
    });
    const key = (e: KeyboardEvent) => {
      if (Input.lock) return;
      const k = e.key.toLowerCase();
      const move = (d: number) => {
        do sel = (sel + d + btns.length) % btns.length; while (btns[sel].disabled);
        upd();
        Sound.sfx('click');
      };
      if (k === 'arrowdown' || k === 's') move(1);
      if (k === 'arrowup' || k === 'w') move(-1);
    };
    window.addEventListener('keydown', key);
    this.offs.push(() => window.removeEventListener('keydown', key));
    this.offs.push(Input.on('action', () => { if (!Input.lock && !btns[sel].disabled) act(btns[sel].dataset.a!); }));
  }
}
