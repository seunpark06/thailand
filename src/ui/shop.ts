// 상점 UI: 한정된 바트로 음식/기념품 구매
import { DB } from '../core/data';
import { Save } from '../core/save';
import { Sound } from '../core/audio';
import { Input } from '../core/input';
import { iconURL } from '../art/icons';
import { UI, h, esc } from './ui';

export function walletOf(shopId: string) {
  const s = DB.shops[shopId];
  const key = (s as { wallet?: string }).wallet || shopId;
  if (Save.d.baht[key] === undefined) Save.d.baht[key] = s.budget;
  return key;
}

export function openShop(shopId: string): Promise<number> {
  const shop = DB.shops[shopId];
  if (!shop) return Promise.resolve(0);
  const wallet = walletOf(shopId);
  const cheapest = Math.min(...shop.items.map((id) => DB.items[id]?.price ?? 0));
  if (Save.d.baht[wallet] < cheapest) {
    // 지갑이 비면 막히지 않도록 ATM 에서 조금 더 뽑기
    Save.d.baht[wallet] = Math.max(Save.d.baht[wallet], Math.round(shop.budget / 2));
    Save.write();
    setTimeout(() => UI.toast('ATM에서 바트를 조금 더 뽑았어요', 2200), 300);
  }
  return new Promise((resolve) => {
    let bought = 0;
    let sel = 0;
    const wrap = h('div', 'shop');
    wrap.innerHTML = `<div class="shop-head"><div class="shop-title">${esc(shop.title)}</div><div class="wallet"></div></div>
      ${shop.intro ? `<div class="shop-intro">${esc(shop.intro)}</div>` : ''}
      <div class="shop-grid"></div><div class="shop-foot"><span class="bag"></span><button class="pbtn done">다 골랐어요</button></div>`;
    const grid = wrap.querySelector('.shop-grid')!;
    const cards: HTMLElement[] = [];
    const upd = () => {
      (wrap.querySelector('.wallet') as HTMLElement).innerHTML = `남은 돈 <b>฿${Save.d.baht[wallet].toLocaleString()}</b>`;
      cards.forEach((c, i) => {
        const id = shop.items[i];
        const it = DB.items[id];
        c.classList.toggle('sel', i === sel);
        c.classList.toggle('poor', (it.price || 0) > Save.d.baht[wallet]);
        const n = Save.d.items[id] || 0;
        (c.querySelector('.own') as HTMLElement).textContent = n ? `보유 ${n}` : '';
      });
      (wrap.querySelector('.bag') as HTMLElement).textContent = bought ? `이번에 ${bought}개 샀어요` : '마음에 드는 걸 골라 보세요';
    };
    shop.items.forEach((id, i) => {
      const it = DB.items[id];
      if (!it) return;
      const c = h('button', 'shop-item', `<img src="${iconURL(it.shape, it.c, it.c2)}" alt=""><b>${esc(it.name)}</b><span class="price">฿${it.price}</span><small>${esc(it.desc || '')}</small><i class="own"></i>`);
      c.addEventListener('click', () => { sel = i; buy(); });
      c.addEventListener('pointerenter', () => { sel = i; upd(); });
      grid.appendChild(c);
      cards.push(c);
    });
    const buy = () => {
      const id = shop.items[sel];
      const it = DB.items[id];
      if (!it) return;
      if ((it.price || 0) > Save.d.baht[wallet]) {
        Sound.sfx('fail');
        UI.toast('바트가 부족해요…', 1400);
        return;
      }
      Save.d.baht[wallet] -= it.price || 0;
      Save.addItem(id);
      bought++;
      Sound.sfx('coin');
      cards[sel].classList.add('pop');
      setTimeout(() => cards[sel]?.classList.remove('pop'), 300);
      upd();
    };
    const m = UI.modal('shop-modal', wrap, {
      onClose: () => {
        window.removeEventListener('keydown', key);
        offA();
        resolve(bought);
      },
    });
    wrap.querySelector('.done')!.addEventListener('click', () => { Sound.sfx('click'); m.close(); });
    const cols = () => (window.innerWidth < 700 ? 2 : 3);
    const key = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      const n = cards.length;
      if (k === 'arrowright' || k === 'd') sel = (sel + 1) % n;
      else if (k === 'arrowleft' || k === 'a') sel = (sel + n - 1) % n;
      else if (k === 'arrowdown' || k === 's') sel = Math.min(n - 1, sel + cols());
      else if (k === 'arrowup' || k === 'w') sel = Math.max(0, sel - cols());
      else return;
      Sound.sfx('click');
      upd();
    };
    window.addEventListener('keydown', key);
    const offA = Input.on('action', buy);
    Sound.sfx('open');
    upd();
  });
}
