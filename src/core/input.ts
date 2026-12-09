// 키보드(방향키/WASD) + 모바일 가상 조이스틱 + 액션 버튼 통합 입력
import { Sound } from './audio';

type Handler = () => void;

class InputMgr {
  keys = new Set<string>();
  joy = { x: 0, y: 0, active: false };
  private listeners: Record<string, Set<Handler>> = { action: new Set(), cancel: new Set(), menu: new Set(), album: new Set(), any: new Set() };
  /** 모달 UI 가 열려 있으면 월드 입력 차단 */
  lock = 0;
  touch = false;
  joyEl?: HTMLElement;

  init(root: HTMLElement) {
    window.addEventListener('keydown', (e) => {
      Sound.unlock();
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (e.repeat) { this.keys.add(k); return; }
      this.keys.add(k);
      this.emit('any');
      if (k === ' ' || k === 'enter' || k === 'z' || k === 'e') this.emit('action');
      if (k === 'escape' || k === 'x' || k === 'backspace') this.emit('cancel');
      if (k === 'm' || k === 'tab') { e.preventDefault(); this.emit('menu'); }
      if (k === 'p' || k === 'q') this.emit('album');
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
    const unlock = () => Sound.unlock();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('touchstart', unlock, { passive: true });
    this.touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    this.buildTouch(root);
  }

  on(ev: 'action' | 'cancel' | 'menu' | 'album' | 'any', h: Handler) {
    this.listeners[ev].add(h);
    return () => this.listeners[ev].delete(h);
  }
  emit(ev: string) {
    for (const h of [...(this.listeners[ev] || [])]) h();
  }

  down(...ks: string[]) {
    return ks.some((k) => this.keys.has(k));
  }

  /** 정규화된 이동 벡터 + 달리기 여부 */
  dir() {
    let x = 0, y = 0;
    if (this.down('arrowleft', 'a')) x -= 1;
    if (this.down('arrowright', 'd')) x += 1;
    if (this.down('arrowup', 'w')) y -= 1;
    if (this.down('arrowdown', 's')) y += 1;
    let run = this.down('shift');
    if (this.joy.active) {
      const m = Math.hypot(this.joy.x, this.joy.y);
      if (m > 0.2) {
        x = this.joy.x / m;
        y = this.joy.y / m;
        run = m > 0.85;
      }
    } else if (x && y) {
      x *= Math.SQRT1_2;
      y *= Math.SQRT1_2;
    }
    if (this.lock > 0) return { x: 0, y: 0, run: false };
    return { x, y, run };
  }

  setTouchVisible(v: boolean) {
    const el = document.getElementById('touch');
    if (el) el.style.display = v && this.touch ? 'block' : 'none';
  }

  private buildTouch(root: HTMLElement) {
    const wrap = document.createElement('div');
    wrap.id = 'touch';
    wrap.innerHTML = `
      <div class="joy"><div class="joy-base"></div><div class="joy-knob"></div></div>
      <button class="tbtn tbtn-a" aria-label="상호작용">A</button>
      <button class="tbtn tbtn-b" aria-label="달리기/취소">B</button>`;
    root.appendChild(wrap);
    wrap.style.display = this.touch ? 'block' : 'none';
    const joy = wrap.querySelector('.joy') as HTMLElement;
    const knob = wrap.querySelector('.joy-knob') as HTMLElement;
    let id: number | null = null;
    let cx = 0, cy = 0;
    const R = 40;
    const move = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      let dx = e.clientX - cx, dy = e.clientY - cy;
      const rect = joy.getBoundingClientRect();
      const r = rect.width * 0.4 || R;
      const m = Math.hypot(dx, dy);
      if (m > r) { dx = (dx / m) * r; dy = (dy / m) * r; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.joy.x = dx / r;
      this.joy.y = dy / r;
      this.joy.active = true;
    };
    const end = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = null;
      this.joy = { x: 0, y: 0, active: false };
      knob.style.transform = '';
    };
    joy.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      id = e.pointerId;
      const rect = joy.getBoundingClientRect();
      cx = rect.left + rect.width / 2;
      cy = rect.top + rect.height / 2;
      joy.setPointerCapture(e.pointerId);
      move(e);
    });
    joy.addEventListener('pointermove', move);
    joy.addEventListener('pointerup', end);
    joy.addEventListener('pointercancel', end);
    const a = wrap.querySelector('.tbtn-a') as HTMLElement;
    const b = wrap.querySelector('.tbtn-b') as HTMLElement;
    a.addEventListener('pointerdown', (e) => { e.preventDefault(); this.emit('any'); this.emit('action'); });
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.keys.add('shift'); this.emit('cancel'); });
    b.addEventListener('pointerup', () => this.keys.delete('shift'));
    b.addEventListener('pointercancel', () => this.keys.delete('shift'));
    this.joyEl = wrap;
  }
}

export const Input = new InputMgr();
