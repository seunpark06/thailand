// BTS 스카이트레인: 발권기에서 목적지 고르기 → 열차 탑승 → 올바른 역에서 내리기
import Phaser from 'phaser';
import { setupView, VW, VH, canvasTex, skyFor, playerKeys } from './common';
import { skyline, cloudSprite } from '../art/backdrops';
import { makeCanvas, P, rng } from '../art/pixel';
import { drawText } from '../art/font3';
import { Sound } from '../core/audio';
import { Input } from '../core/input';
import { DB } from '../core/data';
import { Save } from '../core/save';
import { UI, h, esc } from '../ui/ui';
import { finishMini, hintBar, MiniData } from './mini';

interface BTSData extends MiniData {
  from?: string;
  to?: string;
  stations?: string[];
  choices?: string[];
  fare?: number;
  time?: string;
  night?: boolean;
}

export class BTSScene extends Phaser.Scene {
  d!: BTSData;
  scroll: Phaser.GameObjects.TileSprite[] = [];
  speed = 0;
  private offs: (() => void)[] = [];
  private hint?: HTMLElement;
  private strip?: HTMLElement;
  idx = 0;
  stopped = false;
  wrong = 0;
  constructor() {
    super('BTS');
  }

  create(data: BTSData) {
    this.d = {
      from: 'Chit Lom',
      to: 'Asok',
      stations: ['Chit Lom', 'Phloen Chit', 'Nana', 'Asok'],
      choices: ['Siam', 'Nana', 'Asok', 'Mo Chit'],
      fare: 0,
      ...data,
    };
    this.scroll = [];
    this.offs = [];
    this.idx = 0;
    this.wrong = 0;
    this.speed = 0;
    this.stopped = true;
    setupView(this, '#0a0c1e');
    UI.showHud(false);
    Sound.bgm('city');
    Sound.ambience('train');
    const night = !!this.d.night;
    // 창밖 풍경 (패럴랙스)
    this.add.image(0, 0, canvasTex(this, 'bts_sky' + night, () => skyFor(night ? 'night' : 'noon', VW, VH, night ? 60 : 0))).setOrigin(0);
    if (!night) for (let i = 0; i < 4; i++) this.add.image(40 + i * 80, 20 + (i % 2) * 14, canvasTex(this, 'bts_cl' + i, () => cloudSprite(60, 22, i + 70, '#ffffff', '#d6e4f0')));
    this.addScroll('bts_far' + night, () => skyline(640, 90, 31, { night, tall: true }), 20, 0.15);
    this.addScroll('bts_near' + night, () => skyline(640, 110, 57, { night, tall: false }), 40, 0.5);
    this.addScroll('bts_rail', () => {
      const { c, x } = makeCanvas(640, 30);
      const p = new P(x);
      p.r(0, 6, 640, 8, '#b8b8c0');
      p.r(0, 6, 640, 1, '#e0e0e8');
      for (let i = 0; i < 640; i += 64) p.r(i + 20, 14, 10, 16, '#9a9aa4');
      return c;
    }, 118, 1.6);
    // 열차 내부 (창문 구멍)
    this.add.image(0, 0, canvasTex(this, 'bts_car', () => {
      const { c, x } = makeCanvas(VW, VH);
      const p = new P(x);
      p.r(0, 0, VW, VH, '#e8ecf0');
      p.r(0, 0, VW, 10, '#c8ced8');
      p.r(0, 10, VW, 3, '#2f8a5e'); // BTS 초록 라인
      x.globalCompositeOperation = 'destination-out';
      for (const wx of [14, 120, 226]) x.fillRect(wx, 26, 80, 70);
      x.globalCompositeOperation = 'source-over';
      for (const wx of [14, 120, 226]) { x.strokeStyle = '#9aa2b0'; x.lineWidth = 2; x.strokeRect(wx, 26, 80, 70); }
      p.r(0, 96, VW, 4, '#2f8a5e');
      p.r(0, 100, VW, 50, '#d8dde4');
      // 좌석
      p.r(0, 128, VW, 14, '#3a7ac0'); p.r(0, 128, VW, 2, '#5a9ae0');
      p.r(0, 150, VW, 30, '#8a8a96');
      for (let i = 0; i < VW; i += 20) p.r(i, 150, 1, 30, '#7a7a86');
      // 손잡이 봉
      for (const px of [106, 212]) p.r(px, 14, 3, 136, '#c0c4cc');
      for (let i = 30; i < VW; i += 34) { p.r(i, 14, 1, 8, '#9a9aa4'); p.circle(i, 24, 3, '#2f8a5e'); }
      return c;
    })).setOrigin(0).setDepth(5);
    // 노선 안내 LED
    this.add.rectangle(VW / 2, 6, 150, 9, 0x101018).setDepth(6);
    const led = this.add.text(VW / 2, 6, '', { fontFamily: 'Galmuri9', fontSize: '8px', color: '#ffb03a', resolution: 4 }).setOrigin(0.5).setDepth(7);
    (this as unknown as { led: Phaser.GameObjects.Text }).led = led;
    // 두 사람 (앉아서/서서)
    const { me, other } = playerKeys();
    const a = this.add.sprite(150, 150, me, 8).setOrigin(0.5, 1).setDepth(8);
    const b = this.add.sprite(172, 150, other, 16).setOrigin(0.5, 1).setDepth(8);
    this.tweens.add({ targets: [a, b], y: 151, duration: 180, yoyo: true, repeat: -1 });
    // 승객
    for (let i = 0; i < 3; i++) {
      const key = 'bts_npc' + i;
      if (!this.textures.exists(key)) {
        /* npc 텍스처는 월드에서 만들어진 것을 쓰지 않고 단색 실루엣으로 */
      }
      const s = this.add.image([50, 250, 290][i], 150, canvasTex(this, key, () => {
        const { c, x } = makeCanvas(14, 26);
        const p = new P(x);
        const R = rng(i + 3);
        p.circle(7, 5, 4, '#e8b896'); p.r(3, 1, 8, 3, ['#2b1e2e', '#5a3a2a', '#1a1a2a'][i]);
        p.r(2, 10, 10, 9, ['#e8553e', '#3a7ac0', '#f2c14e'][i]); p.r(3, 19, 8, 7, '#3a3a4a');
        if (R() < 0.5) p.r(10, 12, 2, 6, '#2b1e2e');
        return c;
      })).setOrigin(0.5, 1).setDepth(8);
      this.tweens.add({ targets: s, y: 151, duration: 200 + i * 20, yoyo: true, repeat: -1 });
    }
    this.events.once('shutdown', () => { this.offs.forEach((o) => o()); this.hint?.remove(); this.strip?.remove(); });
    this.cameras.main.fadeIn(600);
    this.run();
  }

  addScroll(key: string, make: () => HTMLCanvasElement, y: number, k: number) {
    const ck = canvasTex(this, key, make);
    const src = this.textures.get(ck).getSourceImage() as HTMLCanvasElement;
    const ts = this.add.tileSprite(0, y, VW, src.height, ck).setOrigin(0);
    (ts as unknown as { k: number }).k = k;
    this.scroll.push(ts);
  }

  update(_t: number, dt: number) {
    for (const s of this.scroll) s.tilePositionX += this.speed * (s as unknown as { k: number }).k * (dt / 16.67);
  }

  setLed(t: string) {
    (this as unknown as { led: Phaser.GameObjects.Text }).led.setText(t);
  }

  async run() {
    const st = this.d.stations!;
    const { me, other } = playerKeys();
    const name = (k: string) => DB.characters[k]?.name || k;
    await new Promise((r) => setTimeout(r, 700));
    // 1) 발권기
    if (this.d.time) UI.caption(`BTS ${this.d.from} → ?`, this.d.time, 'travel');
    const choice = await this.ticket();
    UI.root.querySelectorAll('.caption.travel').forEach((e) => e.remove());
    if (choice !== this.d.to) this.wrong++;
    // 2) 탑승: 노선 띠
    this.strip = h('div', 'screen bts-strip');
    this.strip.innerHTML = st.map((s, i) => `<span class="${i === 0 ? 'cur' : ''}" data-i="${i}"><i></i>${esc(s)}</span>`).join('<b></b>');
    UI.root.appendChild(this.strip);
    this.hint = hintBar(`역에 멈추면 <b>${Input.touch ? 'A' : 'Space'}</b> 로 내리기 · 목적지: <b>${esc(this.d.to!)}</b>`);
    let got = false;
    for (let i = 1; i < st.length && !got; i++) {
      // 출발
      this.setLed(`NEXT STATION  ${st[i].toUpperCase()}`);
      Sound.sfx('ding');
      this.stopped = false;
      this.tweens.addCounter({ from: 0, to: 3, duration: 1400, onUpdate: (tw) => (this.speed = tw.getValue() ?? 0) });
      await new Promise((r) => setTimeout(r, 3400));
      this.tweens.addCounter({ from: 3, to: 0, duration: 1400, onUpdate: (tw) => (this.speed = tw.getValue() ?? 0) });
      await new Promise((r) => setTimeout(r, 1500));
      this.speed = 0;
      this.stopped = true;
      this.idx = i;
      this.strip.querySelectorAll('span').forEach((s, k) => { s.classList.toggle('cur', k === i); s.classList.toggle('past', k < i); });
      this.setLed(`${st[i].toUpperCase()} STATION`);
      Sound.sfx('chime');
      const last = i === st.length - 1;
      const decided = await this.waitDoor(last ? 6000 : 3200);
      if (decided) {
        if (st[i] === this.d.to) got = true;
        else {
          this.wrong++;
          Sound.sfx('fail');
          await UI.say([{ who: other, text: `${name(me)}, 여기 아니야! ${this.d.to}까지 ${st.length - 1 - i}정거장 더 가야 해.` }]);
        }
      } else if (last) {
        await UI.say([{ who: other, text: `여기서 내려야 해! ${this.d.to}역이야.` }]);
        got = true;
      }
    }
    this.hint?.remove();
    Sound.sfx('door');
    if (this.wrong === 0) {
      Sound.sfx('success');
      Save.flag('bts_perfect');
      await UI.say([{ who: other, text: `완벽해! 우리 이제 방콕 현지인 같다.` }]);
    } else await UI.say([{ who: me, text: `휴, 그래도 ${this.d.to}역에 잘 도착했다!` }]);
    finishMini(this, this.d);
  }

  /** 발권기: 목적지 선택 */
  ticket(): Promise<string> {
    return new Promise((resolve) => {
      const opts = this.d.choices!;
      const wrap = h('div', 'ticketmachine');
      wrap.innerHTML = `<div class="tm-head"><b>BTS</b> Ticket Machine · ${esc(this.d.from!)} 역</div>
        <div class="tm-q">어느 역으로 갈까? <small>(일정표: ${esc(this.d.from!)} → ${esc(this.d.to!)}${this.d.fare ? ` · ${this.d.fare}바트` : ''})</small></div>
        <div class="tm-opts">${opts.map((o) => `<button class="pbtn" data-o="${esc(o)}">${esc(o)}</button>`).join('')}</div><div class="tm-msg"></div>`;
      const m = UI.modal('tm-modal', wrap, { closable: false });
      wrap.querySelectorAll('button').forEach((b) => b.addEventListener('click', async () => {
        const o = (b as HTMLElement).dataset.o!;
        if (o !== this.d.to) {
          this.wrong++;
          Sound.sfx('fail');
          (wrap.querySelector('.tm-msg') as HTMLElement).textContent = `${o}…? 일정표를 다시 보니 ${this.d.to}역이었어!`;
          b.classList.add('no');
          return;
        }
        Sound.sfx('coin');
        (wrap.querySelector('.tm-msg') as HTMLElement).textContent = `토큰 발급 완료! ${this.d.fare ? `-${this.d.fare}฿` : ''}`;
        setTimeout(() => { m.close(); resolve(o); }, 700);
      }));
    });
  }

  waitDoor(ms: number): Promise<boolean> {
    return new Promise((resolve) => {
      let done = false;
      const fin = (v: boolean) => { if (done) return; done = true; off(); resolve(v); };
      const off = Input.on('action', () => { if (!Input.lock) fin(true); });
      this.strip?.querySelectorAll('span').forEach((s) => s.addEventListener('click', () => fin(true), { once: true }));
      setTimeout(() => fin(false), ms);
    });
  }
}
void drawText;
