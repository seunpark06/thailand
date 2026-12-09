// 일시정지 메뉴, 설정, 자유 여행 목록
import { DB, dayLabel } from '../core/data';
import { Save } from '../core/save';
import { Sound } from '../core/audio';
import { Flow } from '../core/flow';
import { UI, h, esc } from './ui';
import { openAlbum } from './album';
import { postcardURL } from '../art/postcard';
import { portraitURL } from './ui';

export function openSettings(onClose?: () => void) {
  Sound.sfx('open');
  const s = Save.d.settings;
  const wrap = h('div', 'settings');
  const render = () => {
    wrap.innerHTML = `<div class="m-title">설정</div>
      <label class="row"><span>배경음악</span><button class="pbtn tog" data-k="bgm">${s.bgm ? 'ON' : 'OFF'}</button></label>
      <label class="row"><span>효과음</span><button class="pbtn tog" data-k="sfx">${s.sfx ? 'ON' : 'OFF'}</button></label>
      <label class="row"><span>전체 음량</span><input type="range" min="0" max="1" step="0.05" value="${s.volume}" class="vol"></label>
      <label class="row"><span>대사 속도</span><span class="seg">${[0.6, 1, 1.8].map((v, i) => `<button class="pbtn sp ${s.textSpeed === v ? 'on' : ''}" data-v="${v}">${['느리게', '보통', '빠르게'][i]}</button>`).join('')}</span></label>
      <div class="row"><span>플레이어 캐릭터</span><span class="seg">${['seeun', 'euna'].map((k) => `<button class="pbtn pl ${s.player === k ? 'on' : ''}" data-p="${k}"><img src="${portraitURL(k)}" alt="">${esc(DB.characters[k]?.name || k)}</button>`).join('')}</span></div>
      <p class="note">플레이어를 바꾸면 다음 장소부터 적용돼요. 다른 한 명은 항상 곁에서 함께 걸어요.</p>
      <div class="row danger"><span>저장 데이터</span><button class="pbtn reset">처음부터 다시 (기록 삭제)</button></div>
      <p class="note">조작: 방향키/WASD 이동 · Shift 달리기 · Space/Enter 상호작용 · P 앨범 · M 메뉴 · Esc 닫기</p>`;
    wrap.querySelectorAll('.tog').forEach((b) => b.addEventListener('click', (e) => {
      e.preventDefault();
      const k = (b as HTMLElement).dataset.k as 'bgm' | 'sfx';
      s[k] = !s[k];
      Save.write();
      Sound.unlock();
      Sound.applySettings();
      Sound.sfx('click');
      render();
    }));
    (wrap.querySelector('.vol') as HTMLInputElement).addEventListener('input', (e) => {
      s.volume = +(e.target as HTMLInputElement).value;
      Save.write();
      Sound.applySettings();
    });
    wrap.querySelectorAll('.sp').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); s.textSpeed = +(b as HTMLElement).dataset.v!; Save.write(); Sound.sfx('click'); render(); }));
    wrap.querySelectorAll('.pl').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); s.player = (b as HTMLElement).dataset.p as 'seeun' | 'euna'; Save.write(); Sound.sfx('click'); render(); }));
    wrap.querySelector('.reset')!.addEventListener('click', async (e) => {
      e.preventDefault();
      const i = await UI.ask('모든 진행 상황, 사진, 추억 조각을 지울까요? 되돌릴 수 없어요.', [{ label: '아니요' }, { label: '네, 모두 지울게요' }]);
      if (i === 1) {
        Save.resetAll();
        UI.toast('기록을 모두 지웠어요');
        m.close();
        Flow.toTitle();
      }
    });
  };
  render();
  const m = UI.modal('settings-modal', wrap, { onClose });
  return m;
}

export function openPauseMenu(free: boolean): Promise<void> {
  return new Promise((resolve) => {
    Sound.sfx('open');
    const wrap = h('div', 'pause');
    const ch = Flow.chapter;
    wrap.innerHTML = `<div class="m-title">${free ? '자유 여행 중' : esc(ch ? `Chapter ${ch.id}. ${ch.title}` : '')}</div>
      <div class="m-sub">${free ? '' : ch ? dayLabel(ch.day) : ''}</div>
      <button class="pbtn big resume">계속 여행하기</button>
      <button class="pbtn big album">추억 앨범</button>
      <button class="pbtn big settings">설정</button>
      ${free ? '<button class="pbtn big leave">자유 여행 목록으로</button>' : ''}
      <button class="pbtn big title">타이틀로 (진행 저장됨)</button>`;
    const m = UI.modal('pause-modal', wrap, { onClose: () => resolve() });
    wrap.querySelector('.resume')!.addEventListener('click', () => { Sound.sfx('click'); m.close(); });
    wrap.querySelector('.album')!.addEventListener('click', () => { m.close(); openAlbum(); });
    wrap.querySelector('.settings')!.addEventListener('click', () => { m.close(); openSettings(); });
    wrap.querySelector('.leave')?.addEventListener('click', () => { m.close(); Flow.go('Title', { open: 'free' }); });
    wrap.querySelector('.title')!.addEventListener('click', () => { m.close(); Flow.toTitle(); });
  });
}

/** 자유 여행: 완료한 챕터의 장소 + 특별 장면 */
export function openFreeTravel() {
  Sound.sfx('open');
  const wrap = h('div', 'free');
  const done = Save.d.completed;
  wrap.innerHTML = `<div class="m-title">자유 여행</div><div class="m-sub">완료한 챕터의 장소를 언제든 다시 방문할 수 있어요.</div><div class="free-grid"></div>`;
  const grid = wrap.querySelector('.free-grid')!;
  const specials: { ch: number; label: string; scene: string; place: string; data?: object }[] = [
    { ch: 2, label: '요트 위에서 노을 감상', scene: 'Yacht', place: 'yacht' },
    { ch: 4, label: '촘아룬에서 왓아룬 야경', scene: 'WatArun', place: 'chom_arun' },
    { ch: 4, label: '색소폰 펍에서 재즈 듣기', scene: 'Rhythm', place: 'saxpub' },
    { ch: 4, label: '버블 인 더 포레스트 보트', scene: 'Boat', place: 'bubble' },
  ];
  let any = false;
  for (const s of specials) {
    const open = done.includes(s.ch);
    const b = h('button', 'free-card special' + (open ? '' : ' locked'), `<img src="${postcardURL(s.place, '')}" alt=""><b>${open ? esc(s.label) : '???'}</b><small>${open ? '특별 장면' : `Chapter ${s.ch} 완료 후 열려요`}</small>`);
    if (open) { any = true; b.addEventListener('click', () => { m.close(); Flow.free({ scene: s.scene, data: s.data }); }); }
    grid.appendChild(b);
  }
  for (const ch of DB.chapters) {
    const seen = new Set<string>();
    for (const st of ch.steps) {
      const maps = st.type === 'map' && st.map ? [st.map] : st.type === 'choice' ? (st.options || []).map((o) => o.map) : [];
      for (const map of maps) {
        if (seen.has(map)) continue;
        seen.add(map);
        const open = done.includes(ch.id);
        const p = DB.places[map];
        const b = h('button', 'free-card' + (open ? '' : ' locked'), `<img src="${postcardURL(map, '')}" alt=""><b>${open ? esc(p?.name || map) : '???'}</b><small>${dayLabel(ch.day)}</small>`);
        if (open) { any = true; b.addEventListener('click', () => { m.close(); Flow.free({ map }); }); }
        grid.appendChild(b);
      }
    }
  }
  if (!any) wrap.querySelector('.m-sub')!.textContent = '아직 열린 장소가 없어요. 챕터를 완료하면 이곳에서 다시 방문할 수 있어요.';
  const m = UI.modal('free-modal', wrap);
}
