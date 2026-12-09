// 추억 앨범: 날짜별 사진/장소/추억 조각/실제 일정, 여행 경로, 기념품, 수집률
import { DB, dayLabel } from '../core/data';
import { Save } from '../core/save';
import { Sound } from '../core/audio';
import { realPhotoFor } from '../core/photo';
import { iconURL } from '../art/icons';
import { postcardURL } from '../art/postcard';
import { UI, h, esc, fmt } from './ui';

export function stats() {
  const photos = DB.photospots.filter((s) => Save.d.photos[s.id]).length;
  const mems = DB.memories.filter((m) => Save.d.memories.includes(m.id)).length;
  const placeIds = Object.keys(DB.places).filter((k) => !k.startsWith('_'));
  const visited = placeIds.filter((p) => Save.d.visited.includes(p)).length;
  const total = DB.photospots.length + DB.memories.length;
  const pct = total ? Math.round(((photos + mems) / total) * 100) : 0;
  return { photos, photosTotal: DB.photospots.length, mems, memsTotal: DB.memories.length, visited, placesTotal: placeIds.length, pct };
}

function photoCard(spotId: string) {
  const s = DB.photospots.find((p) => p.id === spotId)!;
  const rec = Save.d.photos[spotId];
  const real = realPhotoFor(spotId);
  const el = h('button', 'pol' + (rec ? '' : ' locked'));
  const img = rec ? real || rec.img : postcardURL(s.map, '');
  el.innerHTML = `<div class="ph"><img src="${img}" alt="">${rec ? '' : '<span class="q">?</span>'}</div><div class="cap">${esc(rec ? s.title : '아직 찍지 않은 사진')}</div>`;
  el.style.setProperty('--r', ((spotId.length * 37) % 7) - 3 + 'deg');
  if (rec) el.addEventListener('click', () => zoom(spotId));
  return el;
}

function zoom(spotId: string) {
  const s = DB.photospots.find((p) => p.id === spotId)!;
  const rec = Save.d.photos[spotId];
  const real = realPhotoFor(spotId);
  Sound.sfx('open');
  let showReal = !!real;
  const box = h('div', 'zoom');
  const render = () => {
    box.innerHTML = `<div class="polaroid big"><div class="ph"><img src="${showReal && real ? real : rec.img}" alt=""></div>
      <div class="cap">${esc(s.title)}</div><div class="date">2025.12.${16 + s.day} · ${esc(DB.places[s.map]?.name || '')}</div>
      <div class="desc">${esc(fmt(s.caption))}</div></div>
      ${real ? `<button class="pbtn toggle">${showReal ? '게임 속 사진 보기' : '실제 사진 보기'}</button>` : ''}`;
    box.querySelector('.toggle')?.addEventListener('click', (e) => { e.stopPropagation(); showReal = !showReal; render(); });
  };
  render();
  const m = UI.modal('zoom-modal', box);
  box.addEventListener('click', () => m.close());
}

const ROUTE: [string, number, number, string][] = [
  ['icn', 40, 14, '인천'],
  ['bkk_arrival', 205, 150, '수완나품'],
  ['healthland', 222, 232, '파타야'],
  ['night_market', 236, 244, ''],
  ['hansar', 178, 150, '방콕'],
  ['ayutthaya', 160, 66, '아유타야'],
  ['tichuca', 192, 158, ''],
  ['lat_mayom', 140, 160, '랏마욤'],
  ['chom_arun', 166, 168, '왓아룬'],
  ['iconsiam', 170, 176, ''],
  ['bkk_depart', 205, 150, ''],
  ['icn_arrival', 40, 14, ''],
];

function routeCanvas() {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 280;
  const x = c.getContext('2d')!;
  x.imageSmoothingEnabled = false;
  // 바다
  x.fillStyle = '#7fc8e0';
  x.fillRect(0, 0, 320, 280);
  for (let i = 0; i < 60; i++) { x.fillStyle = '#9fd8ea'; x.fillRect((i * 53) % 320, (i * 97) % 280, 6, 1); }
  // 단순화한 태국 중부 해안선 (픽셀)
  x.fillStyle = '#f3d9a4';
  x.beginPath();
  x.moveTo(60, 0); x.lineTo(320, 0); x.lineTo(320, 280); x.lineTo(260, 280); x.lineTo(250, 250); x.lineTo(238, 222);
  x.lineTo(228, 200); x.lineTo(200, 186); x.lineTo(170, 190); x.lineTo(150, 200); x.lineTo(120, 196); x.lineTo(96, 230); x.lineTo(84, 280); x.lineTo(30, 280); x.lineTo(40, 180); x.lineTo(70, 110); x.lineTo(60, 0);
  x.fill();
  x.fillStyle = '#9fd07a';
  x.beginPath();
  x.moveTo(64, 0); x.lineTo(316, 0); x.lineTo(316, 276); x.lineTo(264, 276); x.lineTo(254, 248); x.lineTo(242, 222); x.lineTo(230, 204);
  x.lineTo(200, 190); x.lineTo(170, 194); x.lineTo(150, 204); x.lineTo(124, 200); x.lineTo(100, 232); x.lineTo(88, 276); x.lineTo(36, 276); x.lineTo(44, 182); x.lineTo(74, 110); x.lineTo(64, 0);
  x.fill();
  // 짜오프라야 강
  x.strokeStyle = '#5aa8c8';
  x.lineWidth = 3;
  x.beginPath(); x.moveTo(150, 0); x.quadraticCurveTo(170, 80, 160, 120); x.quadraticCurveTo(150, 160, 168, 190); x.stroke();
  // 경로
  const pts = ROUTE.filter(([id]) => Save.d.visited.includes(id) || id === 'icn');
  x.setLineDash([4, 3]);
  x.strokeStyle = '#e8453a';
  x.lineWidth = 2;
  x.beginPath();
  pts.forEach(([, px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py)));
  x.stroke();
  x.setLineDash([]);
  x.font = '11px Galmuri11, sans-serif';
  for (const [id, px, py, label] of ROUTE) {
    const v = Save.d.visited.includes(id);
    x.fillStyle = '#2b1e2e';
    x.fillRect(px - 4, py - 4, 8, 8);
    x.fillStyle = v ? '#ffd36a' : '#c8c0b0';
    x.fillRect(px - 3, py - 3, 6, 6);
    if (label) {
      x.fillStyle = '#2b1e2e';
      x.fillText(label, px + 7, py + 4);
    }
  }
  x.fillStyle = '#2b1e2e';
  x.fillText('↖ 대한민국', 6, 34);
  x.fillText('타이만', 120, 250);
  return c;
}

export function openAlbum(startTab = 'day1') {
  Sound.sfx('open');
  const st = stats();
  const wrap = h('div', 'album');
  const tabs = ['day1', 'day2', 'day3', 'day4', 'day5', 'day6', 'route', 'memories', 'items'];
  const tabName = (t: string) => (t.startsWith('day') ? `Day ${t.slice(3)}` : t === 'route' ? '여행 경로' : t === 'memories' ? '추억 조각' : '기념품');
  wrap.innerHTML = `<div class="album-head"><div class="album-title">추억 앨범 <small>2025.12.17 — 12.22</small></div>
    <div class="album-stats"><span>사진 <b>${st.photos}/${st.photosTotal}</b></span><span>추억 조각 <b>${st.mems}/${st.memsTotal}</b></span><span>방문 <b>${st.visited}/${st.placesTotal}</b></span><span class="pct">수집률 <b>${st.pct}%</b></span></div></div>
    <div class="album-tabs">${tabs.map((t) => `<button data-t="${t}">${tabName(t)}</button>`).join('')}</div><div class="album-body"></div>`;
  const body = wrap.querySelector('.album-body') as HTMLElement;
  const show = (t: string) => {
    wrap.querySelectorAll('.album-tabs button').forEach((b) => b.classList.toggle('on', (b as HTMLElement).dataset.t === t));
    body.innerHTML = '';
    body.scrollTop = 0;
    if (t.startsWith('day')) {
      const day = +t.slice(3);
      const head = h('div', 'day-head', `<b>${dayLabel(day)}</b> <span>${esc(DB.chapters.find((c) => c.day === day)?.title || '')}</span>`);
      body.appendChild(head);
      const places = Object.entries(DB.places).filter(([k, p]) => !k.startsWith('_') && p.day === day);
      const pl = h('div', 'places');
      for (const [id, p] of places) {
        const v = Save.d.visited.includes(id);
        pl.appendChild(h('span', 'place' + (v ? ' v' : ''), `${v ? '●' : '○'} ${esc(p.name)}${p.clock ? ` <small>${esc(p.clock)}</small>` : ''}`));
      }
      body.appendChild(pl);
      const grid = h('div', 'pol-grid');
      DB.photospots.filter((s) => s.day === day).forEach((s) => grid.appendChild(photoCard(s.id)));
      if (grid.children.length) body.appendChild(grid);
      const mems = DB.memories.filter((m) => m.day === day);
      if (mems.length) {
        const ml = h('div', 'mem-list');
        for (const m of mems) {
          const got = Save.d.memories.includes(m.id);
          ml.appendChild(h('div', 'mem' + (got ? '' : ' locked'), got ? `<span class="crystal"></span><div><b>${esc(m.title)}</b><p>${esc(fmt(m.message))}</p></div>` : `<span class="crystal off"></span><div><b>???</b><p>${esc(DB.places[m.map]?.name || '')} 어딘가에 남아 있는 추억</p></div>`));
        }
        body.appendChild(ml);
      }
      const it = DB.itinerary.filter((i) => i.day === day);
      if (it.length) {
        const tl = h('div', 'itin', `<div class="itin-h">실제 여행 일정 (Notion 계획표)</div>`);
        for (const i of it) tl.appendChild(h('div', 'itin-row', `<span class="t">${esc(i.time)}</span><span>${esc(i.title)}${i.note ? `<small>${esc(i.note)}</small>` : ''}</span>`));
        body.appendChild(tl);
      }
    } else if (t === 'route') {
      const r = h('div', 'route');
      const cv = routeCanvas();
      cv.className = 'route-map';
      r.appendChild(cv);
      const order = h('ol', 'route-list');
      const seen = new Set<string>();
      for (const ch of DB.chapters)
        for (const s of ch.steps)
          if (s.type === 'map' && s.map && !seen.has(s.map)) {
            seen.add(s.map);
            const v = Save.d.visited.includes(s.map);
            order.appendChild(h('li', v ? 'v' : '', `${esc(DB.places[s.map]?.name || s.map)} <small>${dayLabel(ch.day)}</small>`));
          }
      r.appendChild(order);
      body.appendChild(r);
    } else if (t === 'memories') {
      const ml = h('div', 'mem-list');
      for (const m of DB.memories) {
        const got = Save.d.memories.includes(m.id);
        ml.appendChild(h('div', 'mem' + (got ? '' : ' locked'), got ? `<span class="crystal"></span><div><b>${esc(m.title)}</b> <small>${dayLabel(m.day)} · ${esc(DB.places[m.map]?.name || '')}</small><p>${esc(fmt(m.message))}</p></div>` : `<span class="crystal off"></span><div><b>아직 찾지 못한 추억</b> <small>${dayLabel(m.day)} · ${esc(DB.places[m.map]?.name || '')}</small></div>`));
      }
      body.appendChild(ml);
      if (st.mems === st.memsTotal) body.prepend(h('div', 'complete', '모든 추억 조각을 모았어요! 엔딩에서 특별한 장면이 기다리고 있어요.'));
    } else {
      const ig = h('div', 'item-grid');
      const owned = Object.entries(Save.d.items).filter(([id, n]) => n > 0 && DB.items[id]);
      if (!owned.length) ig.appendChild(h('p', 'empty', '아직 모은 물건이 없어요.'));
      for (const [id, n] of owned) {
        const it = DB.items[id];
        ig.appendChild(h('div', 'inv', `<img src="${iconURL(it.shape, it.c, it.c2)}" alt=""><b>${esc(it.name)}</b>${n > 1 ? `<i>×${n}</i>` : ''}<small>${esc(it.desc || '')}</small>`));
      }
      body.appendChild(ig);
    }
  };
  wrap.querySelectorAll('.album-tabs button').forEach((b) => b.addEventListener('click', () => { Sound.sfx('click'); show((b as HTMLElement).dataset.t!); }));
  UI.modal('album-modal', wrap);
  show(startTab);
}
