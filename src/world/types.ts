import type { Look } from '../art/characters';

export type TimeOfDay = 'morning' | 'noon' | 'afternoon' | 'sunset' | 'dusk' | 'night' | 'indoor' | 'indoorNight' | 'deep';
export type Dir = 'down' | 'left' | 'right' | 'up';

/** 좌표는 모두 타일 단위 (소수 허용, 1타일 = 16px). 소품 원점 = 아래 중앙 */
export interface PropPlace {
  n: string;
  x: number;
  y: number;
  v?: string;
  flip?: boolean;
  noBody?: boolean;
  depth?: number;
  alpha?: number;
}

export interface NpcDef {
  id: string;
  x: number;
  y: number;
  name: string;
  lines: string; // dialogues.npc 키
  look?: Partial<Look>;
  seed?: number;
  dir?: Dir;
  wander?: number;
  obj?: string; // 대화하면 완료되는 목표
  need?: string[];
  sit?: boolean;
  anim?: 'happy' | 'photo';
}

export type ActKind = 'obj' | 'pickup' | 'search' | 'shop' | 'scene' | 'sleep' | 'info' | 'exit';

export interface Act {
  id: string;
  kind: ActKind;
  x: number;
  y: number;
  w?: number;
  h?: number;
  label: string;
  lines?: string; // dialogues.events 키
  obj?: string;
  item?: string;
  group?: string;
  need?: string[];
  shop?: string;
  scene?: string;
  data?: Record<string, unknown>;
  marker?: boolean;
  repeat?: boolean;
  emptyLine?: string;
}

export interface Objective {
  id: string;
  text: string;
  group?: string;
  count?: number;
  need?: string[];
  optional?: boolean;
}

export type Fill = [string, number, number, number, number] | [string, number, number, number, number, 'o'];

export interface MapDef {
  id: string;
  w: number;
  h: number;
  base: string;
  fills: Fill[];
  wall?: string;
  wallTop?: string;
  time: TimeOfDay;
  bgm: string;
  amb?: string;
  spawn: [number, number, Dir];
  props: PropPlace[];
  npcs?: NpcDef[];
  acts: Act[];
  objectives: Objective[];
  exit?: { x: number; y: number; w: number; h: number; label: string; need?: string[] };
  backdrop?: { kind: 'skyline' | 'sea' | 'watarun' | 'river' | 'sunsetSky' | 'mountains'; h: number; seed?: number };
  fx?: string[];
  swim?: boolean;
  intro?: string;
  outro?: string;
  lanterns?: [number, number, number, number, string?][];
  lights?: [number, number, number, number][];
  walls?: [number, number, number, number][];
  scatter?: [string, number, number, number, number, number, string?][]; // [prop, x,y,w,h,count,v]
  seed?: number;
}
