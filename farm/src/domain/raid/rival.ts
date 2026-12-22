/**
 * Computer farms to raid. Each one is made from a number (its seed), so the same farm comes back after a reload.
 * Harder farms have more and stronger defenses, fewer gates, bigger stacks and more loot.
 * They are clearly computer farms: no fake players (farm/CLAUDE.md).
 */
import { CELL, DEFENSES, F0, F1, FENCE_COST, FENCE_HP, GRID } from './rules';

export type Seg = [number, number, number, number];
/** A fence panel that animals can knock down: x1, y1, x2, y2, health, full health. */
export type Panel = [number, number, number, number, number, number];

export interface RivalStack {
  x: number;
  y: number;
  hay0: number;
  hay: number;
  /** Each needle hides at a depth: found once that share of the stack is eaten. */
  needles: { depth: number; found: boolean }[];
  known: boolean;
  done: boolean;
}

export interface RivalDefense {
  type: string;
  lv: number;
  x: number;
  y: number;
}

export interface RivalFarm {
  seed: number;
  tier: number;
  name: string;
  gates: [number, number][];
  fences: Panel[];
  stacks: RivalStack[];
  defenses: RivalDefense[];
  mud: { x: number; y: number; r: number }[];
  pen: { x: number; y: number; w: number; h: number; lv: number; cap: number };
  loot: { coins: number; hay: number };
}

export function mulberry(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const dist = (a: number, b: number, c: number, d: number): number => Math.hypot(a - c, b - d);
export const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
export function stackR(s: { hay: number }): number {
  return 16 + Math.sqrt(Math.max(s.hay, 0)) * 1.25;
}
export function segDist(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy;
  const t = l ? clamp(((px - x1) * dx + (py - y1) * dy) / l, 0, 1) : 0;
  return dist(px, py, x1 + dx * t, y1 + dy * t);
}
export const cellOf = (x: number, y: number): number => clamp(Math.floor(y / CELL), 0, GRID - 1) * GRID + clamp(Math.floor(x / CELL), 0, GRID - 1);

/** Defenses by tier (type + level). Tier 0 is a first, gentle farm for brand new players. */
const TIERS = [
  'bees1',
  'farmer1 bees1',
  'farmer1 catapult1 goose1 bale1',
  'farmer1 catapult1 sprinkler1 goose1 bees1 bale1',
  'farmer2 catapult1 sprinkler1 goose1 bull1 bees1 bale1',
  'farmer2 catapult2 sprinkler2 goose1 bull1 bees1 bale2',
  'farmer2 farmer2 catapult2 sprinkler2 goose2 bull2 bees2 bale2',
  'farmer3 farmer3 catapult3 catapult2 sprinkler3 goose3 bull3 bees3 bees2 bale3',
];
export const MAX_TIER = TIERS.length - 1;

const NAMES = ['Clover Hill', 'Muddy Boots', 'Rusty Gate', 'Pumpkin Patch', 'Old Mill', 'Sunny Side', 'Crooked Creek', 'Maple Hollow', 'Windy Ridge', 'Duck Pond', 'Red Fox', 'Honey Meadow'];

/** Which tier a player meets: grows with level, so a new farm meets gentle farms first. */
export function tierFor(level: number): number {
  return clamp(Math.floor((level + 1) / 3), 0, MAX_TIER);
}

/** Whether a straight line crosses any fence panel. */
function crosses(fences: Panel[], x1: number, y1: number, x2: number, y2: number): Panel | null {
  const o = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) => Math.sign((bx - ax) * (cy - ay) - (by - ay) * (cx - ax));
  for (const pn of fences) {
    const [a, b, c, d] = pn;
    if (o(x1, y1, x2, y2, a, b) !== o(x1, y1, x2, y2, c, d) && o(a, b, c, d, x1, y1) !== o(a, b, c, d, x2, y2)) return pn;
  }
  return null;
}
export { crosses as crossPanel };

export interface Grid {
  blocked: Uint8Array;
  /** Distance to each stack (by index), in path steps. */
  flows: Float32Array[];
}

/** Paths: one distance field per stack. A fence cell can be crossed, but it costs FENCE_COST. */
export function buildGrid(fences: Panel[], stacks: RivalStack[]): Grid {
  const b = new Uint8Array(GRID * GRID);
  for (const [x1, y1, x2, y2] of fences) {
    const xa = Math.min(x1, x2) - 7, xb = Math.max(x1, x2) + 7, ya = Math.min(y1, y2) - 7, yb = Math.max(y1, y2) + 7;
    for (let gy = Math.floor(ya / CELL); gy <= Math.floor(yb / CELL); gy++)
      for (let gx = Math.floor(xa / CELL); gx <= Math.floor(xb / CELL); gx++) {
        if (gx < 0 || gy < 0 || gx >= GRID || gy >= GRID) continue;
        const cx0 = gx * CELL, cy0 = gy * CELL;
        if (xb > cx0 && xa < cx0 + CELL && yb > cy0 && ya < cy0 + CELL) b[gy * GRID + gx] = 1;
      }
  }
  const flows = stacks.map((s) => {
    const d = new Float32Array(GRID * GRID).fill(1e9);
    const q: number[] = [];
    const reach = stackR(s) + 14;
    for (let gy = 0; gy < GRID; gy++)
      for (let gx = 0; gx < GRID; gx++) {
        const k = gy * GRID + gx;
        if (b[k]) continue;
        if (dist(gx * CELL + 10, gy * CELL + 10, s.x, s.y) <= reach + 10) { d[k] = 0; q.push(k); }
      }
    let head = 0;
    while (head < q.length) {
      const k = q[head++]!;
      const gx = k % GRID, gy = (k / GRID) | 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = gx + dx, ny = gy + dy;
          if (nx < 0 || ny < 0 || nx >= GRID || ny >= GRID) continue;
          const nk = ny * GRID + nx;
          if (dx && dy && (b[nk] || b[gy * GRID + nx] || b[ny * GRID + gx])) continue;
          const nd = d[k]! + (dx && dy ? 1.414 : 1) + (b[nk] ? FENCE_COST : 0);
          if (nd < d[nk]! - 1e-6) { d[nk] = nd; q.push(nk); }
        }
    }
    return d;
  });
  return { blocked: b, flows };
}

/** Make computer farm `seed` at difficulty `tier`. */
export function makeRival(seed: number, tier: number): RivalFarm {
  const n = clamp(tier, 0, MAX_TIER);
  const rnd = mulberry(9001 + seed * 7919);
  const shuffle = <T,>(a: T[]): T[] => a.map((v) => [rnd(), v] as const).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
  const segs: Seg[] = [];
  const gatesAt: [number, number][] = [];
  // the perimeter, with gates; later farms are fully closed in
  const gates = n <= 1 ? 4 : n <= 3 ? 3 : n <= 4 ? 2 : n <= 5 ? 1 : 0;
  const open = shuffle(['top', 'right', 'bottom', 'left']).slice(0, gates);
  const gap = 64;
  for (const side of ['top', 'right', 'bottom', 'left']) {
    const horiz = side === 'top' || side === 'bottom';
    const c = side === 'top' || side === 'left' ? F0 : F1;
    if (open.includes(side)) {
      const g = F0 + 60 + rnd() * (F1 - F0 - 120 - gap);
      if (horiz) { segs.push([F0, c, g, c], [g + gap, c, F1, c]); gatesAt.push([g + gap / 2, c]); }
      else { segs.push([c, F0, c, g], [c, g + gap, c, F1]); gatesAt.push([c, g + gap / 2]); }
    } else if (horiz) segs.push([F0, c, F1, c]);
    else segs.push([c, F0, c, F1]);
  }
  // the net-gun farmer's pen, in the corner farthest from every gate so it never blocks the way in
  const lv = n >= 6 ? 3 : n >= 4 ? 2 : 1, sz = [0, 60, 72, 84][lv]!;
  const corners: [number, number][] = shuffle([[F0 + 20, F0 + 20], [F1 - 20 - sz, F0 + 20], [F0 + 20, F1 - 20 - sz], [F1 - 20 - sz, F1 - 20 - sz]]);
  const far = ([x, y]: [number, number]) => (gatesAt.length ? Math.min(...gatesAt.map(([gx, gy]) => dist(x + sz / 2, y + sz / 2, gx, gy))) : 0);
  const [px, py] = corners.sort((a, b) => far(b) - far(a))[0]!;
  const pen = { x: px, y: py, w: sz, h: sz, lv, cap: [0, 3, 5, 8][lv]! };
  const penSegs: Seg[] = [[px, py, px + sz, py], [px, py + sz, px + sz, py + sz]];
  penSegs.push(px < (F0 + F1) / 2 ? [px, py, px, py + sz] : [px + sz, py, px + sz, py + sz]);
  segs.push(...penSegs);
  // haystacks
  const count = n <= 1 ? 2 : 3;
  const base = n <= 1 ? [220, 340] : [240 + 50 * n, 300 + 60 * n, 360 + 70 * n];
  const stacks: RivalStack[] = [];
  for (let i = 0; i < count; i++) {
    let x = 0, y = 0, ok = false, tries = 0;
    while (!ok && tries++ < 400) {
      x = F0 + 75 + rnd() * (F1 - F0 - 150);
      y = F0 + 75 + rnd() * (F1 - F0 - 150);
      ok = stacks.every((s) => dist(x, y, s.x, s.y) > 165) && dist(x, y, pen.x + 30, pen.y + 30) > 120;
    }
    const hay = Math.round(base[i % base.length]! * (0.85 + rnd() * 0.3));
    stacks.push({ x, y, hay0: hay, hay, needles: [], known: false, done: false });
  }
  // 3 needles: bigger stacks are more likely to hide one
  for (let k = 0; k < 3; k++) {
    const tot = stacks.reduce((a, s) => a + s.hay0, 0);
    let r = rnd() * tot, pick = stacks[0]!;
    for (const st of stacks) { r -= st.hay0; if (r <= 0) { pick = st; break; } }
    pick.needles.push({ depth: 0.3 + rnd() * 0.7, found: false });
  }
  // from tier 3 an inner fence rings the biggest stack, with one gap (goats hop it, the rest walk round or shove)
  if (n >= 3) {
    const s = [...stacks].sort((a, b) => b.hay0 - a.hay0)[0]!;
    const h = Math.round(stackR(s) + 34);
    const x0 = s.x - h, x1 = s.x + h, y0 = s.y - h, y1 = s.y + h, side = Math.floor(rnd() * 4), gp = 50;
    const ring: Seg[] = [[x0, y0, x1, y0], [x1, y0, x1, y1], [x0, y1, x1, y1], [x0, y0, x0, y1]];
    ring.forEach((sg, i) => {
      if (i !== side) { segs.push(sg); return; }
      if (i % 2 === 0) { const m = s.x - gp / 2; segs.push([x0, sg[1], m, sg[1]], [m + gp, sg[1], x1, sg[1]]); }
      else { const m = s.y - gp / 2; segs.push([sg[0], y0, sg[0], m], [sg[0], m + gp, sg[0], y1]); }
    });
  }
  // defenses around the haystacks; traps hide on the way in
  const defenses: RivalDefense[] = [];
  const free = (x: number, y: number, pad: number) => {
    if (x < F0 + 20 || y < F0 + 20 || x > F1 - 20 || y > F1 - 20) return false;
    if (stacks.some((s) => dist(x, y, s.x, s.y) < stackR(s) + pad)) return false;
    if (defenses.some((d) => dist(x, y, d.x, d.y) < 46)) return false;
    if (segs.some(([a, b, c, d]) => segDist(x, y, a, b, c, d) < 16)) return false;
    return !(x > pen.x - 16 && x < pen.x + pen.w + 16 && y > pen.y - 16 && y < pen.y + pen.h + 16);
  };
  TIERS[n]!.split(' ').forEach((w, i) => {
    const type = w.slice(0, -1), dl = +w.slice(-1), D = DEFENSES[type]!;
    let x = 0, y = 0, ok = false, tries = 0;
    while (!ok && tries++ < 400) {
      const s = stacks[(i + Math.floor(rnd() * stacks.length)) % stacks.length]!, a = rnd() * Math.PI * 2;
      const d = stackR(s) + (D.trap ? 30 + rnd() * 70 : type === 'bull' ? 70 + rnd() * 60 : type === 'goose' ? 30 + rnd() * 25 : 40 + rnd() * 45);
      x = s.x + Math.cos(a) * d;
      y = s.y + Math.sin(a) * d;
      ok = free(x, y, D.trap ? 22 : 28);
    }
    if (ok) defenses.push({ type, lv: dl, x, y });
  });
  // mud puddles slow pigs down
  const mud: RivalFarm['mud'] = [];
  for (let i = 0; i < (n <= 1 ? 1 : 2); i++) {
    const s = stacks[(i + 1) % stacks.length]!, a = rnd() * Math.PI * 2, d = stackR(s) + 95;
    mud.push({ x: clamp(s.x + Math.cos(a) * d, F0 + 30, F1 - 30), y: clamp(s.y + Math.sin(a) * d, F0 + 30, F1 - 30), r: 30 });
  }
  // split every fence into panels animals can knock down
  let fences: Panel[] = [];
  for (const [x1, y1, x2, y2] of segs) {
    const k = Math.max(1, Math.round(Math.hypot(x2 - x1, y2 - y1) / 32));
    for (let i = 0; i < k; i++) fences.push([x1 + ((x2 - x1) * i) / k, y1 + ((y2 - y1) * i) / k, x1 + ((x2 - x1) * (i + 1)) / k, y1 + ((y2 - y1) * (i + 1)) / k, FENCE_HP, FENCE_HP]);
  }
  // safety: if a haystack can't be reached from outside, take the pen walls away
  const g = buildGrid(fences, stacks);
  const outside = cellOf(20, 20);
  if (g.flows.some((f) => f[outside]! >= 1e8)) {
    fences = fences.filter(([a, b, c, d]) => !(Math.min(a, c) >= pen.x - 1 && Math.max(a, c) <= pen.x + pen.w + 1 && Math.min(b, d) >= pen.y - 1 && Math.max(b, d) <= pen.y + pen.h + 1));
  }
  const name = `${NAMES[seed % NAMES.length]} Farm`;
  return { seed, tier: n, name, gates: gatesAt, fences, stacks, defenses, mud, pen, loot: lootFor(n) };
}

/** What all 3 needles are worth. Each needle found takes a third. */
export function lootFor(tier: number): { coins: number; hay: number } {
  return { coins: 800 + 700 * tier, hay: 60 + 40 * tier };
}
