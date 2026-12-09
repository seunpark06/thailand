// localStorage 기반 저장
const KEY = 'back-to-thailand.save.v1';

export interface PhotoRec {
  img: string; // 게임 내 스냅샷 dataURL
  t: number;
  map: string;
  day: number;
}

export interface SaveData {
  started: boolean;
  chapter: number; // 0-based index
  step: number;
  flags: Record<string, boolean>;
  memories: string[];
  photos: Record<string, PhotoRec>;
  visited: string[];
  items: Record<string, number>; // 구매/수집 아이템 개수
  completed: number[]; // 완료한 챕터 id
  baht: Record<string, number>; // 상점별 남은 예산
  branch?: string;
  ended: boolean;
  settings: { bgm: boolean; sfx: boolean; player: 'seeun' | 'euna'; textSpeed: number; volume: number };
}

const fresh = (): SaveData => ({
  started: false,
  chapter: 0,
  step: 0,
  flags: {},
  memories: [],
  photos: {},
  visited: [],
  items: {},
  completed: [],
  baht: {},
  ended: false,
  settings: { bgm: true, sfx: true, player: 'seeun', textSpeed: 1, volume: 0.8 },
});

function load(): SaveData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return fresh();
    const d = JSON.parse(raw);
    const f = fresh();
    return { ...f, ...d, settings: { ...f.settings, ...(d.settings || {}) } };
  } catch {
    return fresh();
  }
}

export const Save = {
  d: load(),
  write() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.d));
    } catch (e) {
      // 용량 초과 시 오래된 사진부터 해상도 대신 삭제하지 않고 경고만
      console.warn('저장 실패 (용량 초과일 수 있음)', e);
    }
  },
  hasProgress() {
    return this.d.started;
  },
  newGame() {
    const settings = this.d.settings;
    const keepPhotos = this.d.photos;
    const keepMem = this.d.memories;
    const keepItems = this.d.items;
    const completed = this.d.completed;
    this.d = fresh();
    this.d.settings = settings;
    // 이전에 모은 기록은 앨범에 남겨 둡니다 (다시 여행해도 추억은 그대로)
    this.d.photos = keepPhotos;
    this.d.memories = keepMem;
    this.d.items = keepItems;
    this.d.completed = completed;
    this.d.started = true;
    this.write();
  },
  resetAll() {
    const settings = this.d.settings;
    this.d = fresh();
    this.d.settings = settings;
    this.write();
  },
  flag(k: string, v = true) {
    this.d.flags[k] = v;
    this.write();
  },
  has(k: string) {
    return !!this.d.flags[k];
  },
  addItem(id: string, n = 1) {
    this.d.items[id] = (this.d.items[id] || 0) + n;
    this.write();
  },
  visit(map: string) {
    if (!this.d.visited.includes(map)) {
      this.d.visited.push(map);
      this.write();
    }
  },
};
