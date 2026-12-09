// 캐리어 짐 싸기 퍼즐: 여행 중 산 기념품/짐을 격자 캐리어에 테트리스처럼 넣기
import Phaser from 'phaser';
import { setupView, VW, VH, canvasTex, playerKeys } from './common';
import { makeCanvas, P } from '../art/pixel';
import { ensureIcon } from '../art/icons';
import { DB } from '../core/data';
import { Save } from '../core/save';
import { Sound } from '../core/audio';
import { Input } from '../core/input';
import { UI } from '../ui/ui';
import { finishMini, hintBar, MiniData } from './mini';

const GW = 10;
const GH = 7;
const CELL = 12;
const GX = 132;
const GY = 30;

interface Piece { id: string; name: string; w: number; h: number; icon: string; x: number; y: number; placed: boolean; o?: Phaser.GameObjects.Container }

const BASE = ['clothes', 'clothes2', 'swimsuit', 'sunscreen', 'charger', 'powerbank'];

export class SuitcaseScene extends Phaser.Scene {
  d!: MiniData;
  pieces: Piece[] = [];
  grid: (number | null)[][] = [];
  sel = 0;
  cx = 0;
  cy = 0;
  rot = false;
  ghost!: Phaser.GameObjects.Graphics;
  tray!: Phaser.GameObjects.Container;
  label!: Phaser.GameObjects.Text;
  done = false;
  carry: string[] = [];
  private hint?: HTMLElement;
  private keyH?: (e: KeyboardEvent) => void;
  private offs: (() => void)[] = [];
  constructor() {
    super('Suitcase');
  }

  create(data: MiniData) {
    this.d = data;
    this.done = false;
    this.carry = [];
    this.sel = 0;
    this.cx = 0;
    this.cy = 0;
    this.rot = false;
    this.offs = [];
    this.grid = Array.from({ length: GH }, () => Array(GW).fill(null));
    setupView(this, '#f4e8d0');
    UI.showHud(false);
    Input.setTouchVisible(true);
    Sound.bgm('farewell');
    Sound.ambience('');
    // 호텔 방 바닥 + 침대
    this.add.image(0, 0, canvasTex(this, 'sc_room', () => {
      const { c, x } = makeCanvas(VW, VH);
      const p = new P(x);
      p.r(0, 0, VW, VH, '#c08a5a');
      for (let y = 0; y < VH; y += 8) { p.r(0, y, VW, 1, '#a8744a'); for (let xx = (y / 8) % 2 ? 0 : 20; xx < VW; xx += 40) p.r(xx, y, 1, 8, '#a8744a'); }
      // 러그
      p.r(118, 18, 152, 110, '#e8d8b8'); p.r(120, 20, 148, 106, '#f4ecd8');
      // 트레이(침대 위)
      p.r(6, 18, 106, 150, '#fbf7ef'); p.r(6, 18, 106, 8, '#e8dcc8'); p.r(10, 30, 98, 134, '#f4ecdf');
      return c;
    })).setOrigin(0);
    // 캐리어
    this.add.image(GX - 8, GY - 12, canvasTex(this, 'sc_case', () => {
      const W = GW * CELL + 16, H = GH * CELL + 22;
      const { c, x } = makeCanvas(W, H);
      const p = new P(x);
      p.r(0, 4, W, H - 4, '#d85a7a'); p.r(2, 6, W - 4, H - 8, '#ff8fa3');
      p.r(W / 2 - 14, 0, 28, 6, '#5a3a4a');
      p.r(6, 10, W - 12, H - 16, '#fde8ee');
      for (let i = 0; i <= GW; i++) p.r(8 + i * CELL, 12, 1, GH * CELL, '#f2c8d4');
      for (let j = 0; j <= GH; j++) p.r(8, 12 + j * CELL, GW * CELL, 1, '#f2c8d4');
      return c;
    })).setOrigin(0);
    this.ghost = this.add.graphics().setDepth(20);
    this.label = this.add.text(GX, GY + GH * CELL + 14, '', { fontFamily: 'Galmuri9', fontSize: '8px', color: '#2b1e2e', resolution: 4 }).setDepth(30);
    const { me } = playerKeys();
    this.add.sprite(290, 166, me, 34).setOrigin(0.5, 1).setDepth(25);
    this.buildPieces();
    this.drawTray();
    // 입력
    this.keyH = (e: KeyboardEvent) => {
      if (this.done || Input.lock) return;
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') this.cx--;
      else if (k === 'arrowright' || k === 'd') this.cx++;
      else if (k === 'arrowup' || k === 'w') this.cy--;
      else if (k === 'arrowdown' || k === 's') this.cy++;
      else if (k === 'r') this.rotate();
      else if (k === 'q' || k === '[') this.cycle(-1);
      else if (k === 'e' || k === ']' || k === 'tab') { e.preventDefault(); this.cycle(1); }
      else if (k === 'backspace') this.undo();
      else return;
      this.clampCursor();
    };
    window.addEventListener('keydown', this.keyH);
    this.offs.push(Input.on('action', () => this.place()));
    this.input.on('pointermove', (pt: Phaser.Input.Pointer) => {
      const gx = Math.floor((pt.worldX - GX) / CELL), gy = Math.floor((pt.worldY - GY) / CELL);
      if (gx >= 0 && gy >= 0 && gx < GW && gy < GH) { this.cx = gx; this.cy = gy; this.clampCursor(); }
    });
    this.input.on('pointerdown', (pt: Phaser.Input.Pointer) => {
      const gx = Math.floor((pt.worldX - GX) / CELL), gy = Math.floor((pt.worldY - GY) / CELL);
      if (gx >= 0 && gy >= 0 && gx < GW && gy < GH) { this.cx = gx; this.cy = gy; this.clampCursor(); this.place(); }
    });
    this.hint = hintBar(`방향키/마우스로 위치 · <b>Space/클릭</b> 넣기 · <b>R</b> 회전 · <b>Q/E</b> 물건 바꾸기 · Backspace 빼기 <button class="pbtn mini rot">회전</button><button class="pbtn mini nxt">다음 물건</button><button class="pbtn mini auto">정리 도와줘</button>`);
    this.hint.querySelector('.rot')!.addEventListener('click', () => this.rotate());
    this.hint.querySelector('.nxt')!.addEventListener('click', () => this.cycle(1));
    this.hint.querySelector('.auto')!.addEventListener('click', () => this.autoPack());
    this.events.once('shutdown', () => { if (this.keyH) window.removeEventListener('keydown', this.keyH); this.hint?.remove(); this.offs.forEach((o) => o()); });
    this.cameras.main.fadeIn(600);
    this.intro();
  }

  async intro() {
    const { other } = playerKeys();
    if (!this.d.free) await UI.say(DB.dialogues.events['suitcase_intro'] || [{ who: other, text: '산 것들 다 들어가려나…? 차곡차곡 넣어 보자!' }]);
  }

  buildPieces() {
    const ids: string[] = [...BASE];
    for (const [id, n] of Object.entries(Save.d.items)) {
      const it = DB.items[id];
      if (!it || !it.size || BASE.includes(id)) continue;
      for (let i = 0; i < Math.min(n, 2); i++) ids.push(id);
    }
    // 너무 많으면 면적 70%까지만 (나머지는 기내용 가방으로)
    let area = 0;
    const max = GW * GH * 0.72;
    this.pieces = [];
    for (const id of ids) {
      const it = DB.items[id];
      if (!it) continue;
      const [w, h] = it.size || [2, 2];
      if (area + w * h > max) { this.carry.push(it.name); continue; }
      area += w * h;
      this.pieces.push({ id, name: it.name, w, h, icon: ensureIcon(this, it.shape, it.c, it.c2), x: -1, y: -1, placed: false });
    }
    this.pieces.sort((a, b) => b.w * b.h - a.w * a.h);
  }

  drawTray() {
    this.tray?.destroy();
    this.tray = this.add.container(0, 0).setDepth(10);
    let x = 12, y = 32, rowH = 0;
    this.pieces.forEach((p, i) => {
      if (p.placed) return;
      const w = p.w * 8, h = p.h * 8;
      if (x + w > 108) { x = 12; y += rowH + 4; rowH = 0; }
      const box = this.add.rectangle(x, y, w, h, i === this.sel ? 0xffe08a : 0xffffff, 1).setOrigin(0).setStrokeStyle(1, i === this.sel ? 0xe8453a : 0xb8a890);
      const ic = this.add.image(x + w / 2, y + h / 2, p.icon).setScale(Math.min(w, h) / 20);
      box.setInteractive().on('pointerdown', (_pt: unknown, _x: unknown, _y: unknown, ev: Phaser.Types.Input.EventData) => { ev.stopPropagation(); this.sel = i; this.rot = false; this.drawTray(); });
      this.tray.add([box, ic]);
      x += w + 4;
      rowH = Math.max(rowH, h);
    });
    const left = this.pieces.filter((p) => !p.placed).length;
    this.add.text(12, 22, '', {}).destroy();
    this.tray.add(this.add.text(12, 20, `남은 짐 ${left}개`, { fontFamily: 'Galmuri9', fontSize: '8px', color: '#2b1e2e', resolution: 4 }));
  }

  get cur() {
    const p = this.pieces[this.sel];
    return p && !p.placed ? p : undefined;
  }
  dims(p: Piece) {
    return this.rot ? [p.h, p.w] : [p.w, p.h];
  }

  cycle(d: number) {
    const n = this.pieces.length;
    for (let k = 1; k <= n; k++) {
      const i = (this.sel + d * k + n * 4) % n;
      if (!this.pieces[i].placed) { this.sel = i; break; }
    }
    this.rot = false;
    Sound.sfx('click');
    this.drawTray();
  }
  rotate() {
    this.rot = !this.rot;
    Sound.sfx('click');
    this.clampCursor();
  }
  clampCursor() {
    const p = this.cur;
    if (!p) return;
    const [w, h] = this.dims(p);
    this.cx = Phaser.Math.Clamp(this.cx, 0, GW - w);
    this.cy = Phaser.Math.Clamp(this.cy, 0, GH - h);
  }

  fits(x: number, y: number, w: number, h: number) {
    if (x < 0 || y < 0 || x + w > GW || y + h > GH) return false;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (this.grid[y + j][x + i] !== null) return false;
    return true;
  }

  put(idx: number, x: number, y: number, w: number, h: number) {
    const p = this.pieces[idx];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.grid[y + j][x + i] = idx;
    p.placed = true;
    p.x = x;
    p.y = y;
    const c = this.add.container(GX + x * CELL, GY + y * CELL).setDepth(15);
    const bg = this.add.rectangle(0, 0, w * CELL - 1, h * CELL - 1, 0xfff6e0).setOrigin(0).setStrokeStyle(1, 0x8a6a5a);
    const ic = this.add.image((w * CELL) / 2, (h * CELL) / 2, p.icon).setScale(Math.min(w, h) * CELL / 18);
    c.add([bg, ic]);
    c.setScale(1.2);
    this.tweens.add({ targets: c, scale: 1, duration: 140 });
    p.o = c;
  }

  place() {
    if (this.done || Input.lock) return;
    const p = this.cur;
    if (!p) return;
    const [w, h] = this.dims(p);
    if (!this.fits(this.cx, this.cy, w, h)) { Sound.sfx('fail'); this.cameras.main.shake(80, 0.004); return; }
    this.put(this.sel, this.cx, this.cy, w, h);
    Sound.sfx('pick');
    this.afterPlace();
  }

  afterPlace() {
    this.rot = false;
    if (this.pieces.every((q) => q.placed)) { this.drawTray(); this.complete(); return; }
    this.cycle(1);
  }

  undo() {
    const placed = this.pieces.map((p, i) => [p, i] as const).filter(([p]) => p.placed);
    const last = placed[placed.length - 1];
    if (!last) return;
    const [p, i] = last;
    for (let j = 0; j < GH; j++) for (let k = 0; k < GW; k++) if (this.grid[j][k] === i) this.grid[j][k] = null;
    p.placed = false;
    p.o?.destroy();
    this.sel = i;
    this.drawTray();
  }

  /** 남은 짐 자동 정리 (못 넣는 건 기내용 가방으로) */
  autoPack() {
    if (this.done) return;
    this.pieces.forEach((p, idx) => {
      if (p.placed) return;
      for (const r of [false, true]) {
        const [w, h] = r ? [p.h, p.w] : [p.w, p.h];
        for (let y = 0; y <= GH - h; y++) for (let x = 0; x <= GW - w; x++) {
          if (p.placed) return;
          if (this.fits(x, y, w, h)) { this.put(idx, x, y, w, h); return; }
        }
      }
      if (!p.placed) { p.placed = true; this.carry.push(p.name); }
    });
    Sound.sfx('pick');
    this.drawTray();
    this.complete();
  }

  update() {
    const g = this.ghost;
    g.clear();
    const p = this.cur;
    if (!p || this.done) { this.label.setText(''); return; }
    const [w, h] = this.dims(p);
    const ok = this.fits(this.cx, this.cy, w, h);
    g.fillStyle(ok ? 0x6ad78a : 0xe8453a, 0.35);
    g.fillRect(GX + this.cx * CELL, GY + this.cy * CELL, w * CELL, h * CELL);
    g.lineStyle(1, ok ? 0x2f8a5e : 0xe8453a, 1);
    g.strokeRect(GX + this.cx * CELL + 0.5, GY + this.cy * CELL + 0.5, w * CELL - 1, h * CELL - 1);
    this.label.setText(`${p.name} (${w}×${h})`);
  }

  async complete() {
    if (this.done) return;
    this.done = true;
    Sound.sfx('success');
    const { me, other } = playerKeys();
    Save.flag('packed');
    await UI.say([
      { who: 'narration', text: '딸깍. 캐리어가 닫혔다.' },
      ...(this.carry.length ? [{ who: other, text: `${this.carry.slice(0, 3).join(', ')}${this.carry.length > 3 ? ' 등' : ''}은 기내용 가방에 넣자.` }] : []),
      { who: me, text: '올 때보다 무거워졌어. 추억이 들어서 그런가 봐.' },
    ]);
    finishMini(this, this.d);
  }
}
