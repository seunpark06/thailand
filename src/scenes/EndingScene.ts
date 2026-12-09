// 엔딩: 앨범 완성 → 여행지 순서대로 회상 → 폴라로이드가 쌓임 → 엔딩 문구 → (모든 추억 시) 특별 장면 → 크레딧
import Phaser from 'phaser';
import { setupView, VW, VH, canvasTex, skyFor, playerKeys } from './common';
import { seaScene, cloudSprite, palmRow } from '../art/backdrops';
import { DB, dayLabel } from '../core/data';
import { Save } from '../core/save';
import { Sound } from '../core/audio';
import { Input } from '../core/input';
import { Flow } from '../core/flow';
import { realPhotoFor } from '../core/photo';
import { postcardURL } from '../art/postcard';
import { UI, h, esc, fmt } from '../ui/ui';
import { stats } from '../ui/album';

export class EndingScene extends Phaser.Scene {
  private el?: HTMLElement;
  private skipping = false;
  private offs: (() => void)[] = [];
  constructor() {
    super('Ending');
  }

  create() {
    this.skipping = false;
    this.offs = [];
    setupView(this, '#0a0c1e');
    UI.showHud(false);
    Sound.bgm('ending');
    Sound.ambience('waves');
    const night = this.add.image(0, 0, canvasTex(this, 'en_night', () => skyFor('night', VW, VH, 120))).setOrigin(0);
    const dawn = this.add.image(0, 0, canvasTex(this, 'en_sea', () => seaScene(VW, VH, 120, 'dawn', 112, 9))).setOrigin(0).setAlpha(0);
    this.tweens.add({ targets: dawn, alpha: 1, duration: 20000, delay: 2000 });
    void night;
    for (let i = 0; i < 6; i++) {
      const c = this.add.image(Math.random() * VW, 14 + i * 12, canvasTex(this, 'en_cl' + i, () => cloudSprite(70, 24, 90 + i, '#ffe0d0', '#c89ab0'))).setAlpha(0.8);
      this.tweens.add({ targets: c, x: c.x + 60, duration: 60000, yoyo: true, repeat: -1 });
    }
    this.add.image(0, VH, canvasTex(this, 'en_palm', () => palmRow(VW, 80, '#120e22', 13, 140))).setOrigin(0, 1);
    const { me, other } = playerKeys();
    this.add.sprite(150, VH - 8, me, 36).setOrigin(0.5, 1).setScale(1.2);
    this.add.sprite(168, VH - 8, other, 36).setOrigin(0.5, 1).setScale(1.2);
    for (let i = 0; i < 24; i++) {
      const f = this.add.image(Math.random() * VW, 80 + Math.random() * 100, 'px1').setTint(0xfff2a0).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: f, y: f.y - 40, alpha: { from: 0, to: 1 }, duration: 3000 + Math.random() * 3000, yoyo: true, repeat: -1, delay: Math.random() * 3000 });
    }
    const el = h('div', 'screen ending');
    UI.root.appendChild(el);
    this.el = el;
    this.offs.push(Input.on('cancel', () => (this.skipping = true)));
    this.events.once('shutdown', () => { this.el?.remove(); this.offs.forEach((o) => o()); });
    this.run();
  }

  wait(ms: number) {
    return new Promise<void>((r) => {
      const start = performance.now();
      const tick = () => (this.skipping || performance.now() - start >= ms ? r() : setTimeout(tick, 50));
      tick();
    });
  }

  waitKey() {
    return new Promise<void>((r) => {
      const off = Input.on('action', () => { off(); r(); });
      this.el?.addEventListener('click', () => { off(); r(); }, { once: true });
    });
  }

  async run() {
    const el = this.el!;
    const E = DB.ending;
    const st = stats();
    // 1) 앨범 완성
    el.innerHTML = `<div class="en-album"><div class="en-h">추억 앨범 완성</div>
      <div class="en-pct"><b>${st.pct}</b>%</div>
      <div class="en-stats"><span>사진 ${st.photos}/${st.photosTotal}</span><span>추억 조각 ${st.mems}/${st.memsTotal}</span><span>방문한 곳 ${st.visited}/${st.placesTotal}</span></div>
      <div class="en-sub">2025.12.17 — 2025.12.22</div></div>`;
    el.classList.add('in');
    Sound.sfx('chime');
    await this.wait(4200);
    // 2) 장소 순서대로 회상 + 폴라로이드 쌓기
    el.innerHTML = `<div class="en-stack"></div><div class="en-place"></div>`;
    const stack = el.querySelector('.en-stack') as HTMLElement;
    const placeEl = el.querySelector('.en-place') as HTMLElement;
    const places = E.places?.length ? E.places : Object.keys(DB.places).filter((k) => !k.startsWith('_'));
    let n = 0;
    for (const pid of places) {
      if (this.skipping) break;
      const p = DB.places[pid];
      if (!p) continue;
      const spot = DB.photospots.find((s) => s.map === pid && Save.d.photos[s.id]);
      const img = spot ? realPhotoFor(spot.id) || Save.d.photos[spot.id].img : postcardURL(pid, '');
      const pol = h('div', 'en-pol', `<div class="ph"><img src="${img}" alt=""></div><div class="cap">${esc(p.name)}</div>`);
      const r = ((n * 47) % 19) - 9;
      pol.style.setProperty('--r', r + 'deg');
      pol.style.setProperty('--x', String(((n * 37) % 60) - 30));
      pol.style.setProperty('--y', String(((n * 23) % 30) - 15));
      stack.appendChild(pol);
      requestAnimationFrame(() => pol.classList.add('in'));
      placeEl.innerHTML = `<small>${dayLabel(p.day)}${p.clock ? ' · ' + esc(p.clock) : ''}</small><b>${esc(p.name)}</b>`;
      placeEl.classList.remove('in');
      requestAnimationFrame(() => placeEl.classList.add('in'));
      Sound.sfx('shutter');
      n++;
      await this.wait(1900);
    }
    placeEl.classList.remove('in');
    await this.wait(800);
    // 3) 엔딩 문구
    const lines = E.lines?.length ? E.lines : ['여행은 끝났지만, 그때의 우리는 여기에 남아 있어.', '은아언니, 우리 또 여행 가자.'];
    for (const l of lines) {
      if (this.skipping) break;
      const d = h('div', 'en-line', esc(fmt(l)));
      el.appendChild(d);
      requestAnimationFrame(() => d.classList.add('in'));
      await this.wait(3800);
      d.classList.remove('in');
      d.classList.add('out');
      await this.wait(900);
      d.remove();
    }
    // 4) 모든 추억 조각을 모았을 때의 특별 장면
    if (st.mems === st.memsTotal && st.memsTotal > 0 && E.special?.length) {
      this.skipping = false;
      stack.classList.add('glow');
      Sound.sfx('memory');
      const sp = h('div', 'en-special');
      sp.innerHTML = `<div class="crystal big"></div><div class="en-sp-h">모든 추억 조각을 모았어요</div>`;
      el.appendChild(sp);
      requestAnimationFrame(() => sp.classList.add('in'));
      for (const l of E.special) {
        const d = h('div', 'en-sp-line', esc(fmt(l)));
        sp.appendChild(d);
        requestAnimationFrame(() => d.classList.add('in'));
        await this.wait(3000);
      }
      await this.wait(2000);
      sp.remove();
    }
    // 5) 크레딧
    this.skipping = false;
    stack.classList.add('dim');
    const cr = h('div', 'en-credits');
    cr.innerHTML = `<div class="roll"><h2>다시, 태국에서</h2><div class="sub">Euna &amp; Seeun's Thailand Adventure</div>
      ${(E.credits || []).map((c) => `<div class="cr"><small>${esc(c.label)}</small><b>${esc(c.value)}</b></div>`).join('')}
      <div class="cr"><small>Font</small><b>Galmuri (SIL Open Font License 1.1)</b></div>
      <div class="cr"><small>Art · Music · Sound</small><b>모두 코드로 생성한 오리지널 픽셀아트 / 절차적 사운드</b></div>
      <div class="cr"><small>Engine</small><b>Phaser 3 · TypeScript · Vite</b></div>
      ${(E.final || []).map((f) => `<div class="final">${esc(fmt(f))}</div>`).join('')}</div>`;
    el.appendChild(cr);
    requestAnimationFrame(() => cr.classList.add('in'));
    await this.wait(26000);
    const tap = h('div', 'tap', Input.touch ? '화면을 터치하면 타이틀로' : 'Space 를 누르면 타이틀로');
    el.appendChild(tap);
    await this.waitKey();
    Sound.sfx('click');
    Flow.toTitle();
  }
}
