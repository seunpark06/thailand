// 인트로: 겨울 서울의 밤 → 비행기 티켓 → "그해 겨울, 우리는 여름이 있는 나라로 떠났다."
import Phaser from 'phaser';
import { setupView, VW, VH, canvasTex } from './common';
import { seoulWinter } from '../art/backdrops';
import { makeCanvas, P } from '../art/pixel';
import { ensureProp } from '../art/props';
import { DB } from '../core/data';
import { Sound } from '../core/audio';
import { Flow } from '../core/flow';
import { Input } from '../core/input';
import { UI, h, esc } from '../ui/ui';

export class IntroScene extends Phaser.Scene {
  constructor() {
    super('Intro');
  }

  async create() {
    setupView(this, '#0a0c1e');
    Sound.bgm('home');
    Sound.ambience('wind');
    // 방 안에서 창밖을 보는 구도
    this.add.image(0, 0, canvasTex(this, 'i_winter', () => seoulWinter(VW, VH))).setOrigin(0);
    this.add.particles(0, 0, 'px2', {
      x: { min: 0, max: VW }, y: -4, lifespan: 9000, speedY: { min: 10, max: 22 }, speedX: { min: -5, max: 5 }, frequency: 50, tint: [0xffffff, 0xdfe8ff],
    });
    // 창틀
    this.add.image(0, 0, canvasTex(this, 'i_frame', () => {
      const { c, x } = makeCanvas(VW, VH);
      const p = new P(x);
      p.r(0, 0, VW, 14, '#3a2e3e'); p.r(0, VH - 34, VW, 34, '#4a3a4a'); p.r(0, 0, 16, VH, '#3a2e3e'); p.r(VW - 16, 0, 16, VH, '#3a2e3e');
      p.r(VW / 2 - 3, 0, 6, VH, '#3a2e3e');
      p.r(0, VH - 36, VW, 3, '#6a5a6a');
      p.r(16, 14, VW - 32, 2, '#2a2030');
      return c;
    })).setOrigin(0);
    // 창가에 놓인 캐리어와 여권
    this.add.image(56, VH - 30, ensureProp(this, 'suitcase', '#ff8fa3')).setOrigin(0.5, 1);
    this.add.image(78, VH - 30, ensureProp(this, 'flowerpot')).setOrigin(0.5, 1);
    this.add.image(260, VH - 30, ensureProp(this, 'luggage_set')).setOrigin(0.5, 1);
    const lamp = this.add.image(160, VH - 40, 'light').setScale(1.2).setTint(0xffc890).setAlpha(0.35).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: lamp, alpha: 0.45, duration: 1500, yoyo: true, repeat: -1 });

    await wait(800);
    const cap1 = UI.caption('2025.12.17', '', 'date');
    await wait(1800);
    const cap2 = UI.caption(DB.chapters[0]?.quote || '그해 겨울, 우리는 여름이 있는 나라로 떠났다.', '', 'quote');
    await wait(3600);
    cap1.hide();
    cap2.hide();
    await wait(600);
    await this.ticket();
    Flow.runStep(true);

    function wait(ms: number) {
      return new Promise((r) => setTimeout(r, ms));
    }
  }

  ticket(): Promise<void> {
    return new Promise((resolve) => {
      const me = DB.characters.seeun?.name || '세은';
      const sis = DB.characters.euna?.name || '은아';
      const t = h('div', 'screen ticket-screen');
      t.innerHTML = `<div class="ticket">
        <div class="tk-main">
          <div class="tk-top"><span>BOARDING PASS</span><span>탑승권</span></div>
          <div class="tk-route"><div><b>ICN</b><small>인천</small></div><div class="plane">✈</div><div><b>BKK</b><small>방콕 수완나품</small></div></div>
          <div class="tk-row"><div><small>DATE</small><b>17 DEC 2025</b></div><div><small>DEPART</small><b>17:05</b></div><div><small>ARRIVE</small><b>21:25</b></div></div>
          <div class="tk-row"><div><small>PASSENGER</small><b>${esc(me)} &amp; ${esc(sis)}</b></div><div><small>CLASS</small><b>MEMORIES</b></div></div>
        </div>
        <div class="tk-stub"><small>DESTINATION</small><b>THAILAND</b><div class="barcode"></div><small>여름이 있는 나라</small></div>
        <div class="stamp">2025<br>12.17<br>DEPARTED</div>
      </div>
      <button class="pbtn big go">탑승권 받기</button>`;
      UI.root.appendChild(t);
      requestAnimationFrame(() => t.classList.add('in'));
      Sound.sfx('whoosh');
      setTimeout(() => { t.classList.add('stamped'); Sound.sfx('stamp'); }, 1300);
      let done = false;
      const go = () => {
        if (done) return;
        done = true;
        off();
        Sound.sfx('success');
        t.classList.add('out');
        setTimeout(() => { t.remove(); resolve(); }, 600);
      };
      t.querySelector('.go')!.addEventListener('click', go);
      const off = Input.on('action', () => setTimeout(go, 0));
      void esc;
    });
  }
}
