// public/assets/data/*.json 을 런타임에 불러옵니다 (빌드 없이 수정 가능).
import type { Look } from '../art/characters';

export interface Step {
  type: 'map' | 'travel' | 'scene' | 'choice' | 'card';
  map?: string;
  kind?: string;
  scene?: string;
  data?: Record<string, unknown>;
  captions?: { time?: string; text: string }[];
  lines?: string[];
  prompt?: string;
  options?: { label: string; desc?: string; map: string }[];
}
export interface Chapter {
  id: number;
  day: number;
  title: string;
  date: string;
  weekday: string;
  quote: string;
  steps: Step[];
}
export interface Place {
  name: string;
  en?: string;
  day: number;
  clock?: string;
  note?: string;
  desc?: string;
  region?: string;
  route?: [number, number];
}
export interface Memory {
  id: string;
  map: string;
  x: number;
  y: number;
  title: string;
  day: number;
  message: string;
  icon?: string;
  color?: string;
}
export interface PhotoSpot {
  id: string;
  map: string;
  x: number;
  y: number;
  title: string;
  day: number;
  caption: string;
}
export interface Item {
  name: string;
  shape: string;
  c?: string;
  c2?: string;
  desc?: string;
  price?: number;
  size?: [number, number];
}
export interface Shop {
  title: string;
  budget: number;
  intro?: string;
  items: string[];
  need?: { food?: number; souvenir?: number; any?: number };
}
export interface Line {
  who: string;
  text: string;
}
export interface Dialogues {
  npc: Record<string, (string | Line)[]>;
  events: Record<string, Line[]>;
  companion: Record<string, string[]>;
  idle: string[];
}
export interface Ending {
  places: string[];
  lines: string[];
  special: string[];
  credits: { label: string; value: string }[];
  final: string[];
}
export interface AudioCfg {
  bgm: Record<string, string | null>;
  sfx: Record<string, string | null>;
}

export const DB = {
  characters: {} as Record<string, Look & { name: string; role?: string }>,
  chapters: [] as Chapter[],
  places: {} as Record<string, Place>,
  memories: [] as Memory[],
  photospots: [] as PhotoSpot[],
  photoManifest: {} as Record<string, string>,
  items: {} as Record<string, Item>,
  shops: {} as Record<string, Shop>,
  dialogues: { npc: {}, events: {}, companion: {}, idle: [] } as Dialogues,
  ending: {} as Ending,
  audio: { bgm: {}, sfx: {} } as AudioCfg,
  itinerary: [] as { day: number; date: string; time: string; title: string; note?: string; place?: string }[],
};

async function j<T>(path: string, fallback: T): Promise<T> {
  try {
    const r = await fetch(path, { cache: 'no-cache' });
    if (!r.ok) throw new Error(r.statusText);
    return (await r.json()) as T;
  } catch (e) {
    console.warn('데이터 로드 실패:', path, e);
    return fallback;
  }
}

export async function loadData() {
  const base = 'assets/data/';
  const [characters, chapters, places, memories, photospots, items, shops, dialogues, ending, audio, itinerary, manifest] = await Promise.all([
    j(base + 'characters.json', {}),
    j(base + 'chapters.json', []),
    j(base + 'places.json', {}),
    j(base + 'memories.json', []),
    j(base + 'photospots.json', []),
    j(base + 'items.json', {}),
    j(base + 'shops.json', {}),
    j(base + 'dialogues.json', { npc: {}, events: {}, companion: {}, idle: [] }),
    j(base + 'ending.json', { places: [], lines: [], special: [], credits: [], final: [] }),
    j(base + 'audio.json', { bgm: {}, sfx: {} }),
    j(base + 'itinerary.json', []),
    j('assets/photos/manifest.json', {}),
  ]);
  Object.assign(DB, { characters, chapters, places, memories, photospots, items, shops, dialogues, ending, audio, itinerary });
  // _로 시작하는 키는 주석
  DB.photoManifest = Object.fromEntries(Object.entries(manifest as Record<string, string>).filter(([k, v]) => !k.startsWith('_') && v));
}

export function placeName(map: string) {
  return DB.places[map]?.name || map;
}

export const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
export function dayLabel(day: number) {
  const d = 16 + day;
  const wd = WEEK[(3 + day - 1) % 7];
  return `Day ${day} · 12.${d} (${wd})`;
}
