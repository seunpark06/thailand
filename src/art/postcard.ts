// 장소별 픽셀아트 엽서 (실제 사진/스냅샷이 없을 때, 엔딩 회상 등에 사용)
import { makeCanvas, P, rng } from './pixel';
import { sky, skyline, seaScene, watArun, hills, palmRow, seoulWinter } from './backdrops';
import { PROPS } from './props';
import { drawText } from './font3';

type Kind = 'sea' | 'sunset' | 'city' | 'citynight' | 'watarun' | 'ruins' | 'market' | 'garden' | 'airport' | 'winter' | 'pool' | 'jazz' | 'room';

export const PLACE_KIND: Record<string, Kind> = {
  home: 'winter', icn: 'airport', bkk_arrival: 'airport', healthland: 'garden', pattaya_resort: 'pool', marina: 'sea', yacht: 'sunset',
  night_market: 'market', pattaya_room: 'room', hansar: 'city', cvs: 'city', bts: 'city', ayutthaya: 'ruins', tichuca: 'citynight',
  after_rain: 'garden', bubble: 'garden', lat_mayom: 'garden', chom_arun: 'watarun', saxpub: 'jazz', hansar_room: 'room',
  iconsiam: 'city', centralworld: 'city', dinner: 'citynight', bkk_depart: 'airport', icn_arrival: 'winter', flight: 'sunset',
};

function prop(p: P, name: string, x: number, y: number, v = '') {
  const d = PROPS[name];
  if (!d) return;
  const w = d.width ? d.width(v) : d.w;
  const sub = new P(p.x, p.ox + x - w / 2, p.oy + y - d.h);
  d.draw(sub, rng(7), v, w, d.h);
}

const cache = new Map<string, string>();

export function postcardURL(place: string, title = '', w = 160, h = 100): string {
  const k = `${place}|${title}|${w}`;
  const c0 = cache.get(k);
  if (c0) return c0;
  const kind = PLACE_KIND[place] || 'sea';
  const { c, x } = makeCanvas(w, h);
  const p = new P(x);
  const draw = (img: HTMLCanvasElement, dy = 0) => x.drawImage(img, 0, dy);
  switch (kind) {
    case 'sea': draw(seaScene(w, h, Math.round(h * 0.55), 'afternoon', null, 3)); draw(palmRow(w, 50, '#1f4a3a', 4, 70), h - 50); break;
    case 'sunset': draw(seaScene(w, h, Math.round(h * 0.6), 'sunset', h * 0.52, 5)); prop(p, 'yacht', w * 0.35, h * 0.86); break;
    case 'pool': draw(sky(w, h, 'noon')); p.r(0, h * 0.5, w, h * 0.5, '#e6f2f3'); p.r(10, h * 0.6, w - 20, h * 0.3, '#45c4e4'); for (let i = 0; i < 12; i++) p.r(14 + i * 12, h * 0.68 + (i % 3) * 6, 6, 1, '#a6eef8'); prop(p, 'palm_trunk', 18, h * 0.62); prop(p, 'palm_top', 25, h * 0.22); prop(p, 'parasol', w - 30, h * 0.6, '#ff7a59'); break;
    case 'city': draw(sky(w, h, 'noon')); draw(skyline(w, Math.round(h * 0.7), 6, { night: false, tall: true }), Math.round(h * 0.3)); break;
    case 'citynight': draw(sky(w, h, 'night', 40)); draw(skyline(w, Math.round(h * 0.75), 8, { night: true, tall: true }), Math.round(h * 0.25)); break;
    case 'watarun': draw(watArun(w, h, Math.round(h * 0.72))); break;
    case 'ruins': draw(sky(w, h, 'sunset')); draw(hills(w, 40, '#6a3a5a', 3, 0.6), h - 40); prop(p, 'prang', w * 0.5, h - 4); prop(p, 'chedi', w * 0.22, h - 4); prop(p, 'chedi', w * 0.8, h - 4); break;
    case 'market': draw(sky(w, h, 'night', 30)); p.r(0, h * 0.75, w, h * 0.25, '#6a4a3a'); prop(p, 'stall', 30, h - 6, 'food|#e8553e'); prop(p, 'stall', 80, h - 6, 'souvenir|#c08ae0'); prop(p, 'stall', 130, h - 6, 'drink|#ffb03a'); for (let i = 0; i < w; i += 12) { p.r(i + 4, 18 + Math.sin(i) * 3, 4, 5, ['#e8453a', '#ffd36a', '#ff7ab0'][i % 3]); } break;
    case 'garden': draw(sky(w, h, 'morning')); p.r(0, h * 0.6, w, h * 0.4, '#79c35f'); p.r(0, h * 0.78, w, h * 0.22, '#3d8a6e'); prop(p, 'tree', 30, h * 0.75); prop(p, 'plumeria', 120, h * 0.72); prop(p, 'boat', 80, h - 4, 'fruit'); break;
    case 'airport': draw(sky(w, h, 'sunset')); p.r(0, h * 0.7, w, h * 0.3, '#8a92a6'); prop(p, 'plane', w * 0.5, h * 0.78); break;
    case 'winter': draw(seoulWinter(w, h)); for (let i = 0; i < 40; i++) p.px(rng(i)() * w, rng(i + 9)() * h, '#ffffff'); break;
    case 'jazz': p.r(0, 0, w, h, '#2a1a20'); prop(p, 'piano', 40, h - 14); prop(p, 'drums', 110, h - 16); p.r(70, 30, 8, 40, '#f2c14e'); x.globalAlpha = 0.25; p.ellipse(75, 40, 40, 30, '#ffb060'); x.globalAlpha = 1; drawText(p, 'JAZZ', 60, 10, '#ffb03a', 2); break;
    case 'room': draw(sky(w, h, 'morning')); p.r(0, 0, w, h * 0.55, '#f4e8d0'); p.r(20, 10, 50, 30, '#7fd0f5'); p.r(44, 10, 2, 30, '#f4e8d0'); p.r(0, h * 0.55, w, h * 0.45, '#a8693f'); prop(p, 'bed', 110, h - 6); break;
  }
  // 엽서 테두리 + 우표
  x.strokeStyle = '#fbf7ef';
  x.lineWidth = 4;
  x.strokeRect(2, 2, w - 4, h - 4);
  p.r(w - 24, 6, 18, 22, '#fbf7ef');
  p.r(w - 22, 8, 14, 18, '#e8453a');
  p.r(w - 19, 12, 8, 8, '#ffd36a');
  if (title) {
    p.r(6, h - 16, Math.min(w - 12, title.length * 4 + 8), 11, 'rgba(20,16,40,0.55)' as string);
    drawText(p, title, 10, h - 13, '#ffffff');
  }
  const url = c.toDataURL();
  cache.set(k, url);
  return url;
}
