// DOM 오버레이 UI: 대화창, HUD, 토스트, 선택지, 폴라로이드, 페이드 등.
// 한글 텍스트를 선명하게 보여주기 위해 텍스트 UI 는 DOM(갈무리 픽셀 폰트)으로 그립니다.
import { DB, Line, Memory, dayLabel } from '../core/data';
import { Input } from '../core/input';
import { Sound } from '../core/audio';
import { Save } from '../core/save';
import { charCanvases, FW } from '../art/characters';
import { iconURL } from '../art/icons';

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  return e;
}

export function esc(s: string) {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}

/** 대사 안의 {player} {partner} 등 치환 */
export function fmt(s: string) {
  const p = Save.d.settings.player;
  const me = DB.characters[p]?.name || '세은';
  const other = DB.characters[p === 'seeun' ? 'euna' : 'seeun']?.name || '은아';
  return s.replace(/\{player\}/g, me).replace(/\{partner\}/g, other);
}

export function portraitURL(key: string, frame = 0) {
  const src = charCanvases[key];
  if (!src) return '';
  const c = document.createElement('canvas');
  c.width = 14;
  c.height = 13;
  const x = c.getContext('2d')!;
  const fx = (frame % 8) * FW, fy = Math.floor(frame / 8) * 24;
  x.drawImage(src, fx + 1, fy + 0, 14, 13, 0, 0, 14, 13);
  return c.toDataURL();
}

class UIManager {
  root!: HTMLElement;
  hud!: HTMLElement;
  promptEl!: HTMLElement;
  dialogEl!: HTMLElement;
  toastEl!: HTMLElement;
  fadeEl!: HTMLElement;
  layer!: HTMLElement;
  objEl!: HTMLElement;
  private dialogOpen = false;
  onMenu: (() => void) | null = null;
  onAlbum: (() => void) | null = null;

  init() {
    this.root = document.getElementById('ui')!;
    this.root.innerHTML = '';
    this.hud = h('div', 'hud hidden');
    this.hud.innerHTML = `
      <div class="hud-place"><div class="hud-day"></div><div class="hud-name"></div><div class="hud-clock"></div></div>
      <div class="hud-obj"></div>
      <div class="hud-btns">
        <button class="pbtn hud-album" title="추억 앨범 (P)"><span class="ico-cam"></span>앨범</button>
        <button class="pbtn hud-menu" title="메뉴 (M)">메뉴</button>
      </div>`;
    this.objEl = this.hud.querySelector('.hud-obj')!;
    this.hud.querySelector('.hud-album')!.addEventListener('click', () => { Sound.sfx('click'); this.onAlbum?.(); });
    this.hud.querySelector('.hud-menu')!.addEventListener('click', () => { Sound.sfx('click'); this.onMenu?.(); });
    this.promptEl = h('div', 'prompt hidden');
    this.promptEl.addEventListener('pointerdown', (e) => { e.preventDefault(); Input.emit('action'); });
    this.dialogEl = h('div', 'dialog hidden');
    this.toastEl = h('div', 'toasts');
    this.layer = h('div', 'layer');
    this.fadeEl = h('div', 'fade');
    this.root.append(this.hud, this.promptEl, this.dialogEl, this.toastEl, this.layer, this.fadeEl);
    const sync = () => this.sync();
    window.addEventListener('resize', sync);
    window.addEventListener('orientationchange', () => setTimeout(sync, 200));
    setInterval(sync, 1000);
    sync();
    Input.on('menu', () => { if (!Input.lock && !this.hud.classList.contains('hidden')) this.onMenu?.(); });
    Input.on('album', () => { if (!Input.lock && !this.hud.classList.contains('hidden')) this.onAlbum?.(); });
  }

  sync() {
    const canvas = document.querySelector('#game canvas') as HTMLCanvasElement | null;
    if (!canvas) return;
    const r = canvas.getBoundingClientRect();
    const s = this.root.style;
    s.left = r.left + 'px';
    s.top = r.top + 'px';
    s.width = r.width + 'px';
    s.height = r.height + 'px';
    s.setProperty('--u', r.height / 360 + 'px');
  }

  // ----- HUD -----
  showHud(v: boolean) {
    this.hud.classList.toggle('hidden', !v);
    Input.setTouchVisible(v);
  }
  setPlace(name: string, day: number, clock = '') {
    this.hud.querySelector('.hud-name')!.textContent = name;
    this.hud.querySelector('.hud-day')!.textContent = day ? dayLabel(day) : '자유 여행';
    this.hud.querySelector('.hud-clock')!.textContent = clock;
  }
  setObjectives(list: { text: string; done: boolean }[]) {
    this.objEl.innerHTML = list.length
      ? list.map((o) => `<div class="obj ${o.done ? 'done' : ''}"><i></i>${esc(fmt(o.text))}</div>`).join('')
      : '';
    this.objEl.classList.toggle('hidden', !list.length);
  }
  prompt(text: string | null) {
    if (!text) { this.promptEl.classList.add('hidden'); return; }
    const key = Input.touch ? 'A' : 'Space';
    this.promptEl.innerHTML = `<span class="key">${key}</span>${esc(fmt(text))}`;
    this.promptEl.classList.remove('hidden');
  }

  // ----- 대화 -----
  async say(lines: (Line | string)[]): Promise<void> {
    if (!lines.length) return;
    this.dialogOpen = true;
    Input.lock++;
    this.prompt(null);
    try {
      for (const raw of lines) {
        const L: Line = typeof raw === 'string' ? { who: 'narration', text: raw } : raw;
        await this.showLine(L);
      }
    } finally {
      this.dialogEl.classList.add('hidden');
      Input.lock = Math.max(0, Input.lock - 1);
      this.dialogOpen = false;
    }
  }

  private showLine(L0: Line) {
    const me = Save.d.settings.player;
    const L: Line = { ...L0, who: L0.who === 'player' ? me : L0.who === 'partner' ? (me === 'seeun' ? 'euna' : 'seeun') : L0.who };
    return new Promise<void>((resolve) => {
      const ch = DB.characters[L.who];
      const name = ch ? ch.name : L.who === 'narration' ? '' : L.who;
      const pic = ch ? portraitURL(L.who) : '';
      this.dialogEl.className = 'dialog' + (L.who === 'narration' ? ' narration' : '') + (pic ? ' has-pic' : '');
      this.dialogEl.innerHTML = `${pic ? `<div class="pic"><img src="${pic}" alt=""></div>` : ''}
        <div class="body">${name ? `<div class="name ${L.who}">${esc(name)}</div>` : ''}<div class="text"></div></div><div class="more">▼</div>`;
      const textEl = this.dialogEl.querySelector('.text') as HTMLElement;
      const full = fmt(L.text);
      let i = 0;
      let done = false;
      const speed = 28 / (Save.d.settings.textSpeed || 1);
      const timer = setInterval(() => {
        i++;
        textEl.textContent = full.slice(0, i);
        if (i % 3 === 0) Sound.sfx('type');
        if (i >= full.length) { clearInterval(timer); done = true; this.dialogEl.classList.add('ready'); }
      }, speed);
      const advance = () => {
        if (!done) {
          clearInterval(timer);
          textEl.textContent = full;
          done = true;
          this.dialogEl.classList.add('ready');
          return;
        }
        off();
        this.dialogEl.removeEventListener('pointerdown', click);
        Sound.sfx('click');
        resolve();
      };
      const click = (e: Event) => { e.preventDefault(); advance(); };
      const off = Input.on('action', advance);
      this.dialogEl.addEventListener('pointerdown', click);
    });
  }

  /** 선택지 */
  ask(question: string, options: { label: string; desc?: string }[]): Promise<number> {
    Input.lock++;
    this.prompt(null);
    return new Promise((resolve) => {
      const box = h('div', 'modal choice');
      box.innerHTML = `<div class="panel"><div class="q">${esc(fmt(question))}</div><div class="opts"></div></div>`;
      const opts = box.querySelector('.opts')!;
      let sel = 0;
      const btns: HTMLElement[] = [];
      const finish = (i: number) => {
        offs.forEach((o) => o());
        window.removeEventListener('keydown', key);
        box.remove();
        Input.lock = Math.max(0, Input.lock - 1);
        Sound.sfx('click');
        resolve(i);
      };
      options.forEach((o, i) => {
        const b = h('button', 'opt', `<b>${esc(fmt(o.label))}</b>${o.desc ? `<small>${esc(fmt(o.desc))}</small>` : ''}`);
        b.addEventListener('click', () => finish(i));
        b.addEventListener('pointerenter', () => { sel = i; upd(); });
        opts.appendChild(b);
        btns.push(b);
      });
      const upd = () => btns.forEach((b, i) => b.classList.toggle('sel', i === sel));
      upd();
      const key = (e: KeyboardEvent) => {
        const k = e.key.toLowerCase();
        if (k === 'arrowdown' || k === 's' || k === 'arrowright' || k === 'd') { sel = (sel + 1) % btns.length; upd(); Sound.sfx('click'); }
        if (k === 'arrowup' || k === 'w' || k === 'arrowleft' || k === 'a') { sel = (sel + btns.length - 1) % btns.length; upd(); Sound.sfx('click'); }
      };
      window.addEventListener('keydown', key);
      const offs = [Input.on('action', () => setTimeout(() => finish(sel), 0))];
      this.layer.appendChild(box);
    });
  }

  toast(html: string, ms = 2600, cls = '') {
    const t = h('div', 'toast ' + cls, html);
    this.toastEl.appendChild(t);
    requestAnimationFrame(() => t.classList.add('in'));
    setTimeout(() => { t.classList.remove('in'); setTimeout(() => t.remove(), 500); }, ms);
  }

  itemToast(id: string, prefix = '획득') {
    const it = DB.items[id];
    if (!it) return;
    this.toast(`<img class="ti" src="${iconURL(it.shape, it.c, it.c2)}"><span><small>${prefix}</small>${esc(it.name)}</span>`, 2200, 'item');
  }

  fade(to: 0 | 1, ms = 500): Promise<void> {
    return new Promise((r) => {
      this.fadeEl.style.transitionDuration = ms + 'ms';
      this.fadeEl.classList.toggle('on', to === 1);
      setTimeout(r, ms + 30);
    });
  }

  flash() {
    const f = h('div', 'flash');
    this.root.appendChild(f);
    setTimeout(() => f.remove(), 700);
  }

  /** 추억 조각 카드 */
  memoryCard(m: Memory, count: number, total: number): Promise<void> {
    Input.lock++;
    Sound.sfx('memory');
    return new Promise((resolve) => {
      const box = h('div', 'modal memcard');
      const place = DB.places[m.map]?.name || '';
      box.innerHTML = `<div class="card">
        <div class="mc-head"><span class="crystal"></span><span>추억 조각 ${count} / ${total}</span></div>
        <div class="mc-title">${esc(m.title)}</div>
        <div class="mc-meta">${esc(place)} · 2025.12.${16 + m.day}</div>
        <div class="mc-msg">${esc(fmt(m.message))}</div>
        <div class="mc-foot">${Input.touch ? '터치' : 'Space'} 로 닫기</div></div>`;
      this.layer.appendChild(box);
      requestAnimationFrame(() => box.classList.add('in'));
      let ready = false;
      setTimeout(() => (ready = true), 500);
      const close = () => {
        if (!ready) return;
        off();
        box.classList.remove('in');
        setTimeout(() => box.remove(), 300);
        Input.lock = Math.max(0, Input.lock - 1);
        resolve();
      };
      const off = Input.on('action', close);
      box.addEventListener('click', close);
    });
  }

  /** 폴라로이드 연출 */
  polaroid(img: string, caption: string, date: string, real?: string): Promise<void> {
    Input.lock++;
    return new Promise((resolve) => {
      const box = h('div', 'modal polaroid-modal');
      box.innerHTML = `<div class="polaroid drop">
        <div class="ph"><img class="game" src="${img}" alt="">${real ? `<img class="real" src="${real}" alt="">` : ''}</div>
        <div class="cap">${esc(caption)}</div><div class="date">${esc(date)}</div>
        ${real ? '<div class="real-tag">실제 사진</div>' : ''}</div>
        <div class="hint">${Input.touch ? '터치' : 'Space'} 로 앨범에 붙이기</div>`;
      this.layer.appendChild(box);
      requestAnimationFrame(() => box.classList.add('in'));
      if (real) setTimeout(() => box.classList.add('show-real'), 2600);
      let ready = false;
      setTimeout(() => (ready = true), 900);
      const close = () => {
        if (!ready) return;
        off();
        box.classList.add('out');
        Sound.sfx('whoosh');
        setTimeout(() => box.remove(), 450);
        Input.lock = Math.max(0, Input.lock - 1);
        resolve();
      };
      const off = Input.on('action', close);
      box.addEventListener('click', close);
    });
  }

  /** 뷰파인더 프레임 */
  viewfinder(on: boolean, label = '') {
    let v = this.root.querySelector('.viewfinder') as HTMLElement | null;
    if (!on) { v?.remove(); return; }
    if (!v) {
      v = h('div', 'viewfinder', '<i class="c1"></i><i class="c2"></i><i class="c3"></i><i class="c4"></i><div class="rec"></div><div class="lbl"></div><div class="count"></div>');
      this.root.appendChild(v);
    }
    v.querySelector('.lbl')!.textContent = label;
    return v;
  }
  viewCount(n: string) {
    const v = this.root.querySelector('.viewfinder .count');
    if (v) v.textContent = n;
  }

  /** 범용 모달 */
  modal(cls: string, inner: HTMLElement | string, opts: { onClose?: () => void; closable?: boolean } = {}) {
    Input.lock++;
    const box = h('div', 'modal ' + cls);
    const panel = h('div', 'panel big');
    if (typeof inner === 'string') panel.innerHTML = inner;
    else panel.appendChild(inner);
    box.appendChild(panel);
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      off();
      box.remove();
      Input.lock = Math.max(0, Input.lock - 1);
      opts.onClose?.();
    };
    if (opts.closable !== false) {
      const x = h('button', 'pbtn close', '닫기');
      x.addEventListener('click', () => { Sound.sfx('click'); close(); });
      panel.appendChild(x);
    }
    const off = Input.on('cancel', () => { if (opts.closable !== false) close(); });
    this.layer.appendChild(box);
    return { box, panel, close };
  }

  /** 큰 자막 (이동 장면, 인트로) */
  caption(text: string, sub = '', cls = '') {
    const c = h('div', 'caption ' + cls, `${sub ? `<small>${esc(sub)}</small>` : ''}<span>${esc(fmt(text))}</span>`);
    this.root.appendChild(c);
    requestAnimationFrame(() => c.classList.add('in'));
    return {
      el: c,
      hide: () => { c.classList.remove('in'); setTimeout(() => c.remove(), 800); },
    };
  }

  clearLayer() {
    this.layer.innerHTML = '';
    this.root.querySelectorAll('.caption, .viewfinder, .screen').forEach((e) => e.remove());
    Input.lock = 0;
  }

  get busy() {
    return this.dialogOpen || Input.lock > 0;
  }
}

export const UI = new UIManager();
