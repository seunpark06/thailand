// 탐험 씬: 맵 렌더링, 이동/충돌, 동행 캐릭터, NPC, 상호작용, 추억 조각, 포토스팟, 조명/효과
import Phaser from 'phaser';
import { MAPS } from './maps';
import type { Act, Dir, MapDef, NpcDef, Objective } from './types';
import { paintGround, TILE, SOLID, WATER } from '../art/ground';
import { ensureProp, PROPS } from '../art/props';
import { registerCharacter, npcLook } from '../art/characters';
import { ensureIcon } from '../art/icons';
import { skyline, watArun, seaScene, sky, hills } from '../art/backdrops';
import { addTex, hashStr, rng } from '../art/pixel';
import { Lighting, ensureMarkers } from './lighting';
import { DB, Memory, Line } from '../core/data';
import { Save } from '../core/save';
import { Input } from '../core/input';
import { Sound } from '../core/audio';
import { Flow } from '../core/flow';
import { takePhoto } from '../core/photo';
import { UI } from '../ui/ui';
import { openShop } from '../ui/shop';
import { openPauseMenu } from '../ui/menus';
import { openAlbum } from '../ui/album';
import { addFx } from './fx';

type Spr = Phaser.Physics.Arcade.Sprite;

interface ActRT extends Act {
  rect: Phaser.Geom.Rectangle;
  done?: boolean;
  spr?: Phaser.GameObjects.Image;
  marker?: boolean;
}
interface NpcRT {
  def: NpcDef;
  spr: Spr;
  key: string;
  home: Phaser.Math.Vector2;
  wanderT: number;
  mark?: Phaser.GameObjects.Image;
  talkIdx: number;
}

const DV: Record<Dir, [number, number]> = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] };

export class WorldScene extends Phaser.Scene {
  def!: MapDef;
  free = false;
  grid: string[] = [];
  W = 0;
  H = 0;
  player!: Spr;
  partner!: Phaser.GameObjects.Sprite;
  pKey = 'seeun';
  cKey = 'euna';
  facing: Dir = 'down';
  cFacing: Dir = 'down';
  solids!: Phaser.Physics.Arcade.StaticGroup;
  rects: Phaser.Geom.Rectangle[] = [];
  npcs: NpcRT[] = [];
  acts: ActRT[] = [];
  objs: Record<string, { def: Objective; done: boolean; n: number }> = {};
  mems: { m: Memory; spr: Phaser.GameObjects.Image }[] = [];
  exitRect: Phaser.Geom.Rectangle | null = null;
  exitMark: Phaser.GameObjects.Image | null = null;
  exitWarned = false;
  lighting!: Lighting;
  trail: { x: number; y: number }[] = [];
  idleT = 0;
  wander: { x: number; y: number } | null = null;
  wanderWait = 0;
  lookT = 0;
  busy = false;
  finished = false;
  target: { kind: 'act' | 'npc' | 'partner'; ref: ActRT | NpcRT | null } | null = null;
  pShadow!: Phaser.GameObjects.Image;
  cShadow!: Phaser.GameObjects.Image;
  pRipple!: Phaser.GameObjects.Image;
  cRipple!: Phaser.GameObjects.Image;
  stepT = 0;
  offs: (() => void)[] = [];
  waterImg: Phaser.GameObjects.Image | null = null;
  waterFrame = 0;
  partnerTalkIdx = 0;

  constructor() {
    super('World');
  }

  init(data: { map: string; free?: boolean }) {
    this.def = MAPS[data.map];
    if (!this.def) throw new Error('맵 없음: ' + data.map);
    this.free = !!data.free;
    this.npcs = [];
    this.acts = [];
    this.objs = {};
    this.mems = [];
    this.rects = [];
    this.trail = [];
    this.exitRect = null;
    this.exitMark = null;
    this.exitWarned = false;
    this.busy = false;
    this.finished = false;
    this.target = null;
    this.idleT = 0;
    this.wander = null;
    this.offs = [];
    this.waterImg = null;
    this.partnerTalkIdx = 0;
  }

  // ---------------------------------------------------------------- create
  create() {
    const d = this.def;
    Save.visit(d.id);
    ensureMarkers(this);
    this.W = d.w * TILE;
    this.H = d.h * TILE;
    this.buildGrid();
    this.buildGround();
    this.buildBackdrop();
    this.physics.world.setBounds(0, 0, this.W, this.H);
    this.solids = this.physics.add.staticGroup();
    this.buildSolids();
    this.lighting = new Lighting(this, this.W, this.H, d.time);
    this.buildProps();
    this.buildLanterns();
    for (const L of d.lights || []) this.lighting.add({ x: L[0] * TILE, y: L[1] * TILE, r: L[2], color: L[3], flicker: true });
    this.buildCharacters();
    this.buildNpcs();
    this.buildActs();
    this.buildMemories();
    this.buildExit();
    addFx(this, d, this.lighting);

    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.W, this.H);
    cam.setZoom(2);
    cam.setRoundPixels(true);
    cam.startFollow(this.player, true, 0.12, 0.12);
    cam.setBackgroundColor('#151226');
    if (this.W < 320) cam.setBounds((this.W - 320) / 2, 0, 320, Math.max(this.H, 180));
    if (this.H < 180) cam.setBounds(cam.getBounds().x, (this.H - 180) / 2, Math.max(this.W, 320), 180);

    // 조명: 밤에는 플레이어 주변 은은한 빛
    if (this.lighting.dark) {
      this.lighting.add({ x: 0, y: 0, r: 46, color: 0xffe2b8, follow: this.player, oy: -8, intensity: 0.7 });
    }

    // HUD
    const place = DB.places[d.id];
    UI.showHud(true);
    UI.setPlace(place?.name || d.id, this.free ? 0 : place?.day || 0, place?.clock || '');
    this.refreshObjectives();
    UI.onMenu = () => this.openMenu();
    UI.onAlbum = () => { if (!this.busy) openAlbum(); };

    Sound.bgm(d.bgm);
    Sound.ambience(d.amb || '');

    this.offs.push(Input.on('action', () => this.onAction()));
    this.events.once('shutdown', () => this.cleanup());
    const onRes = (_s: unknown, data: { obj?: string; result?: unknown }) => this.onResume(data);
    this.events.on('resume', onRes);
    this.offs.push(() => this.events.off('resume', onRes));

    if (d.intro && !this.free) {
      this.busy = true;
      this.time.delayedCall(700, async () => {
        await this.playEvent(d.intro!);
        this.busy = false;
      });
    }
  }

  cleanup() {
    this.offs.forEach((o) => o());
    this.offs = [];
    UI.onMenu = null;
    UI.onAlbum = null;
    UI.prompt(null);
  }

  // ---------------------------------------------------------------- 빌드
  buildGrid() {
    const d = this.def;
    const g: string[][] = Array.from({ length: d.h }, () => Array(d.w).fill(d.base));
    for (const f of d.fills) {
      const [t, x, y, w, h, shape] = f as [string, number, number, number, number, string?];
      for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++) {
          const yy = y + j, xx = x + i;
          if (yy < 0 || xx < 0 || yy >= d.h || xx >= d.w) continue;
          if (shape === 'o') {
            const nx = (i + 0.5 - w / 2) / (w / 2), ny = (j + 0.5 - h / 2) / (h / 2);
            if (nx * nx + ny * ny > 1) continue;
          }
          g[yy][xx] = t;
        }
    }
    this.grid = g.map((r) => r.join(''));
  }

  buildGround() {
    const d = this.def;
    const key = 'ground_' + d.id;
    if (!this.textures.exists(key)) {
      const r = paintGround(this.grid, { wall: d.wall, wallTop: d.wallTop, seed: d.seed ?? hashStr(d.id) });
      addTex(this, key, r.ground);
      r.water?.forEach((c, i) => addTex(this, `water_${d.id}_${i}`, c));
    }
    if (this.textures.exists(`water_${d.id}_0`)) {
      this.waterImg = this.add.image(0, 0, `water_${d.id}_0`).setOrigin(0).setDepth(-2000);
      this.time.addEvent({
        delay: 260,
        loop: true,
        callback: () => {
          this.waterFrame = (this.waterFrame + 1) % 4;
          this.waterImg?.setTexture(`water_${d.id}_${this.waterFrame}`);
        },
      });
    }
    this.add.image(0, 0, key).setOrigin(0).setDepth(-1900);
  }

  buildBackdrop() {
    const b = this.def.backdrop;
    if (!b) return;
    const key = `bd_${this.def.id}`;
    const w = this.W, h = b.h * TILE;
    if (!this.textures.exists(key)) {
      let c: HTMLCanvasElement;
      const night = ['night', 'deep', 'dusk', 'indoorNight'].includes(this.def.time);
      if (b.kind === 'skyline') {
        const s = sky(w, h, night ? 'night' : 'afternoon', night ? 60 : 0, b.seed ?? 2);
        const sl = skyline(w, Math.round(h * 0.75), b.seed ?? 4, { night, tall: true });
        s.getContext('2d')!.drawImage(sl, 0, h - sl.height);
        c = s;
      } else if (b.kind === 'watarun') {
        c = watArun(w, h, h - 2);
      } else if (b.kind === 'sea') {
        c = seaScene(w, h, Math.round(h * 0.55), this.def.time === 'sunset' ? 'sunset' : this.def.time === 'dusk' ? 'dusk' : night ? 'night' : 'afternoon', this.def.time === 'sunset' ? h * 0.45 : null, b.seed ?? 5);
      } else if (b.kind === 'sunsetSky') {
        c = sky(w, h, this.def.time === 'sunset' ? 'sunset' : 'afternoon', 0, 3);
        const hl = hills(w, Math.round(h * 0.4), '#5a3a5a', 7, 0.6);
        c.getContext('2d')!.drawImage(hl, 0, h - hl.height);
      } else if (b.kind === 'mountains') {
        c = sky(w, h, 'morning');
        const hl = hills(w, Math.round(h * 0.6), '#6aa0a0', 3, 0.7);
        const hl2 = hills(w, Math.round(h * 0.4), '#4a8a7a', 9, 0.6);
        const x = c.getContext('2d')!;
        x.drawImage(hl, 0, h - hl.height);
        x.drawImage(hl2, 0, h - hl2.height);
      } else {
        c = sky(w, h, night ? 'night' : 'noon', night ? 40 : 0);
      }
      addTex(this, key, c);
    }
    this.add.image(0, 0, key).setOrigin(0).setDepth(-1950);
    if (b.kind === 'watarun') {
      // 강물 반사는 맵의 강(V) 위에 별도 레이어로
      this.addWatArunReflection(h);
    }
  }

  /** 왓아룬 빛이 강물에 반사되어 일렁이는 효과 */
  addWatArunReflection(bdH: number) {
    const src = this.textures.get(`bd_${this.def.id}`).getSourceImage() as HTMLCanvasElement;
    let rows = 0;
    while (this.grid[this.def.backdrop!.h + rows]?.[0] === 'V') rows++;
    const reflH = Math.max(16, rows * TILE);
    const c = document.createElement('canvas');
    c.width = this.W;
    c.height = reflH;
    const ctx = c.getContext('2d')!;
    const key = `refl_${this.def.id}`;
    if (this.textures.exists(key)) this.textures.remove(key);
    const tex = this.textures.addCanvas(key, c)!;
    const img = this.add.image(0, bdH, key).setOrigin(0).setDepth(-1890).setAlpha(0.75).setBlendMode(Phaser.BlendModes.ADD);
    let t = 0;
    this.time.addEvent({
      delay: 90,
      loop: true,
      callback: () => {
        t += 0.09;
        ctx.clearRect(0, 0, c.width, c.height);
        for (let y = 0; y < reflH; y++) {
          const sy = bdH - 3 - Math.floor(y * 0.9);
          if (sy < 0) break;
          const off = Math.round(Math.sin(y * 0.35 + t * 3) * (1 + y * 0.04) + Math.sin(y * 0.11 - t * 1.3) * 1.5);
          if (y % 3 === 2 && y > 8) continue;
          ctx.drawImage(src, 0, sy, c.width, 1, off, y, c.width, 1);
        }
        ctx.globalCompositeOperation = 'source-atop';
        ctx.fillStyle = 'rgba(30,20,60,0.35)';
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.globalCompositeOperation = 'source-over';
        tex.refresh();
      },
    });
    void img;
  }

  tileAt(px: number, py: number) {
    const tx = Math.floor(px / TILE), ty = Math.floor(py / TILE);
    return this.grid[ty]?.[tx] ?? 'Z';
  }

  isSolidTile(t: string) {
    if (t === 'P' && this.def.swim) return false;
    return SOLID.has(t);
  }

  buildSolids() {
    const d = this.def;
    for (let y = 0; y < d.h; y++) {
      let run = -1;
      for (let x = 0; x <= d.w; x++) {
        const s = x < d.w && this.isSolidTile(this.grid[y][x]);
        if (s && run < 0) run = x;
        if (!s && run >= 0) {
          this.addSolid(run * TILE, y * TILE, (x - run) * TILE, TILE);
          run = -1;
        }
      }
    }
    for (const [x, y, w, h] of d.walls || []) this.addSolid(x * TILE, y * TILE, w * TILE, h * TILE);
  }

  addSolid(x: number, y: number, w: number, h: number) {
    const z = this.add.zone(x + w / 2, y + h / 2, w, h);
    this.physics.add.existing(z, true);
    this.solids.add(z);
    this.rects.push(new Phaser.Geom.Rectangle(x, y, w, h));
  }

  walkable(x: number, y: number) {
    if (x < 4 || y < 4 || x > this.W - 4 || y > this.H - 4) return false;
    if (this.isSolidTile(this.tileAt(x, y))) return false;
    return !this.rects.some((r) => r.contains(x, y));
  }

  placeProp(n: string, x: number, y: number, v = '', o: { flip?: boolean; noBody?: boolean; depth?: number; alpha?: number } = {}) {
    if (n === 'palm') {
      const trunk = this.placeProp('palm_trunk', x, y, v, o)!;
      const lean = v === 'l' ? -1 : 1;
      const topX = x + Math.sin(1.8 * 0.92) * 5 * lean - 0;
      const topY = y - 48;
      const top = this.add.image(topX, topY, ensureProp(this, 'palm_top')).setOrigin(0.5, 0.45).setDepth(y + 0.5);
      top.setAngle(Phaser.Math.Between(-4, 4));
      this.tweens.add({ targets: top, angle: { from: top.angle - 2.5, to: top.angle + 2.5 }, duration: 2200 + Math.random() * 1200, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      void trunk;
      return top;
    }
    const def = PROPS[n];
    if (!def) return null;
    const key = ensureProp(this, n, v);
    const img = this.add.image(x, y, key).setOrigin(0.5, 1);
    if (o.flip) img.setFlipX(true);
    if (o.alpha !== undefined) img.setAlpha(o.alpha);
    img.setDepth(o.depth ?? (def.flat ? -1000 + y : y));
    if (def.body && !o.noBody) {
      const [dx, dy, w, h] = def.body;
      this.addSolid(x + (o.flip ? -dx - w : dx), y + dy, w, h);
    }
    if (def.light) {
      this.lighting.add({ x: x + def.light.x, y: y + def.light.y, r: def.light.r, color: def.light.color, flicker: def.light.flicker });
    }
    if (def.anim === 'flicker') {
      this.tweens.add({ targets: img, alpha: { from: 1, to: 0.82 }, duration: 90, yoyo: true, repeat: -1, repeatDelay: 1600 + Math.random() * 2600 });
    }
    if (def.anim === 'sway') this.tweens.add({ targets: img, angle: { from: -4, to: 4 }, duration: 1800 + Math.random() * 800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    if (def.anim === 'pulse') {
      const colors = [0xffffff, 0xd8c8ff, 0xc8f0ff, 0xffd8f8];
      let i = 0;
      this.time.addEvent({ delay: 1400, loop: true, callback: () => { i = (i + 1) % colors.length; this.tweens.add({ targets: img, tint: colors[i], duration: 1200 }); } });
    }
    return img;
  }

  buildProps() {
    const d = this.def;
    for (const p of d.props) this.placeProp(p.n, p.x * TILE, p.y * TILE, p.v || '', p);
    const R = rng(hashStr(d.id) + 77);
    for (const [n, x, y, w, h, count, v] of d.scatter || []) {
      for (let i = 0; i < count; i++) {
        const px = (x + R() * w) * TILE, py = (y + R() * h) * TILE;
        if (this.isSolidTile(this.tileAt(px, py - 2))) continue;
        this.placeProp(n, Math.round(px), Math.round(py), v || '', { noBody: n === 'tuft' || n === 'fern' });
      }
    }
  }

  buildLanterns() {
    const d = this.def;
    if (!d.lanterns) return;
    const g = this.add.graphics().setDepth(5000);
    for (const [x1, y1, x2, y2, col] of d.lanterns) {
      const ax = x1 * TILE, ay = y1 * TILE, bx = x2 * TILE, by = y2 * TILE;
      const n = Math.max(3, Math.round(Math.hypot(bx - ax, by - ay) / 18));
      g.lineStyle(1, 0x2b1e2e, 1);
      g.beginPath();
      const pts: [number, number][] = [];
      for (let i = 0; i <= 20; i++) {
        const t = i / 20;
        pts.push([ax + (bx - ax) * t, ay + (by - ay) * t + Math.sin(t * Math.PI) * 10]);
      }
      g.moveTo(pts[0][0], pts[0][1]);
      for (const p of pts) g.lineTo(p[0], p[1]);
      g.strokePath();
      const palette = (col || '#e8453a,#ffb03a,#ff7ab0,#5ad0ff').split(',');
      for (let i = 1; i < n; i++) {
        const t = i / n;
        const x = ax + (bx - ax) * t, y = ay + (by - ay) * t + Math.sin(t * Math.PI) * 10;
        const c = palette[i % palette.length];
        const img = this.add.image(x, y + 12, ensureProp(this, 'lantern', c)).setOrigin(0.5, 1).setDepth(5001);
        this.tweens.add({ targets: img, angle: { from: -5, to: 5 }, duration: 1500 + Math.random() * 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
        this.lighting.add({ x, y: y + 6, r: 30, color: Phaser.Display.Color.HexStringToColor(c).color, flicker: true });
      }
    }
  }

  buildCharacters() {
    const d = this.def;
    this.pKey = Save.d.settings.player;
    this.cKey = this.pKey === 'seeun' ? 'euna' : 'seeun';
    for (const k of ['seeun', 'euna']) registerCharacter(this, k, DB.characters[k]);
    const [sx, sy, sd] = d.spawn;
    this.facing = sd;
    this.player = this.physics.add.sprite(sx * TILE, sy * TILE, this.pKey, 0).setOrigin(0.5, 1);
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.setSize(8, 5).setOffset(4, 19);
    this.player.setCollideWorldBounds(true);
    this.physics.add.collider(this.player, this.solids);
    const [cdx, cdy] = DV[sd];
    this.partner = this.add.sprite(sx * TILE - cdx * 16 - (cdx === 0 ? 14 : 0), sy * TILE - cdy * 16, this.cKey, 0).setOrigin(0.5, 1);
    this.cFacing = sd;
    this.pShadow = this.add.image(0, 0, 'shadow').setDepth(-900);
    this.cShadow = this.add.image(0, 0, 'shadow').setDepth(-900);
    this.pRipple = this.add.image(0, 0, 'ripple').setDepth(-899).setVisible(false).setAlpha(0.8);
    this.cRipple = this.add.image(0, 0, 'ripple').setDepth(-899).setVisible(false).setAlpha(0.8);
    this.player.anims.play(`${this.pKey}-idle-${sd}`);
    this.partner.anims.play(`${this.cKey}-idle-${sd}`);
  }

  buildNpcs() {
    for (const n of this.def.npcs || []) {
      const key = 'npc_' + n.id + '_' + this.def.id;
      registerCharacter(this, key, npcLook(n.seed ?? hashStr(n.id), n.look || {}));
      const spr = this.physics.add.sprite(n.x * TILE, n.y * TILE, key, 0).setOrigin(0.5, 1);
      const b = spr.body as Phaser.Physics.Arcade.Body;
      b.setSize(10, 6).setOffset(3, 18).setImmovable(true);
      this.physics.add.collider(this.player, spr);
      this.physics.add.collider(spr, this.solids);
      const dir = n.dir || 'down';
      if (n.sit) spr.setFrame(36);
      else if (n.anim === 'happy') spr.anims.play(`${key}-happy`);
      else spr.anims.play(dir === 'down' ? `${key}-blink` : `${key}-idle-${dir}`);
      this.add.image(spr.x, spr.y, 'shadow').setDepth(-900);
      const rt: NpcRT = { def: n, spr, key, home: new Phaser.Math.Vector2(spr.x, spr.y), wanderT: 1000 + Math.random() * 3000, talkIdx: 0 };
      if (n.obj) rt.mark = this.add.image(spr.x, spr.y - 28, 'mk_bang').setDepth(8500);
      if (rt.mark) this.tweens.add({ targets: rt.mark, y: rt.mark.y - 3, duration: 500, yoyo: true, repeat: -1 });
      this.npcs.push(rt);
    }
  }

  buildActs() {
    const d = this.def;
    for (const o of d.objectives) this.objs[o.id] = { def: o, done: false, n: 0 };
    for (const a of d.acts) {
      const w = (a.w ?? 1) * TILE, h = (a.h ?? 1) * TILE;
      const rt: ActRT = { ...a, rect: new Phaser.Geom.Rectangle(a.x * TILE - w / 2, a.y * TILE - h / 2, w, h) };
      if (a.kind === 'pickup' && a.item) {
        const it = DB.items[a.item];
        const already = this.free && Save.d.items[a.item];
        if (it && !already) {
          rt.spr = this.add.image(a.x * TILE, a.y * TILE, ensureIcon(this, it.shape, it.c, it.c2)).setDepth(a.y * TILE + 4);
          this.tweens.add({ targets: rt.spr, y: rt.spr.y - 3, duration: 700 + Math.random() * 300, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
          const sp = this.add.image(a.x * TILE + 6, a.y * TILE - 6, 'mk_spark').setDepth(a.y * TILE + 5).setScale(0.6);
          this.tweens.add({ targets: sp, alpha: { from: 1, to: 0 }, scale: { from: 0.7, to: 0.3 }, duration: 600, yoyo: true, repeat: -1, delay: Math.random() * 600 });
          (rt as ActRT & { spark?: Phaser.GameObjects.Image }).spark = sp;
        } else rt.done = true;
      }
      if ((a.marker || a.kind === 'search') && a.kind !== 'pickup') {
        rt.spr = this.add.image(a.x * TILE, a.y * TILE - h / 2 - 6, a.kind === 'search' ? 'mk_search' : 'mk_bang').setDepth(8500).setAlpha(0.9);
        this.tweens.add({ targets: rt.spr, y: rt.spr.y - 3, duration: 600, yoyo: true, repeat: -1 });
      }
      this.acts.push(rt);
    }
    // 포토스팟
    for (const s of DB.photospots.filter((p) => p.map === d.id && p.x >= 0)) {
      const rt: ActRT = { id: 'photo:' + s.id, kind: 'info', x: s.x, y: s.y, label: `사진 찍기 · ${s.title}`, rect: new Phaser.Geom.Rectangle(s.x * TILE - 12, s.y * TILE - 12, 24, 24), repeat: true };
      (rt as ActRT & { photo?: string }).photo = s.id;
      rt.spr = this.add.image(s.x * TILE, s.y * TILE - 14, ensureProp(this, 'photo_sign')).setDepth(8400);
      this.tweens.add({ targets: rt.spr, y: rt.spr.y - 3, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      if (Save.d.photos[s.id]) rt.spr.setAlpha(0.55);
      this.acts.push(rt);
    }
    this.refreshMarkers();
  }

  buildMemories() {
    for (const m of DB.memories.filter((mm) => mm.map === this.def.id)) {
      if (Save.d.memories.includes(m.id)) { this.groupInc('memory'); continue; }
      const spr = this.add.image(m.x * TILE, m.y * TILE, ensureProp(this, 'memory')).setOrigin(0.5, 1).setDepth(m.y * TILE);
      this.tweens.add({ targets: spr, y: spr.y - 4, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      const L = this.lighting.add({ x: spr.x, y: spr.y - 8, r: 30, color: 0xffb8d8, flicker: true });
      (spr as unknown as { __l: unknown }).__l = L;
      this.mems.push({ m, spr });
      // 반짝이
      this.time.addEvent({
        delay: 700,
        loop: true,
        callback: () => {
          if (!spr.active) return;
          const s = this.add.image(spr.x + Phaser.Math.Between(-8, 8), spr.y - Phaser.Math.Between(4, 18), 'mk_spark').setDepth(spr.depth + 1).setScale(0.5);
          this.tweens.add({ targets: s, alpha: 0, scale: 0.1, y: s.y - 6, duration: 800, onComplete: () => s.destroy() });
        },
      });
    }
  }

  buildExit() {
    const e = this.def.exit;
    if (!e) return;
    this.exitRect = new Phaser.Geom.Rectangle(e.x * TILE, e.y * TILE, e.w * TILE, e.h * TILE);
    this.exitMark = this.add.image(this.exitRect.centerX, this.exitRect.centerY - 4, 'mk_arrow').setDepth(8600).setVisible(false);
    this.tweens.add({ targets: this.exitMark, y: this.exitMark.y + 4, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }

  // ---------------------------------------------------------------- 목표
  objVisible(o: Objective) {
    return !o.need || o.need.every((n) => this.objs[n]?.done);
  }
  needsMet(need?: string[]) {
    return !need || need.every((n) => this.objs[n]?.done);
  }
  get exitReady() {
    if (this.free) return true;
    const e = this.def.exit;
    const need = e?.need || Object.values(this.objs).filter((o) => !o.def.optional).map((o) => o.def.id);
    return this.needsMet(need);
  }
  refreshObjectives() {
    if (this.free) {
      UI.setObjectives([{ text: '자유롭게 둘러보기 · 추억 조각과 사진을 모아 보세요', done: false }]);
    } else {
      const list = Object.values(this.objs)
        .filter((o) => this.objVisible(o.def))
        .map((o) => ({ text: o.def.text + (o.def.count && o.def.count > 1 ? ` (${Math.min(o.n, o.def.count)}/${o.def.count})` : ''), done: o.done }));
      if (this.exitReady && this.def.exit) list.push({ text: this.def.exit.label, done: false });
      UI.setObjectives(list);
    }
    if (this.exitMark) this.exitMark.setVisible(this.exitReady);
  }
  markObj(id?: string) {
    if (!id || !this.objs[id] || this.objs[id].done) return;
    this.objs[id].done = true;
    Sound.sfx('chime');
    this.refreshObjectives();
    this.refreshMarkers();
  }
  groupInc(group?: string) {
    if (!group) return;
    for (const o of Object.values(this.objs)) {
      if (o.def.group !== group || o.done) continue;
      o.n++;
      if (o.n >= (o.def.count || 1)) this.markObj(o.def.id);
    }
    this.refreshObjectives();
  }
  refreshMarkers() {
    for (const a of this.acts) {
      if (!a.spr || a.kind === 'pickup' || a.id.startsWith('photo:')) continue;
      a.spr.setVisible(!a.done && this.needsMet(a.need));
    }
    for (const n of this.npcs) if (n.mark) n.mark.setVisible(!!n.def.obj && !this.objs[n.def.obj]?.done && this.needsMet(n.def.need));
  }

  // ---------------------------------------------------------------- update
  update(t: number, dtMs: number) {
    const dt = dtMs / 1000;
    const locked = this.busy || Input.lock > 0 || this.finished;
    const d = locked ? { x: 0, y: 0, run: false } : Input.dir();
    const pl = this.player;
    const swimming = !!this.def.swim && this.tileAt(pl.x, pl.y - 3) === 'P';
    const speed = swimming ? 50 : d.run ? 118 : 72;
    pl.setVelocity(d.x * speed, d.y * speed);
    const moving = d.x !== 0 || d.y !== 0;
    if (moving) {
      if (Math.abs(d.x) > Math.abs(d.y) + 0.01) this.facing = d.x < 0 ? 'left' : 'right';
      else this.facing = d.y < 0 ? 'up' : 'down';
    }
    const mode = swimming ? 'swim' : moving ? (d.run ? 'run' : 'walk') : 'idle';
    const animKey = mode === 'idle' && this.facing === 'down' ? `${this.pKey}-blink` : `${this.pKey}-${mode}-${this.facing}`;
    if (!this.busy && pl.anims.currentAnim?.key !== animKey) pl.anims.play(animKey, true);
    if (moving && !swimming) {
      this.stepT -= dtMs;
      if (this.stepT <= 0) { this.stepT = d.run ? 260 : 380; Sound.sfx('step'); }
    }
    pl.setDepth(pl.y);
    this.pShadow.setPosition(pl.x, pl.y - 1).setVisible(!swimming);
    this.pRipple.setPosition(pl.x, pl.y - 6).setVisible(swimming);
    if (swimming) this.pRipple.setScale(1 + Math.sin(t * 0.008) * 0.12);

    this.updateCompanion(dtMs, moving);
    this.updateNpcs(dtMs);
    this.lighting.update(t);
    if (!locked) {
      this.checkTouches();
      this.updateTarget();
    } else UI.prompt(null);
  }

  trailBehind(distBack: number) {
    let acc = 0;
    for (let i = this.trail.length - 1; i > 0; i--) {
      const a = this.trail[i], b = this.trail[i - 1];
      acc += Math.hypot(a.x - b.x, a.y - b.y);
      if (acc >= distBack) return b;
    }
    return this.trail[0] || null;
  }

  updateCompanion(dtMs: number, playerMoving: boolean) {
    const p = this.player, c = this.partner;
    const last = this.trail[this.trail.length - 1];
    if (!last || Math.hypot(last.x - p.x, last.y - p.y) > 2) {
      this.trail.push({ x: p.x, y: p.y });
      if (this.trail.length > 240) this.trail.shift();
    }
    const distP = Math.hypot(c.x - p.x, c.y - p.y);
    if (distP > 170) {
      const b = this.trailBehind(18) || { x: p.x - 14, y: p.y };
      c.setPosition(b.x, b.y);
    }
    let target: { x: number; y: number } | null = null;
    if (this.busy) {
      target = null;
    } else if (playerMoving) {
      this.idleT = 0;
      this.wander = null;
      if (distP > 18) target = this.trailBehind(18);
    } else {
      this.idleT += dtMs;
      if (this.wander) target = this.wander;
      else if (distP > 26) target = this.trailBehind(16);
      else if (this.idleT > 2600 && this.wanderWait <= 0) {
        for (let k = 0; k < 6; k++) {
          const a = Math.random() * Math.PI * 2, r = 16 + Math.random() * 22;
          const x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r * 0.7;
          if (this.walkable(x, y) && this.walkable(x, y - 4)) { this.wander = { x, y }; break; }
        }
        this.wanderWait = 2500 + Math.random() * 3000;
      }
      this.wanderWait -= dtMs;
    }
    const swimming = !!this.def.swim && this.tileAt(c.x, c.y - 3) === 'P';
    let moved = false;
    if (target) {
      const dx = target.x - c.x, dy = target.y - c.y;
      const m = Math.hypot(dx, dy);
      if (m > 1.5) {
        const sp = (swimming ? 50 : distP > 46 ? 122 : this.wander ? 40 : 74) * (dtMs / 1000);
        const k = Math.min(1, sp / m);
        c.x += dx * k;
        c.y += dy * k;
        moved = true;
        if (Math.abs(dx) > Math.abs(dy)) this.cFacing = dx < 0 ? 'left' : 'right';
        else this.cFacing = dy < 0 ? 'up' : 'down';
      } else if (this.wander) {
        this.wander = null;
        this.lookT = 0;
      }
    }
    if (!moved && !this.busy) {
      // 멈춰 있으면 주변 구경 (가끔 방향 바꾸기) 또는 플레이어 바라보기
      this.lookT -= dtMs;
      if (this.lookT <= 0) {
        this.lookT = 1400 + Math.random() * 2200;
        if (Math.random() < 0.55) {
          const dx = p.x - c.x, dy = p.y - c.y;
          this.cFacing = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
        } else this.cFacing = (['left', 'right', 'up', 'down'] as Dir[])[Math.floor(Math.random() * 4)];
      }
    }
    if (!this.busy) {
      const mode = swimming ? 'swim' : moved ? (distP > 46 ? 'run' : 'walk') : 'idle';
      const key = mode === 'idle' && this.cFacing === 'down' ? `${this.cKey}-blink` : `${this.cKey}-${mode}-${this.cFacing}`;
      if (c.anims.currentAnim?.key !== key) c.anims.play(key, true);
    }
    c.setDepth(c.y - 0.1);
    this.cShadow.setPosition(c.x, c.y - 1).setVisible(!swimming);
    this.cRipple.setPosition(c.x, c.y - 6).setVisible(swimming);
  }

  updateNpcs(dtMs: number) {
    for (const n of this.npcs) {
      n.spr.setDepth(n.spr.y);
      if (!n.def.wander) continue;
      n.wanderT -= dtMs;
      if (n.wanderT <= 0) {
        n.wanderT = 1500 + Math.random() * 3500;
        if (Math.random() < 0.5) {
          n.spr.setVelocity(0, 0);
          n.spr.anims.play(`${n.key}-blink`, true);
        } else {
          const a = Math.random() * Math.PI * 2;
          const tx = n.home.x + Math.cos(a) * n.def.wander * TILE, ty = n.home.y + Math.sin(a) * n.def.wander * TILE * 0.6;
          const dx = tx - n.spr.x, dy = ty - n.spr.y, m = Math.hypot(dx, dy) || 1;
          n.spr.setVelocity((dx / m) * 26, (dy / m) * 26);
          const dir: Dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
          n.spr.anims.play(`${n.key}-walk-${dir}`, true);
          this.time.delayedCall(Math.min(1800, (m / 26) * 1000), () => {
            if (!n.spr.active) return;
            n.spr.setVelocity(0, 0);
            n.spr.anims.play(`${n.key}-idle-${dir}`, true);
          });
        }
      }
    }
  }

  checkTouches() {
    const p = this.player;
    // 아이템 줍기
    for (const a of this.acts) {
      if (a.kind !== 'pickup' || a.done || !a.spr) continue;
      if (Math.hypot(a.spr.x - p.x, a.spr.y - (p.y - 6)) < 13) this.collectPickup(a);
    }
    // 추억 조각
    for (const mm of this.mems) {
      if (!mm.spr.active) continue;
      if (Math.hypot(mm.spr.x - p.x, mm.spr.y - p.y) < 14) this.collectMemory(mm);
    }
    // 출구
    if (this.exitRect) {
      const inside = this.exitRect.contains(p.x, p.y - 2);
      if (inside && this.exitReady) this.finish();
      else if (inside && !this.exitWarned) {
        this.exitWarned = true;
        UI.toast('아직 여기서 할 일이 남아 있어요', 1800);
      } else if (!inside) this.exitWarned = false;
    }
  }

  updateTarget() {
    const p = this.player;
    const [dx, dy] = DV[this.facing];
    const fx = p.x + dx * 10, fy = p.y - 5 + dy * 10;
    let best: typeof this.target = null;
    let bd = 999;
    for (const n of this.npcs) {
      const d = Math.hypot(n.spr.x - fx, n.spr.y - 6 - fy);
      if (d < 21 && d < bd && this.needsMet(n.def.need)) { bd = d; best = { kind: 'npc', ref: n }; }
    }
    for (const a of this.acts) {
      if (a.kind === 'pickup') continue;
      if (a.done && !a.repeat) continue;
      if (!this.needsMet(a.need)) continue;
      const r = a.rect;
      const cx = Phaser.Math.Clamp(fx, r.left, r.right), cy = Phaser.Math.Clamp(fy, r.top, r.bottom);
      const d = Math.hypot(cx - fx, cy - fy);
      if (d < 9 && d < bd) { bd = d; best = { kind: 'act', ref: a }; }
    }
    const c = this.partner;
    const dc = Math.hypot(c.x - fx, c.y - 6 - fy);
    if (!best && dc < 14) best = { kind: 'partner', ref: null };
    this.target = best;
    if (!best) UI.prompt(null);
    else if (best.kind === 'npc') UI.prompt(`${(best.ref as NpcRT).def.name}에게 말 걸기`);
    else if (best.kind === 'partner') UI.prompt(`${DB.characters[this.cKey].name}와(과) 이야기하기`);
    else UI.prompt((best.ref as ActRT).label);
  }

  // ---------------------------------------------------------------- 상호작용
  async onAction() {
    if (this.busy || Input.lock > 0 || this.finished || !this.target) return;
    const tg = this.target;
    this.busy = true;
    UI.prompt(null);
    this.player.setVelocity(0, 0);
    try {
      if (tg.kind === 'npc') await this.talkNpc(tg.ref as NpcRT);
      else if (tg.kind === 'partner') await this.talkPartner();
      else await this.doAct(tg.ref as ActRT);
    } finally {
      this.busy = false;
    }
  }

  faceTo(spr: Phaser.GameObjects.Sprite, key: string, x: number, y: number) {
    const dx = x - spr.x, dy = y - spr.y;
    const dir: Dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
    spr.anims.play(`${key}-idle-${dir}`, true);
  }

  lines(key: string, speaker?: string): Line[] {
    const raw = DB.dialogues.npc[key] || DB.dialogues.events[key] || [];
    return raw.map((l) => (typeof l === 'string' ? { who: speaker || 'narration', text: l } : l));
  }

  async playEvent(key: string) {
    const ls = (DB.dialogues.events[key] || []).map((l) => ({ ...l, who: l.who === 'player' ? this.pKey : l.who === 'partner' ? this.cKey : l.who }));
    if (ls.length) await UI.say(ls);
  }

  async talkNpc(n: NpcRT) {
    if (!n.def.sit && !n.def.anim) this.faceTo(n.spr, n.key, this.player.x, this.player.y);
    const all = this.lines(n.def.lines, n.def.name);
    await UI.say(all.map((l) => ({ ...l, who: l.who === 'player' ? this.pKey : l.who === 'partner' ? this.cKey : l.who })));
    if (n.def.obj) this.markObj(n.def.obj);
    if (!n.def.sit && !n.def.anim && !n.def.wander) n.spr.anims.play(`${n.key}-blink`, true);
  }

  async talkPartner() {
    this.faceTo(this.partner, this.cKey, this.player.x, this.player.y);
    const pool = DB.dialogues.companion[this.def.id]?.length ? DB.dialogues.companion[this.def.id] : DB.dialogues.idle;
    if (!pool?.length) return;
    const text = pool[this.partnerTalkIdx % pool.length];
    this.partnerTalkIdx++;
    // "세은:" / "은아:" 접두사로 화자 지정 가능, 기본은 동행 캐릭터
    const m = text.match(/^(seeun|euna|player|partner):\s*(.*)$/);
    const who = m ? (m[1] === 'player' ? this.pKey : m[1] === 'partner' ? this.cKey : m[1]) : this.cKey;
    await UI.say([{ who, text: m ? m[2] : text }]);
  }

  async doAct(a: ActRT) {
    const photo = (a as ActRT & { photo?: string }).photo;
    if (photo) return this.photoSequence(photo, a);
    switch (a.kind) {
      case 'info':
      case 'obj':
        if (a.lines) await this.playEvent(a.lines);
        if (a.item) { Save.addItem(a.item); UI.itemToast(a.item); Sound.sfx('pick'); }
        if (!a.repeat) a.done = true;
        this.markObj(a.obj);
        this.groupInc(a.group);
        break;
      case 'search':
        Sound.sfx('open');
        if (a.lines) await this.playEvent(a.lines);
        if (a.item) {
          Save.addItem(a.item);
          UI.itemToast(a.item, '찾았다!');
          Sound.sfx('pick');
        } else if (a.emptyLine) await UI.say([{ who: this.pKey, text: a.emptyLine }]);
        a.done = true;
        this.markObj(a.obj);
        this.groupInc(a.group);
        break;
      case 'shop': {
        if (a.lines) await this.playEvent(a.lines);
        const n = await openShop(a.shop!);
        if (n > 0) { this.markObj(a.obj); for (let i = 0; i < n; i++) this.groupInc(a.group); }
        break;
      }
      case 'scene':
        if (a.lines) await this.playEvent(a.lines);
        this.launchMini(a.scene!, { ...(a.data || {}), obj: a.obj, map: this.def.id });
        break;
      case 'sleep':
      case 'exit':
        if (!this.exitReady && a.kind === 'sleep' && !this.free) { await UI.say([{ who: this.pKey, text: '아직 할 일이 남아 있어.' }]); return; }
        if (a.lines) await this.playEvent(a.lines);
        this.finish(true);
        break;
    }
    this.refreshMarkers();
  }

  collectPickup(a: ActRT) {
    a.done = true;
    Sound.sfx('pick');
    const s = a.spr!;
    const sp = (a as ActRT & { spark?: Phaser.GameObjects.Image }).spark;
    sp?.destroy();
    this.tweens.killTweensOf(s);
    this.tweens.add({ targets: s, y: s.y - 18, alpha: 0, scale: 1.6, duration: 450, onComplete: () => s.destroy() });
    if (a.item) { Save.addItem(a.item); UI.itemToast(a.item); }
    this.markObj(a.obj);
    this.groupInc(a.group);
  }

  async collectMemory(mm: { m: Memory; spr: Phaser.GameObjects.Image }) {
    if (this.busy) return;
    this.busy = true;
    const { m, spr } = mm;
    this.tweens.killTweensOf(spr);
    const L = (spr as unknown as { __l: { intensity?: number } }).__l;
    if (L) L.intensity = 0;
    this.tweens.add({ targets: spr, y: spr.y - 22, alpha: 0, angle: 180, duration: 600, onComplete: () => spr.destroy() });
    for (let i = 0; i < 10; i++) {
      const s = this.add.image(spr.x, spr.y - 8, 'mk_spark').setDepth(9500).setScale(0.6);
      const a = (i / 10) * Math.PI * 2;
      this.tweens.add({ targets: s, x: s.x + Math.cos(a) * 24, y: s.y + Math.sin(a) * 16, alpha: 0, duration: 700, onComplete: () => s.destroy() });
    }
    if (!Save.d.memories.includes(m.id)) Save.d.memories.push(m.id);
    Save.write();
    this.player.anims.play(`${this.pKey}-happy`);
    await UI.memoryCard(m, Save.d.memories.length, DB.memories.length);
    this.groupInc('memory');
    this.busy = false;
  }

  /** 포토스팟: 두 사람이 나란히 서서 브이 → 셔터 → 폴라로이드 */
  async photoSequence(spotId: string, a: ActRT) {
    const spot = DB.photospots.find((s) => s.id === spotId)!;
    const p = this.player, c = this.partner;
    this.player.setVelocity(0, 0);
    // 동행 캐릭터가 옆으로 와서 나란히
    const side = this.walkable(p.x + 15, p.y) ? 15 : -15;
    await new Promise<void>((res) => {
      c.anims.play(`${this.cKey}-walk-${side > 0 ? 'right' : 'left'}`, true);
      this.tweens.add({ targets: c, x: p.x + side, y: p.y, duration: 380, onComplete: () => res() });
    });
    a.spr?.setVisible(false);
    UI.showHud(false);
    UI.viewfinder(true, spot.title);
    const cam = this.cameras.main;
    cam.stopFollow();
    const midX = (p.x + c.x) / 2, midY = p.y - 30;
    cam.pan(midX, midY, 600, 'Sine.easeInOut');
    cam.zoomTo(2.3, 600);
    await new Promise((r) => this.time.delayedCall(650, r));
    p.anims.play(`${this.pKey}-happy`);
    c.anims.play(`${this.cKey}-happy`);
    for (const n of ['3', '2', '1']) {
      UI.viewCount(n);
      Sound.sfx('beep');
      await new Promise((r) => this.time.delayedCall(420, r));
    }
    UI.viewCount('');
    UI.viewfinder(false);
    await new Promise((r) => this.time.delayedCall(60, r));
    await takePhoto(this, spotId, { map: this.def.id, day: spot.day });
    a.spr?.setVisible(true).setAlpha(0.55);
    cam.zoomTo(2, 500);
    cam.startFollow(p, true, 0.12, 0.12);
    UI.showHud(true);
    this.refreshObjectives();
    this.markObj('photo_' + spotId);
    this.groupInc('photo');
  }

  launchMini(key: string, data: Record<string, unknown>) {
    UI.showHud(false);
    UI.prompt(null);
    this.player.setVelocity(0, 0);
    this.scene.launch(key, { ...data, fromWorld: true, free: this.free });
    this.scene.pause();
  }

  onResume(data: { obj?: string; result?: unknown }) {
    UI.showHud(true);
    Sound.bgm(this.def.bgm);
    Sound.ambience(this.def.amb || '');
    this.cameras.main.setZoom(2);
    if (data?.obj) this.markObj(data.obj);
    this.refreshObjectives();
  }

  async openMenu() {
    if (this.busy) return;
    this.busy = true;
    await openPauseMenu(this.free);
    this.busy = false;
  }

  async finish(skipOutro = false) {
    if (this.finished) return;
    if (this.free) {
      this.busy = true;
      const i = await UI.ask('자유 여행을 마치고 지도로 돌아갈까요?', [{ label: '돌아가기' }, { label: '조금 더 둘러보기' }]);
      this.busy = false;
      if (i !== 0) {
        this.player.y -= 10;
        return;
      }
      this.finished = true;
      Flow.complete();
      return;
    }
    this.finished = true;
    this.player.setVelocity(0, 0);
    if (!skipOutro && this.def.outro) await this.playEvent(this.def.outro);
    Flow.complete();
  }
}

export { WATER };
