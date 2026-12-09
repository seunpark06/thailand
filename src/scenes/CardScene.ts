// 챕터 타이틀 / 챕터 완료 / 시간 경과 카드 / 분기 선택
import Phaser from 'phaser';
import { setupView, VW, VH, canvasTex, skyFor } from './common';
import { skyline, seaScene, hills, palmRow } from '../art/backdrops';
import { DB, Step, dayLabel } from '../core/data';
import { Save } from '../core/save';
import { Sound } from '../core/audio';
import { Flow } from '../core/flow';
import { Input } from '../core/input';
import { UI, h, esc, fmt } from '../ui/ui';
import { postcardURL } from '../art/postcard';

const DAY_SKY: Record<number, string> = { 1: 'dusk', 2: 'sunset', 3: 'dusk', 4: 'night', 5: 'sunset', 6: 'dawn' };

export class CardScene extends Phaser.Scene {
  private el?: HTMLElement;
  private offs: (() => void)[] = [];
  private runId = 0;
  constructor() {
    super('Card');
  }

  create(data: { kind: 'chapter' | 'chapterEnd' | 'card' | 'choice'; step?: Step; chapterId?: number }) {
    this.runId++;
    this.offs = [];
    setupView(this, '#0a0c1e');
    UI.showHud(false);
    const ch = data.kind === 'chapterEnd' ? DB.chapters.find((c) => c.id === data.chapterId) || Flow.chapter : Flow.chapter;
    const day = ch?.day || 1;
    const skyKey = DAY_SKY[day] || 'night';
    this.add.image(0, 0, canvasTex(this, 'c_sky_' + skyKey, () => skyFor(skyKey, VW, VH, skyKey === 'night' || skyKey === 'dusk' ? 80 : 20))).setOrigin(0);
    if (day === 2) this.add.image(0, 0, canvasTex(this, 'c_sea', () => seaScene(VW, VH, 120, 'sunset', 108, 3))).setOrigin(0);
    else if (day === 1 || day === 6) this.add.image(0, VH - 40, canvasTex(this, 'c_hill' + day, () => hills(VW, 40, '#1a1838', 4, 0.6))).setOrigin(0);
    else this.add.image(0, VH - 90, canvasTex(this, 'c_city' + day, () => skyline(VW, 90, day * 7, { night: true, tall: true }))).setOrigin(0);
    this.add.image(0, VH, canvasTex(this, 'c_palm', () => palmRow(VW, 70, '#0c0a18', 3, 120))).setOrigin(0, 1).setAlpha(0.9);
    this.add.rectangle(0, 0, VW, VH, 0x0a0c1e, 0.35).setOrigin(0);
    for (let i = 0; i < 20; i++) {
      const f = this.add.image(Math.random() * VW, 60 + Math.random() * 120, 'px1').setTint(0xfff2a0).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: f, y: f.y - 30, alpha: { from: 0, to: 1 }, duration: 2500 + Math.random() * 2000, yoyo: true, repeat: -1, delay: Math.random() * 2000 });
    }
    this.events.once('shutdown', () => { this.el?.remove(); this.offs.forEach((o) => o()); });

    if (data.kind === 'chapter' && ch) this.chapterTitle(ch.id, ch.title, ch.date, ch.weekday, ch.quote, day);
    else if (data.kind === 'chapterEnd' && ch) this.chapterEnd(ch.id, ch.title, day);
    else if (data.kind === 'card') this.lines(data.step?.lines || []);
    else if (data.kind === 'choice') this.choice(data.step!);
  }

  waitAction(cb: () => void, delay = 900) {
    let ready = false;
    setTimeout(() => (ready = true), delay);
    let fired = false;
    const fire = () => {
      if (!ready || fired || Input.lock) return;
      fired = true;
      Sound.sfx('click');
      cb();
    };
    this.offs.push(Input.on('action', fire));
    this.el?.addEventListener('click', fire);
  }

  chapterTitle(id: number, title: string, date: string, wd: string, quote: string, day: number) {
    Sound.bgm(day === 6 ? 'ending' : 'flight');
    Sound.ambience('');
    const el = h('div', 'screen card-screen chapter');
    el.innerHTML = `<div class="ch-num">Chapter ${id}</div><div class="ch-title">${esc(title)}</div>
      <div class="ch-date">${esc(date)} (${esc(wd)}) · ${dayLabel(day).split(' · ')[0]}</div>
      ${quote ? `<div class="ch-quote">${esc(fmt(quote))}</div>` : ''}<div class="tap">${Input.touch ? '화면을 터치해 계속' : 'Space 로 계속'}</div>`;
    UI.root.appendChild(el);
    this.el = el;
    requestAnimationFrame(() => el.classList.add('in'));
    Sound.sfx('chime');
    this.waitAction(() => Flow.runStep(false), 1400);
  }

  chapterEnd(id: number, title: string, day: number) {
    Sound.bgm('farewell');
    const ch = DB.chapters.find((c) => c.id === id)!;
    const maps = new Set(ch.steps.flatMap((s) => (s.map ? [s.map] : s.options ? s.options.map((o) => o.map) : [])));
    const mem = DB.memories.filter((m) => m.day === day);
    const got = mem.filter((m) => Save.d.memories.includes(m.id)).length;
    const ph = DB.photospots.filter((p) => p.day === day);
    const gotPh = ph.filter((p) => Save.d.photos[p.id]);
    const el = h('div', 'screen card-screen chend');
    el.innerHTML = `<div class="ch-num">Chapter ${id} 완료</div><div class="ch-title">${esc(title)}</div>
      <div class="ch-stats"><span>오늘의 사진 <b>${gotPh.length}/${ph.length}</b></span><span>추억 조각 <b>${got}/${mem.length}</b></span><span>방문한 곳 <b>${[...maps].filter((m) => Save.d.visited.includes(m)).length}</b></span></div>
      <div class="ch-pols">${gotPh.slice(0, 4).map((p, i) => `<div class="mini-pol" style="--r:${i * 5 - 7}deg"><img src="${Save.d.photos[p.id].img}" alt=""></div>`).join('') || `<div class="mini-pol" style="--r:-3deg"><img src="${postcardURL([...maps][0] || 'icn', '')}" alt=""></div>`}</div>
      <div class="ch-note">이 날의 장소들은 이제 '자유 여행'에서 언제든 다시 방문할 수 있어요.</div>
      <div class="tap">${Input.touch ? '화면을 터치해 계속' : 'Space 로 계속'}</div>`;
    UI.root.appendChild(el);
    this.el = el;
    requestAnimationFrame(() => el.classList.add('in'));
    Sound.sfx('success');
    this.waitAction(() => Flow.nextChapter(), 1200);
  }

  async lines(lines: string[]) {
    const id = this.runId;
    Sound.bgm('flight');
    const el = h('div', 'screen card-screen lines');
    UI.root.appendChild(el);
    this.el = el;
    for (const l of lines) {
      el.innerHTML = `<div class="line">${esc(fmt(l))}</div>`;
      requestAnimationFrame(() => el.classList.add('in'));
      await new Promise((r) => setTimeout(r, 2400));
      el.classList.remove('in');
      await new Promise((r) => setTimeout(r, 500));
    }
    if (id === this.runId && this.scene.isActive()) Flow.complete();
  }

  async choice(step: Step) {
    const opts = step.options || [];
    const i = await UI.ask(step.prompt || '어디로 갈까?', opts.map((o) => ({ label: o.label, desc: o.desc })));
    Flow.branch(opts[i].map);
  }
}
