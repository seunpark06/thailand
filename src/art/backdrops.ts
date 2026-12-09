// 배경 일러스트(하늘, 스카이라인, 왓아룬, 바다 등) — 320x180 기준 픽셀 페인팅
import { makeCanvas, P, rng, shade, mix } from './pixel';

export const SKIES: Record<string, string[]> = {
  morning: ['#7cc6ef', '#a8dcf4', '#d4eef7', '#fbe8c8'],
  noon: ['#3fa6e6', '#6cc0ee', '#a6dcf5', '#dff3fb'],
  afternoon: ['#4aa8e0', '#8cc8ec', '#f1dcc0', '#ffd7a0'],
  sunset: ['#2e3580', '#6a4598', '#c8557e', '#ff8a5a', '#ffc46a', '#ffe39a'],
  dusk: ['#141838', '#2a2a66', '#5a3a7c', '#a8507e', '#e8806a'],
  night: ['#0a0c26', '#151a42', '#22285a', '#2e3468'],
  dawn: ['#141838', '#2c2e6a', '#7a4a8a', '#e07a7a', '#ffb87a', '#ffe0a0'],
  winter: ['#2a3058', '#4a5488', '#8a94bc', '#c8cce0'],
};

export function stars(p: P, w: number, h: number, n: number, seed = 1) {
  const R = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = R() * w, y = R() * h;
    const b = R();
    p.px(x, y, b > 0.9 ? '#ffffff' : b > 0.6 ? '#c8d0ff' : '#7a80b8');
    if (b > 0.97) { p.px(x + 1, y, '#8a90c8'); p.px(x - 1, y, '#8a90c8'); p.px(x, y + 1, '#8a90c8'); p.px(x, y - 1, '#8a90c8'); }
  }
}

export function sky(w: number, h: number, key: string, starCount = 0, seed = 1) {
  const { c, x } = makeCanvas(w, h);
  const p = new P(x);
  p.vgrad(0, 0, w, h, SKIES[key] || SKIES.noon);
  if (starCount) stars(p, w, h * 0.7, starCount, seed);
  return c;
}

/** 뭉게구름 한 덩어리 */
export function cloud(p: P, cx: number, cy: number, s: number, R: () => number, col = '#ffffff', shadeCol = '#d6e4f0') {
  const puffs = 4 + ((R() * 4) | 0);
  for (let i = 0; i < puffs; i++) {
    const x = cx + (i - puffs / 2) * s * 0.9 + R() * s * 0.5;
    const y = cy - Math.sin((i / (puffs - 1)) * Math.PI) * s * 0.7;
    p.ellipse(x, y + s * 0.25, s * 0.9, s * 0.55, shadeCol);
    p.ellipse(x, y, s * 0.85, s * 0.55, col);
  }
  p.r(cx - puffs * s * 0.45, cy + s * 0.3, puffs * s * 0.9, Math.max(1, s * 0.3), shadeCol);
}

export function cloudSprite(w: number, h: number, seed: number, col = '#ffffff', shadeCol = '#d6e4f0') {
  const { c, x } = makeCanvas(w, h);
  const p = new P(x);
  const R = rng(seed);
  cloud(p, w / 2, h * 0.6, h * 0.32, R, col, shadeCol);
  return c;
}

/** 방콕 스카이라인 (밤) */
export function skyline(w: number, h: number, seed = 3, opts: { night?: boolean; tall?: boolean; tint?: string } = {}) {
  const { c, x } = makeCanvas(w, h);
  const p = new P(x);
  const R = rng(seed);
  const night = opts.night !== false;
  const layers = [
    { col: night ? '#2a2c5a' : '#9aa8c8', hMin: 0.25, hMax: 0.6, win: night ? '#6a6aa8' : '#b8c8e0', dens: 0.15 },
    { col: night ? '#1c1d40' : '#7888a8', hMin: 0.2, hMax: 0.75, win: night ? '#ffd88a' : '#d8e4f0', dens: 0.35 },
    { col: night ? '#12132c' : '#5a6888', hMin: 0.12, hMax: 0.45, win: night ? '#ffe7a8' : '#c8d8e8', dens: 0.5 },
  ];
  for (const L of layers) {
    let bx = -R() * 10;
    while (bx < w) {
      const bw = 8 + ((R() * 22) | 0);
      const bh = Math.round(h * (L.hMin + R() * (L.hMax - L.hMin)));
      const top = h - bh;
      p.r(bx, top, bw, bh, L.col);
      // 지붕 디테일
      if (R() < 0.3) p.r(bx + bw / 2 - 1, top - 6, 2, 6, L.col);
      if (R() < 0.2) { p.r(bx + 2, top - 3, bw - 4, 3, L.col); }
      for (let wy = top + 3; wy < h - 2; wy += 3)
        for (let wx = bx + 2; wx < bx + bw - 2; wx += 3) if (R() < L.dens) p.px(wx, wy, L.win);
      if (night && R() < 0.25) p.px(bx + bw / 2, top - (R() < 0.3 ? 6 : 1), '#ff4a5a');
      bx += bw + ((R() * 3) | 0);
    }
  }
  if (opts.tall) {
    // 픽셀 지그재그 고층 타워 (마천루 실루엣)
    const tx = Math.round(w * 0.62), th = Math.round(h * 0.95);
    for (let y = h - th; y < h; y++) {
      const notch = Math.floor((y - (h - th)) / 6) % 3 === 0 && y < h - th * 0.4 ? 3 : 0;
      p.r(tx, y, 14 - notch, 1, night ? '#181a3a' : '#6a7898');
      if (y % 3 === 0 && night) for (let i = 2; i < 12 - notch; i += 2) if (R() < 0.6) p.px(tx + i, y, '#bfe0ff');
    }
    p.px(tx + 6, h - th - 2, '#ff4a5a');
  }
  return c;
}

/** 왓아룬 야경: 강 건너편 사원 (반사는 씬에서 따로 처리) */
export function watArun(w: number, h: number, horizon: number) {
  const { c, x } = makeCanvas(w, h);
  const p = new P(x);
  p.vgrad(0, 0, w, horizon, ['#0a0c26', '#141a44', '#232a62', '#3a3470', '#5a3e74']);
  stars(p, w, horizon * 0.6, 90, 7);
  // 달
  p.circle(52, 26, 6, '#fff6d8'); p.circle(54, 25, 5, '#fffbea'); p.px(50, 27, '#f0e4c0');
  // 먼 강둑 실루엣/나무
  const R = rng(9);
  for (let xx = 0; xx < w; xx++) {
    const th = 6 + Math.round(Math.sin(xx * 0.08) * 2 + Math.sin(xx * 0.31) * 1.5 + R() * 2);
    p.r(xx, horizon - th, 1, th, '#141430');
  }
  const cx = Math.round(w * 0.5);
  const gold = '#ffd98a', light = '#fff3d0', mid = '#e8b060', dark = '#a8703a', deep = '#6a4430';
  const prang = (px0: number, base: number, height: number, width: number, bright = 1) => {
    for (let y = 0; y < height; y++) {
      const t = y / height; // 0 = 꼭대기
      let half = Math.round(width * 0.5 * Math.pow(t, 0.75));
      if (t > 0.08) half = Math.max(1, half);
      // 층 (계단형 단)
      const tier = Math.floor(t * 9);
      if (Math.floor((y + 1) / height * 9) !== tier) half += 1;
      const yy = base - height + y;
      for (let k = -half; k <= half; k++) {
        const lt = (k + half) / (half * 2 + 1);
        let col = lt < 0.25 ? light : lt < 0.6 ? gold : lt < 0.85 ? mid : dark;
        if (y % 5 === 0) col = shade(col, -0.18);
        if (bright < 1) col = mix(col, '#3a2a4a', 1 - bright);
        p.px(px0 + k, yy, col);
      }
      // 점점이 장식 조명
      if (y % 7 === 3 && half > 3) { p.px(px0 - half + 1, yy, '#fffef0'); p.px(px0 + half - 1, yy, '#ffe8b0'); }
    }
    // 첨탑
    p.r(px0, base - height - 6, 1, 6, light);
    p.px(px0, base - height - 7, '#ffffff');
  };
  const base = horizon - 4;
  // 기단
  p.r(cx - 70, base - 8, 140, 8, '#c08a4a');
  p.r(cx - 70, base - 8, 140, 1, '#ffe0a0');
  for (let i = -68; i < 70; i += 4) p.px(cx + i, base - 5, '#ffe8b0');
  p.r(cx - 40, base - 16, 80, 8, '#d8a058');
  p.r(cx - 40, base - 16, 80, 1, '#fff0c8');
  prang(cx - 62, base - 6, 46, 14, 0.75);
  prang(cx + 62, base - 6, 46, 14, 0.75);
  prang(cx - 32, base - 14, 66, 20, 0.9);
  prang(cx + 32, base - 14, 66, 20, 0.9);
  prang(cx, base - 14, 118, 34, 1);
  // 옆 건물 + 나무
  for (const sx of [cx - 110, cx + 90]) {
    p.r(sx, base - 14, 24, 14, '#2a2240');
    p.r(sx - 2, base - 20, 28, 6, '#6a3030');
    p.r(sx - 2, base - 20, 28, 1, '#e8b060');
    for (let i = 0; i < 4; i++) p.px(sx + 3 + i * 6, base - 8, '#ffd88a');
  }
  // 강
  p.r(0, horizon, w, h - horizon, '#141634');
  return c;
}

/** 수평선 바다 + 하늘 (요트/해변) */
export function seaScene(w: number, h: number, horizon: number, skyKey: string, sunY: number | null, seed = 4) {
  const { c, x } = makeCanvas(w, h);
  const p = new P(x);
  const stops = SKIES[skyKey] || SKIES.sunset;
  p.vgrad(0, 0, w, horizon, stops);
  const R = rng(seed);
  if (skyKey === 'dusk' || skyKey === 'night') stars(p, w, horizon * 0.5, 40, seed);
  // 구름
  for (let i = 0; i < 6; i++) {
    const cc = skyKey === 'sunset' ? '#ffb38a' : skyKey === 'dusk' ? '#b0608a' : '#ffffff';
    const cs = skyKey === 'sunset' ? '#e07a7a' : skyKey === 'dusk' ? '#6a3a6a' : '#d8e8f4';
    cloud(p, R() * w, 15 + R() * horizon * 0.5, 4 + R() * 5, R, cc, cs);
  }
  if (sunY !== null) {
    const sunCol = skyKey === 'sunset' ? '#ffe9a8' : skyKey === 'dusk' ? '#ff8a5a' : '#fff8e0';
    p.circle(w * 0.7, sunY, 13, mix(sunCol, stops[stops.length - 1], 0.4));
    p.circle(w * 0.7, sunY, 10, sunCol);
    if (sunY + 10 > horizon) p.r(0, horizon, w, 0, sunCol);
  }
  // 섬 실루엣
  p.ellipse(w * 0.18, horizon, 28, 6, shade(stops[stops.length - 2], -0.45));
  p.ellipse(w * 0.27, horizon, 16, 4, shade(stops[stops.length - 2], -0.5));
  // 바다
  const seaTop = skyKey === 'sunset' ? '#e8806a' : skyKey === 'dusk' ? '#5a3a6a' : '#3aa6d0';
  const seaBot = skyKey === 'sunset' ? '#2a4a8a' : skyKey === 'dusk' ? '#151838' : '#1a6a9a';
  p.vgrad(0, horizon, w, h - horizon, [seaTop, mix(seaTop, seaBot, 0.5), seaBot]);
  // 태양 반사 기둥
  if (sunY !== null && sunY < horizon + 6) {
    for (let y = horizon + 1; y < h; y += 2) {
      const wdt = 3 + (y - horizon) * 0.35 + R() * 6;
      const col = skyKey === 'sunset' ? '#ffe0a0' : skyKey === 'dusk' ? '#ff9a6a' : '#ffffff';
      p.r(w * 0.7 - wdt / 2 + (R() * 4 - 2), y, wdt * (0.3 + R() * 0.5), 1, col);
    }
  }
  return c;
}

/** 서울 겨울 밤 창밖 (인트로) */
export function seoulWinter(w: number, h: number) {
  const { c, x } = makeCanvas(w, h);
  const p = new P(x);
  p.vgrad(0, 0, w, h, SKIES.winter);
  stars(p, w, h * 0.3, 20, 5);
  const sl = skyline(w, Math.round(h * 0.5), 12, { night: true });
  x.drawImage(sl, 0, h - Math.round(h * 0.5));
  p.r(0, h - 10, w, 10, '#e8eef8');
  for (let i = 0; i < w; i += 3) p.px(i, h - 11, '#ffffff');
  return c;
}

/** 이동 장면용 패럴랙스 레이어 */
export function hills(w: number, h: number, col: string, seed: number, amp = 0.5) {
  const { c, x } = makeCanvas(w, h);
  const p = new P(x);
  const R = rng(seed);
  const ph = R() * 10;
  for (let xx = 0; xx < w; xx++) {
    const t = (xx / w) * Math.PI * 2;
    const y = Math.round(h * (1 - amp) + Math.sin(t * 2 + ph) * h * amp * 0.35 + Math.sin(t * 5 + ph * 2) * h * amp * 0.15);
    p.r(xx, y, 1, h - y, col);
  }
  return c;
}

export function palmRow(w: number, h: number, col: string, seed: number, gap = 40) {
  const { c, x } = makeCanvas(w, h);
  const p = new P(x);
  const R = rng(seed);
  for (let px0 = 10; px0 < w - 10; px0 += gap * (0.6 + R() * 0.8)) {
    const th = h * (0.55 + R() * 0.35);
    const lean = R() < 0.5 ? -1 : 1;
    let tx = px0, ty = h;
    for (let i = 0; i < th; i++) {
      tx = px0 + Math.sin((i / th) * 1.5) * 6 * lean;
      ty = h - i;
      p.r(tx - 1, ty, 3, 1, col);
    }
    for (let f = 0; f < 7; f++) {
      const a = -Math.PI + (f / 6) * Math.PI;
      for (let k = 0; k < 14; k++) {
        const fx = tx + Math.cos(a) * k * 1.1, fy = ty + Math.sin(a) * k * 0.5 + (k * k) / 26;
        p.px(fx, fy, col); p.px(fx, fy + 1, col);
      }
    }
  }
  return c;
}
