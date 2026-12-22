/**
 * One raid, step by step. Pure and framework-free: the Phaser raid scene draws it, tests run it headless.
 * Ported from the raid test the owner signed off (2026-12-14), with seeded randomness so a raid replays exactly.
 */
import { DEFENSES, F0, F1, GRID, KINDS, KIND_ORDER, MAP, RAID_SECONDS, CELL } from './rules';
import { buildGrid, cellOf, clamp, crossPanel, dist, mulberry, segDist, stackR, type Grid, type Panel, type RivalFarm } from './rival';

export type AnimalState = 'walk' | 'eat' | 'idle' | 'bash' | 'ko' | 'netted' | 'caught' | 'asleep' | 'gone';

export interface RaidAnimal {
  id: number;
  kind: string;
  x: number;
  y: number;
  st: AnimalState;
  hp: number;
  /** Flashes briefly when hit. */
  hit: number;
  target: number;
  ate: number;
  coma: number;
  koT: number;
  mudT: number;
  mud: number;
  dir: number;
}

export interface LiveDefense {
  type: string;
  lv: number;
  x: number;
  y: number;
  hx: number;
  hy: number;
  cd: number;
  hidden: boolean;
  used: boolean;
  mode: 'home' | 'chase' | 'charge';
  target: RaidAnimal | null;
  ang: number;
  /** Sprinkler: seconds of jet left. Bees: seconds of buzzing left. Bale: rolling. */
  act: number;
  rolling: boolean;
  run: number;
  hits: Set<number>;
  face: number;
  /** Short "just fired" timer for the picture. */
  fire: number;
}

export type Shot =
  | { k: 'net'; x: number; y: number; a: RaidAnimal; dmg: number; done?: boolean }
  | { k: 'tomato'; x0: number; y0: number; tx: number; ty: number; t: number; T: number; dmg: number; r: number; done?: boolean };

/** Something to show: a word that pops up, a needle found, a fence crashing down. */
export interface RaidFx {
  kind: 'say' | 'needle' | 'crash' | 'splat' | 'warm' | 'cold';
  x: number;
  y: number;
  text: string;
}

export type RaidPhase = 'scout' | 'raid' | 'over';
export type EndWhy = 'time' | 'all' | 'army' | 'ended';

export interface RaidOutcome {
  found: number;
  /** Animals that went on the raid, by kind. */
  sent: Record<string, number>;
  /** Netted into the farm's pen: the farm keeps them. */
  lost: Record<string, number>;
  /** Knocked out or dozed off: they come home tired. */
  tired: number;
  why: EndWhy;
}

const STEP = 1 / 30;

export class RaidSim {
  readonly farm: RivalFarm;
  fences: Panel[];
  broken: Panel[] = [];
  grid: Grid;
  defenses: LiveDefense[];
  animals: RaidAnimal[] = [];
  shots: Shot[] = [];
  /** New effects since the last `drainFx`. */
  private fx: RaidFx[] = [];
  phase: RaidPhase = 'scout';
  t = RAID_SECONDS;
  found = 0;
  /** Animals still waiting to be dropped, by kind. */
  left: Record<string, number>;
  readonly sent: Record<string, number> = {};
  why: EndWhy | null = null;
  netted = 0;
  private acc = 0;
  private rnd: () => number;
  private nextId = 1;
  /** Bumped when a fence falls, so the scene can redraw fences. */
  fenceVersion = 0;

  constructor(farm: RivalFarm, army: Record<string, number>, seed = farm.seed) {
    // the farm is copied so the raid never changes the farm it came from
    this.farm = { ...farm, stacks: farm.stacks.map((s) => ({ ...s, needles: s.needles.map((n) => ({ ...n })) })) };
    this.fences = farm.fences.map((p) => [...p] as Panel);
    this.grid = buildGrid(this.fences, this.farm.stacks);
    this.left = { ...army };
    this.rnd = mulberry(seed * 31 + 7);
    this.defenses = farm.defenses.map((d) => ({
      ...d, hx: d.x, hy: d.y, cd: 0.8 + this.rnd(), hidden: !!DEFENSES[d.type]!.trap, used: false, mode: 'home', target: null,
      ang: 0, act: 0, rolling: false, run: 0, hits: new Set(), face: 1, fire: 0,
    }));
  }

  get stacks() {
    return this.farm.stacks;
  }

  /** Animals may only be dropped on the grass outside the farm's fence. */
  static inDropZone(x: number, y: number): boolean {
    if (x < 8 || y < 8 || x > MAP - 8 || y > MAP - 8) return false;
    return !(x > F0 - 10 && x < F1 + 10 && y > F0 - 10 && y < F1 + 10);
  }

  drop(kind: string, x: number, y: number): boolean {
    if (this.phase === 'over' || !this.left[kind] || !RaidSim.inDropZone(x, y) || !KINDS[kind]) return false;
    this.left[kind]!--;
    this.sent[kind] = (this.sent[kind] ?? 0) + 1;
    const K = KINDS[kind]!;
    this.animals.push({ id: this.nextId++, kind, x, y, st: 'walk', hp: K.hp, hit: 0, target: -1, ate: 0, coma: 0, koT: 0, mudT: 0, mud: -1, dir: this.rnd() * 6.28 });
    this.phase = 'raid';
    return true;
  }

  /** Advance by `dt` seconds of game time, in fixed steps. */
  advance(dt: number): void {
    this.acc += Math.min(dt, 0.25);
    while (this.acc >= STEP && this.phase !== 'over') {
      this.acc -= STEP;
      this.step(STEP);
    }
  }

  end(why: EndWhy = 'ended'): void {
    if (this.phase === 'over') return;
    this.phase = 'over';
    this.why = why;
  }

  drainFx(): RaidFx[] {
    const f = this.fx;
    this.fx = [];
    return f;
  }

  outcome(): RaidOutcome {
    const lost: Record<string, number> = {};
    let tired = 0;
    for (const a of this.animals) {
      if (a.st === 'caught' || a.st === 'netted') lost[a.kind] = (lost[a.kind] ?? 0) + 1;
      else if (a.st === 'ko' || a.st === 'gone' || a.st === 'asleep') tired++;
    }
    return { found: this.found, sent: { ...this.sent }, lost, tired, why: this.why ?? 'ended' };
  }

  private say(x: number, y: number, text: string, kind: RaidFx['kind'] = 'say'): void {
    this.fx.push({ kind, x, y: y - 16, text });
  }

  private alive(a: RaidAnimal): boolean {
    return a.st === 'walk' || a.st === 'eat' || a.st === 'idle' || a.st === 'bash';
  }

  private pickTarget(a: RaidAnimal): number {
    const K = KINDS[a.kind]!;
    let best = -1, bd = 1e9, fallback = -1, fd = 1e9;
    this.stacks.forEach((s, i) => {
      if (s.done) return;
      const d = K.hop ? dist(a.x, a.y, s.x, s.y) / CELL : this.grid.flows[i]![cellOf(a.x, a.y)]!;
      if (d >= 1e8) return;
      if (s.known && !s.needles.some((n) => !n.found)) { if (d < fd) { fd = d; fallback = i; } return; }
      if (d < bd) { bd = d; best = i; }
    });
    return best >= 0 ? best : fallback;
  }

  private step(dt: number): void {
    if (this.phase === 'raid') {
      this.t -= dt;
      if (this.t <= 0) { this.t = 0; this.end('time'); return; }
    }
    const pen = this.farm.pen;
    const prev = new Map<number, [number, number]>();
    for (const a of this.animals) prev.set(a.id, [a.x, a.y]);
    for (const a of this.animals) {
      const K = KINDS[a.kind]!;
      a.hit = Math.max(0, a.hit - dt);
      if (a.st === 'gone' || a.st === 'asleep' || a.st === 'caught') continue;
      if (a.st === 'ko') { a.koT -= dt; if (a.koT <= 0) a.st = 'gone'; continue; }
      if (a.st === 'netted') {
        const px = pen.x + pen.w / 2, py = pen.y + pen.h / 2, ang = Math.atan2(py - a.y, px - a.x);
        a.x += Math.cos(ang) * 120 * dt;
        a.y += Math.sin(ang) * 120 * dt;
        if (dist(a.x, a.y, px, py) < 8) { a.st = 'caught'; a.x = px + (this.rnd() - 0.5) * (pen.w - 24); a.y = py + (this.rnd() - 0.5) * (pen.h - 24); }
        continue;
      }
      // pigs stop to roll in mud
      if (a.kind === 'pig') {
        if (a.mudT > 0) { a.mudT -= dt; continue; }
        const mi = this.farm.mud.findIndex((m, i) => i !== a.mud && dist(a.x, a.y, m.x, m.y) < m.r);
        if (mi >= 0) { a.mud = mi; a.mudT = 3.5; this.say(a.x, a.y, 'Mud!'); continue; }
      }
      // pigs sniff out which stacks still hide a needle
      if (K.sniff) for (const s of this.stacks) if (!s.known && dist(a.x, a.y, s.x, s.y) < K.sniff + stackR(s)) {
        s.known = true;
        const warm = s.needles.some((n) => !n.found);
        this.say(s.x, s.y - stackR(s), warm ? 'Warm!' : 'Cold', warm ? 'warm' : 'cold');
      }
      const cur = a.target >= 0 ? this.stacks[a.target] : undefined;
      if (!cur || cur.done || (cur.known && !cur.needles.some((n) => !n.found) && this.pickTarget(a) !== a.target)) {
        const t = this.pickTarget(a);
        if (t !== a.target) { a.target = t; a.ate = 0; a.st = 'walk'; }
      }
      if (a.target < 0) { a.st = 'idle'; continue; }
      const s = this.stacks[a.target]!, rr = stackR(s) + K.r + 2, d = dist(a.x, a.y, s.x, s.y);
      if (d <= rr + 3) {
        a.st = 'eat';
        const bite = K.eat * dt;
        s.hay = Math.max(0, s.hay - bite);
        a.ate += bite;
        a.dir = Math.atan2(s.y - a.y, s.x - a.x);
        if (d > rr + 1) { a.x += Math.cos(a.dir) * Math.min(d - rr, K.speed * dt); a.y += Math.sin(a.dir) * Math.min(d - rr, K.speed * dt); }
        this.checkNeedles(s);
        if (a.ate > K.coma) {
          a.coma += dt;
          if (a.coma > 1 && this.rnd() < dt * 0.25) { a.st = 'asleep'; this.say(a.x, a.y, 'Zzz'); }
        }
      } else {
        a.st = 'walk';
        let tx: number, ty: number;
        if (K.hop) { tx = s.x; ty = s.y; }
        else {
          const k = cellOf(a.x, a.y), gx = k % GRID, gy = (k / GRID) | 0, fl = this.grid.flows[a.target]!, bl = this.grid.blocked;
          let bk = k, bv = fl[k]!;
          for (let dy = -1; dy <= 1; dy++)
            for (let dx = -1; dx <= 1; dx++) {
              const nx = gx + dx, ny = gy + dy;
              if (nx < 0 || ny < 0 || nx >= GRID || ny >= GRID) continue;
              const nk = ny * GRID + nx;
              if (dx && dy && (bl[nk] || bl[gy * GRID + nx] || bl[ny * GRID + gx])) continue;
              if (fl[nk]! < bv) { bv = fl[nk]!; bk = nk; }
            }
          if (bv === 0 || bk === k) { tx = s.x; ty = s.y; }
          else { tx = (bk % GRID) * CELL + 10; ty = ((bk / GRID) | 0) * CELL + 10; }
          // the way in goes through a fence: walk up to it and knock it down
          const pn = crossPanel(this.fences, a.x, a.y, tx, ty);
          if (pn && segDist(a.x, a.y, pn[0], pn[1], pn[2], pn[3]) <= K.r + 5) {
            a.st = 'bash';
            a.dir = Math.atan2(ty - a.y, tx - a.x);
            pn[4] -= K.bash * dt;
            if (pn[4] <= 0) this.breakPanel(pn);
            continue;
          }
        }
        const ang = Math.atan2(ty - a.y, tx - a.x);
        a.dir = ang;
        a.x += Math.cos(ang) * K.speed * dt;
        a.y += Math.sin(ang) * K.speed * dt;
      }
    }
    // keep animals from piling onto one spot
    const live = this.animals.filter((a) => this.alive(a));
    for (let i = 0; i < live.length; i++)
      for (let j = i + 1; j < live.length; j++) {
        const a = live[i]!, b = live[j]!;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), m = KINDS[a.kind]!.r + KINDS[b.kind]!.r;
        if (d > 0 && d < m) { const p = (m - d) / 2; a.x -= (dx / d) * p; a.y -= (dy / d) * p; b.x += (dx / d) * p; b.y += (dy / d) * p; }
      }
    for (const d of this.defenses) this.stepDef(d, dt);
    this.stepShots(dt);
    // nobody but hoppers walks through a standing fence
    for (const a of this.animals) {
      const p = prev.get(a.id);
      if (p && this.alive(a) && !KINDS[a.kind]!.hop && crossPanel(this.fences, p[0], p[1], a.x, a.y)) { a.x = p[0]; a.y = p[1]; }
    }
    if (this.phase === 'raid') {
      if (this.found >= 3) return this.end('all');
      const anyLeft = KIND_ORDER.some((k) => (this.left[k] ?? 0) > 0);
      const active = this.animals.some((a) => a.st === 'walk' || a.st === 'eat' || a.st === 'bash' || a.st === 'netted' || a.st === 'ko' || (a.kind === 'pig' && a.mudT > 0));
      if (!anyLeft && !active) this.end('army');
    }
  }

  private checkNeedles(s: RivalFarm['stacks'][number]): void {
    const eaten = 1 - s.hay / s.hay0;
    for (const n of s.needles) if (!n.found && eaten >= n.depth) {
      n.found = true;
      this.found++;
      this.fx.push({ kind: 'needle', x: s.x, y: s.y - stackR(s) - 10, text: 'Needle!' });
    }
    if (s.hay <= 0) { s.done = true; s.known = true; }
    else if (s.known && s.needles.length && s.needles.every((n) => n.found)) s.done = true;
  }

  private breakPanel(pn: Panel): void {
    this.fences = this.fences.filter((q) => q !== pn);
    this.broken.push(pn);
    this.grid = buildGrid(this.fences, this.stacks);
    this.fenceVersion++;
    this.fx.push({ kind: 'crash', x: (pn[0] + pn[2]) / 2, y: (pn[1] + pn[3]) / 2 - 12, text: 'Crash!' });
  }

  private nearest(x: number, y: number, r: number, min = 0): RaidAnimal | null {
    let best: RaidAnimal | null = null, bd = r;
    for (const a of this.animals) {
      if (!this.alive(a)) continue;
      const d = dist(x, y, a.x, a.y);
      if (d < bd && d >= min) { bd = d; best = a; }
    }
    return best;
  }

  private moveTo(o: LiveDefense, x: number, y: number, sp: number, dt: number): boolean {
    const d = dist(o.x, o.y, x, y);
    if (d < 1) return true;
    const a = Math.atan2(y - o.y, x - o.x), m = Math.min(d, sp * dt);
    o.x += Math.cos(a) * m;
    o.y += Math.sin(a) * m;
    o.face = Math.cos(a) < 0 ? -1 : 1;
    return d <= sp * dt;
  }

  /** At 0 health a netted animal goes to the pen (while it has room); anything else is knocked out. */
  private hurt(a: RaidAnimal, dmg: number, by: string): void {
    if (!this.alive(a)) return;
    a.hp -= dmg;
    a.hit = 0.15;
    if (a.hp > 0) return;
    if (by === 'farmer' && this.netted < this.farm.pen.cap) { a.st = 'netted'; this.netted++; this.say(a.x, a.y, 'Netted!'); return; }
    a.st = 'ko';
    a.koT = 1;
    this.say(a.x, a.y, DEFENSES[by]!.ko);
  }

  private stepDef(d: LiveDefense, dt: number): void {
    const D = DEFENSES[d.type]!, R = D.range[d.lv]!, dmg = D.dmg[d.lv]!;
    d.cd -= dt;
    d.fire = Math.max(0, d.fire - dt);
    const angDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
    switch (d.type) {
      case 'farmer': {
        if (d.cd > 0) break;
        const a = this.nearest(d.x, d.y, R);
        if (a) { d.ang = Math.atan2(a.y - d.y, a.x - d.x); d.face = Math.cos(d.ang) < 0 ? -1 : 1; this.shots.push({ k: 'net', x: d.x + Math.cos(d.ang) * 12, y: d.y, a, dmg }); d.cd = D.rate!; d.fire = 0.3; }
        break;
      }
      case 'catapult': {
        if (d.cd > 0) break;
        const a = this.nearest(d.x, d.y, R, D.min);
        if (a) { d.ang = Math.atan2(a.y - d.y, a.x - d.x); this.shots.push({ k: 'tomato', x0: d.x, y0: d.y, tx: a.x, ty: a.y, t: 0, T: 1.1, dmg, r: D.splash! }); d.cd = D.rate!; d.fire = 0.5; }
        break;
      }
      case 'sprinkler': {
        if (d.act > 0) {
          d.act -= dt;
          const a = d.target;
          if (a && this.alive(a) && dist(d.x, d.y, a.x, a.y) < R + 20) d.ang += clamp(angDiff(Math.atan2(a.y - d.y, a.x - d.x), d.ang), -2.2 * dt, 2.2 * dt);
          const ca = Math.cos(d.ang), sa = Math.sin(d.ang);
          for (const b of this.animals) {
            if (!this.alive(b)) continue;
            const rx = b.x - d.x, ry = b.y - d.y, along = rx * ca + ry * sa, side = Math.abs(-rx * sa + ry * ca);
            if (along > 0 && along < R && side < 12 + KINDS[b.kind]!.r) {
              this.hurt(b, (dmg / D.jet!) * dt, 'sprinkler');
              if (this.alive(b)) { b.x += ca * 35 * dt; b.y += sa * 35 * dt; }
            }
          }
        } else if (d.cd <= 0) {
          const a = this.nearest(d.x, d.y, R);
          if (a) { d.target = a; d.ang = Math.atan2(a.y - d.y, a.x - d.x); d.act = D.jet!; d.cd = D.rate! + D.jet!; }
        }
        break;
      }
      case 'goose': {
        if (d.mode === 'home') {
          this.moveTo(d, d.hx, d.hy, 70, dt);
          const a = this.nearest(d.hx, d.hy, R);
          if (a) { d.target = a; d.mode = 'chase'; this.say(d.x, d.y, 'HONK!'); }
        } else {
          const a = d.target;
          if (!a || !this.alive(a) || dist(a.x, a.y, d.hx, d.hy) > R + 20) { d.mode = 'home'; d.target = null; break; }
          if (dist(d.x, d.y, a.x, a.y) > 14) this.moveTo(d, a.x, a.y, D.speed!, dt);
          else if (d.cd <= 0) { d.face = a.x < d.x ? -1 : 1; this.hurt(a, dmg, 'goose'); d.cd = D.rate!; d.fire = 0.15; }
        }
        break;
      }
      case 'bull': {
        if (d.mode === 'home') {
          const there = this.moveTo(d, d.hx, d.hy, 60, dt);
          if (d.cd <= 0 && (there || dist(d.x, d.y, d.hx, d.hy) < 6)) {
            const a = this.nearest(d.hx, d.hy, R);
            if (a) { d.mode = 'charge'; d.ang = Math.atan2(a.y - d.y, a.x - d.x); d.face = Math.cos(d.ang) < 0 ? -1 : 1; d.run = 0; d.hits = new Set(); this.say(d.x, d.y, 'Snort!'); }
          }
        } else {
          const sp = D.speed! * dt;
          d.x += Math.cos(d.ang) * sp;
          d.y += Math.sin(d.ang) * sp;
          d.run += sp;
          for (const b of this.animals) if (this.alive(b) && !d.hits.has(b.id) && dist(b.x, b.y, d.x, d.y) < 16 + KINDS[b.kind]!.r) {
            d.hits.add(b.id);
            this.hurt(b, dmg, 'bull');
            if (this.alive(b)) { b.x += Math.cos(d.ang) * 40; b.y += Math.sin(d.ang) * 40; }
          }
          const nearFence = d.run > 20 && this.fences.some(([a, b, c, e]) => segDist(d.x, d.y, a, b, c, e) < 12);
          if (d.run > R + 30 || nearFence || d.x < F0 + 12 || d.y < F0 + 12 || d.x > F1 - 12 || d.y > F1 - 12) { d.mode = 'home'; d.cd = D.rate!; }
        }
        break;
      }
      case 'bees': {
        if (!d.used) {
          if (this.nearest(d.x, d.y, D.trig!)) { d.used = true; d.hidden = false; d.act = D.last!; this.say(d.x, d.y, 'Bees!'); }
        } else if (d.act > 0) {
          d.act -= dt;
          for (const b of this.animals) if (this.alive(b) && dist(b.x, b.y, d.x, d.y) < R) this.hurt(b, dmg * dt, 'bees');
        }
        break;
      }
      case 'bale': {
        if (!d.used) {
          const a = this.nearest(d.x, d.y, D.trig!);
          if (a) { d.used = true; d.hidden = false; d.ang = Math.atan2(a.y - d.y, a.x - d.x); d.run = 0; d.rolling = true; d.hits = new Set(); this.say(d.x, d.y, 'Look out!'); }
        } else if (d.rolling) {
          const sp = 200 * dt;
          d.x += Math.cos(d.ang) * sp;
          d.y += Math.sin(d.ang) * sp;
          d.run += sp;
          for (const b of this.animals) if (this.alive(b) && !d.hits.has(b.id) && dist(b.x, b.y, d.x, d.y) < 16 + KINDS[b.kind]!.r) { d.hits.add(b.id); this.hurt(b, dmg, 'bale'); }
          if (d.run > R || d.x < F0 + 12 || d.y < F0 + 12 || d.x > F1 - 12 || d.y > F1 - 12) d.rolling = false;
        }
        break;
      }
    }
  }

  private stepShots(dt: number): void {
    for (const s of this.shots) {
      if (s.k === 'net') {
        const a = s.a;
        if (!this.alive(a)) { s.done = true; continue; }
        const ang = Math.atan2(a.y - s.y, a.x - s.x), sp = 300 * dt;
        s.x += Math.cos(ang) * sp;
        s.y += Math.sin(ang) * sp;
        if (dist(s.x, s.y, a.x, a.y) < 10) { this.hurt(a, s.dmg, 'farmer'); s.done = true; }
      } else {
        s.t += dt;
        if (s.t >= s.T) {
          s.done = true;
          this.fx.push({ kind: 'splat', x: s.tx, y: s.ty, text: '' });
          for (const b of this.animals) if (this.alive(b) && dist(b.x, b.y, s.tx, s.ty) < s.r + KINDS[b.kind]!.r) this.hurt(b, s.dmg, 'catapult');
        }
      }
    }
    this.shots = this.shots.filter((s) => !s.done);
  }
}
