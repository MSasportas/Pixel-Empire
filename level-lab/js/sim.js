// Level Lab simulation: robot testers playing a level. No graphics in here,
// so it can also run on its own for testing.
import { W, H, SOLID, PHYS, RUN_TIME, TESTERS } from './data.js';

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function laserOn(i, t) {
  const p = PHYS.laserPeriod;
  return ((t + (i % 2) * p / 2) % p) < p / 2;
}
// seconds left until a laser changes
function laserLeft(i, t) {
  const p = PHYS.laserPeriod, h = p / 2;
  const ph = (t + (i % 2) * h) % p;
  return ph < h ? h - ph : p - ph;
}

// Ideal jump distance for each kind of obstacle. Personality adds to this.
const IDEAL = { gap: -0.25, hazard: 0.15, saw: 0.1, wall1: 0.15, enemy: 0.45, boss: 0.9, wall2: 0, laser: 0 };

export class Sim {
  constructor(level, testerIds, seed = Date.now()) {
    this.rand = rng(seed);
    this.t = 0;
    this.acc = 0;
    this.events = [];
    this.done = false;
    this.tiles = {};
    this.enemies = [];
    this.crumbleAt = {};   // key -> time it falls
    this.fallen = {};      // key -> true
    this.stats = { stomps: 0, bossBeaten: false, springs: 0, crumbleFell: false };
    this.start = level.start; this.goal = level.goal;
    for (const k in level.grid) {
      const type = level.grid[k];
      const [x, y] = k.split(',').map(Number);
      if (type === 'walker') this.enemies.push(this.makeEnemy('walker', x, y));
      else if (type === 'boss') this.enemies.push(this.makeEnemy('boss', x, y));
      else this.tiles[k] = type;
    }
    const dir = level.goal[0] >= level.start[0] ? 1 : -1;
    this.robots = testerIds.map((id, i) => {
      const def = TESTERS.find(t => t.id === id);
      return {
        id, def, i, x: level.start[0] + 0.5, y: level.start[1], vx: 0, vy: 0, dir,
        grounded: false, tg: 0, jumped: false, state: 'waiting', spawnAt: i * PHYS.spawnGap + (i ? this.rand() * 0.35 : 0),
        armor: def.armor || 0, invuln: 0, jumpsLeft: def.doubleJump ? 1 : 0,
        plan: {}, wallTry: {}, refuseT: 0, waitT: 0, saidAt: -9, bestP: -1e9, bestT: 0,
        hopT: 1 + this.rand() * 2, cause: '', waited: false, onCrumble: null, squash: 0, moving: false,
      };
    });
  }

  makeEnemy(kind, x, y) {
    const boss = kind === 'boss';
    return { kind, x: x + (boss ? 1 : 0.5), y, vx: 0, vy: 0, dir: -1, w: boss ? PHYS.bossW : PHYS.walkerW, h: boss ? PHYS.bossH : PHYS.walkerH,
      alive: true, grounded: false, hp: boss ? PHYS.bossHp : 1, inv: 0, hopT: 1.2, sx: x, sy: y };
  }

  type(i, j) { return this.tiles[i + ',' + j]; }
  solid(i, j) {
    if (i < 0 || i >= W) return true;
    if (j < 0 || j >= H + 4) return false;
    const k = i + ',' + j, t = this.tiles[k];
    return !!t && SOLID.has(t) && !this.fallen[k];
  }

  emit(e) { this.events.push(e); }
  say(r, kind, force = false) {
    const lines = r.def.say[kind];
    if (!lines) return;
    if (!force && this.t - r.saidAt < 1.6) return;
    r.saidAt = this.t;
    this.emit({ type: 'say', r, text: lines[Math.floor(this.rand() * lines.length)] });
  }

  update(dt) {
    if (this.done) return;
    this.acc += Math.min(dt, 0.1);
    const h = 1 / 120;
    while (this.acc >= h) { this.acc -= h; this.step(h); if (this.done) break; }
  }

  // ---- one physics tick ----
  step(dt) {
    this.t += dt;
    const t = this.t;
    // crumble blocks falling
    for (const k in this.crumbleAt) {
      if (!this.fallen[k] && t >= this.crumbleAt[k]) {
        this.fallen[k] = true;
        const [x, y] = k.split(',').map(Number);
        this.emit({ type: 'crumbleFall', key: k, x, y });
        for (const r of this.robots) if (r.state === 'run' && r.onCrumble === k) { r.crumbled = true; this.stats.crumbleFell = true; }
      }
    }
    for (const e of this.enemies) {
      if (e.alive) this.stepEnemy(e, dt);
      else if (e.back && t >= e.back) { e.back = 0; e.alive = true; e.inv = 0.5; this.emit({ type: 'enemyBack', e }); }
    }
    let active = 0;
    for (const r of this.robots) {
      if (r.state === 'waiting') {
        active++;
        if (t >= r.spawnAt) { r.state = 'run'; r.bestT = t; this.emit({ type: 'spawn', r }); this.say(r, 'start', true); }
        continue;
      }
      if (r.state !== 'run') continue;
      active++;
      this.stepRobot(r, dt);
    }
    if (t > RUN_TIME) {
      for (const r of this.robots) if (r.state === 'run' || r.state === 'waiting') this.endRobot(r, 'gaveup', 'time');
      active = 0;
    }
    if (active === 0) this.done = true;
  }

  // Move a box through the tiles. Returns info about what it touched.
  moveBox(o, w, hgt, dt) {
    const info = { wall: false, land: null, ceil: false };
    const hw = w / 2, eps = 1e-4;
    // X
    o.x += o.vx * dt;
    let j0 = Math.floor(o.y + eps), j1 = Math.floor(o.y + hgt - eps);
    if (o.vx > 0) {
      const i = Math.floor(o.x + hw - eps);
      for (let j = j0; j <= j1; j++) if (this.solid(i, j)) { o.x = i - hw; info.wall = true; break; }
    } else if (o.vx < 0) {
      const i = Math.floor(o.x - hw + eps);
      for (let j = j0; j <= j1; j++) if (this.solid(i, j)) { o.x = i + 1 + hw; info.wall = true; break; }
    }
    // Y
    o.vy -= PHYS.gravity * dt;
    if (o.vy < -22) o.vy = -22;
    o.y += o.vy * dt;
    const i0 = Math.floor(o.x - hw + eps), i1 = Math.floor(o.x + hw - eps);
    o.grounded = false;
    if (o.vy <= 0) {
      const j = Math.floor(o.y);
      for (let i = i0; i <= i1; i++) if (this.solid(i, j)) { o.y = j + 1; o.vy = 0; o.grounded = true; info.land = i + ',' + j; break; }
      // prefer a spring if standing on one
      if (info.land) for (let i = i0; i <= i1; i++) if (this.solid(i, j) && this.type(i, j) === 'spring') info.land = i + ',' + j;
    } else {
      const j = Math.floor(o.y + hgt);
      for (let i = i0; i <= i1; i++) if (this.solid(i, j)) { o.y = j - hgt; o.vy = 0; info.ceil = true; break; }
    }
    return info;
  }

  onLand(o, key, isRobot) {
    const type = this.tiles[key];
    if (type === 'crumble' && !(key in this.crumbleAt)) {
      this.crumbleAt[key] = this.t + PHYS.crumbleDelay;
      const [x, y] = key.split(',').map(Number);
      this.emit({ type: 'crumbleShake', key, x, y });
    }
    if (type === 'spring') {
      o.vy = PHYS.spring; o.grounded = false;
      const [x, y] = key.split(',').map(Number);
      this.emit({ type: 'spring', key, x, y });
      if (isRobot) { this.stats.springs++; o.jumped = true; }
      return true;
    }
    return false;
  }

  stepEnemy(e, dt) {
    e.inv = Math.max(0, e.inv - dt);
    if (e.kind === 'walker') {
      e.vx = e.dir * PHYS.walkerSpeed;
    } else {
      // boss: walk toward nearest robot and hop
      let best = null, bd = 1e9;
      for (const r of this.robots) if (r.state === 'run') { const d = Math.abs(r.x - e.x); if (d < bd) { bd = d; best = r; } }
      if (best && bd < 7) e.dir = best.x < e.x ? -1 : 1;
      e.vx = e.dir * PHYS.bossSpeed;
      e.hopT -= dt;
      if (e.grounded && e.hopT <= 0 && best && bd < 6) { e.vy = PHYS.bossHop; e.hopT = 1.4 + this.rand(); this.emit({ type: 'bossHop', e }); }
    }
    const wasGround = e.grounded;
    const info = this.moveBox(e, e.w, e.h, dt);
    if (info.land) { this.onLand(e, info.land, false); if (!wasGround && e.kind === 'boss') this.emit({ type: 'bossLand', e }); }
    if (info.wall) e.dir *= -1;
    else if (e.grounded && e.kind === 'walker') {
      const front = e.x + e.dir * (e.w / 2 + 0.05);
      if (!this.solid(Math.floor(front), Math.floor(e.y + 0.01) - 1)) e.dir *= -1;
    }
    if (e.y < -2) { e.alive = false; this.emit({ type: 'enemyFall', e }); }
  }

  // Look ahead of a robot for the next thing it has to deal with.
  scan(r) {
    const row = Math.floor(r.y + 0.01);
    const dir = r.dir, front = r.x + dir * PHYS.robotW / 2;
    const c0 = dir > 0 ? Math.floor(front + 0.001) : Math.floor(front - 0.001);
    let found = null;
    for (let k = 0; k < 4 && !found; k++) {
      const c = c0 + dir * k;
      const dist = dir > 0 ? c - front : front - (c + 1);
      if (dist > 2.2) break;
      if (c < 0 || c >= W) { found = { kind: 'wall2', c, dist }; break; }
      if (this.solid(c, row)) {
        if (k === 0 && dist < -0.01) continue;
        const tall = this.solid(c, row + 1);
        found = { kind: tall ? 'wall2' : 'wall1', c, dist }; break;
      }
      const tp = this.type(c, row);
      if (tp === 'spike') { found = { kind: 'hazard', c, dist }; break; }
      if (tp === 'saw') { found = { kind: 'saw', c, dist }; break; }
      if (tp === 'laser') { found = { kind: 'laser', c, dist }; break; }
      if (!this.solid(c, row - 1)) {
        // a drop: is there ground a little lower?
        let safe = false;
        for (let d = 2; d <= 4; d++) if (this.solid(c, row - d)) { safe = !this.hazardCol(c, row - d + 1); break; }
        if (safe) continue;
        let width = 0;
        for (let cc = c; cc >= 0 && cc < W && width < 8; cc += dir) { if (this.solid(cc, row - 1) || this.solid(cc, row)) break; width++; }
        found = { kind: 'gap', c, dist, width }; break;
      }
    }
    // enemies ahead
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (Math.abs(e.y - r.y) > 1.2) continue;
      const near = e.x - dir * e.w / 2;
      const d = (near - front) * dir;
      if (d > -0.2 && d < 2.4 && (!found || d < found.dist)) found = { kind: e.kind === 'boss' ? 'boss' : 'enemy', c: 'e' + this.enemies.indexOf(e), dist: d, e };
    }
    return found;
  }
  hazardCol(c, j) { const t = this.type(c, j); return t === 'spike' || t === 'saw'; }

  jump(r, power) {
    r.vy = power || r.def.jump; r.grounded = false; r.jumped = true; r.squash = 1;
    this.emit({ type: 'jump', r });
    if (this.rand() < 0.3) this.say(r, 'jump');
  }

  stepRobot(r, dt) {
    const def = r.def;
    r.invuln = Math.max(0, r.invuln - dt);
    if (r.grounded) { r.tg = 0; r.jumped = false; if (def.doubleJump) r.jumpsLeft = 1; } else r.tg += dt;
    const canJump = r.grounded || (r.tg < PHYS.coyote && !r.jumped);
    let move = true;
    const s = this.scan(r);
    if (s) {
      const key = s.kind + s.c;
      if (r.plan[key] === undefined) r.plan[key] = IDEAL[s.kind] + def.early + (this.rand() * 2 - 1) * def.wobble;
      let m = r.plan[key];
      if (s.kind === 'wall1') m = Math.max(m, 0.03);
      if (s.kind === 'gap') {
        if (def.maxGap && s.width > def.maxGap) {
          if (s.dist < 0.12 && r.grounded) {
            move = false; r.refuseT += dt;
            if (r.refuseT > 0.2) this.say(r, 'refuse');
            if (r.refuseT > 2.4) return this.endRobot(r, 'gaveup', 'refuse');
          }
        } else if (s.dist <= m && canJump) this.jump(r);
      } else if (s.kind === 'wall1' || s.kind === 'hazard' || s.kind === 'saw' || s.kind === 'enemy' || s.kind === 'boss') {
        if (s.dist <= m && canJump) this.jump(r);
      } else if (s.kind === 'wall2') {
        if (s.dist <= 0.04 && r.grounded) {
          if (!r.wallTry[s.c]) { r.wallTry[s.c] = 1; this.jump(r); }
          else { r.dir *= -1; r.wallTry = {}; r.plan = {}; if (this.rand() < 0.6) this.emit({ type: 'say', r, text: 'Hmm?' }); }
        }
      } else if (s.kind === 'laser') {
        if (def.patient && s.dist < 0.4 && s.dist > -0.05 && r.grounded) {
          const on = laserOn(s.c, this.t);
          const need = 1.7 / def.speed + 0.15;
          const left = laserLeft(s.c, this.t);
          const wait = on || (def.smart ? left < need : left < need * (0.4 + this.rand() * 0.5));
          if (wait) { move = false; r.waitT += dt; r.waited = true; if (r.waitT > 0.15) this.say(r, 'wait'); }
        }
      }
    } else r.refuseT = 0;
    // Zig's silly random hops
    if (def.randomHop && r.grounded) { r.hopT -= dt; if (r.hopT <= 0) { r.hopT = 1.2 + this.rand() * 2.2; this.jump(r); } }
    // Gizmo's double jump when falling into a hole
    if (def.doubleJump && !r.grounded && r.vy < -1 && r.jumpsLeft > 0) {
      let ground = false;
      const ci = Math.floor(r.x), row = Math.floor(r.y);
      for (let d = 0; d <= 3; d++) if (this.solid(ci, row - d) || this.solid(ci + r.dir, row - d)) { ground = true; break; }
      if (!ground) { r.jumpsLeft = 0; this.jump(r, def.jump * 0.95); this.emit({ type: 'jet', r }); }
    }
    r.vx = move ? r.dir * def.speed : 0;
    r.moving = move;
    const wasGround = r.grounded;
    const info = this.moveBox(r, PHYS.robotW, PHYS.robotH, dt);
    if (info.land) {
      const [lx, ly] = info.land.split(',').map(Number);
      r.onCrumble = this.tiles[info.land] === 'crumble' ? info.land : null;
      const bounced = this.onLand(r, info.land, true);
      if (!wasGround && !bounced) { r.squash = -1; this.emit({ type: 'land', r }); }
      if (bounced) r.squash = 1;
    }
    r.squash *= Math.pow(0.002, dt);
    // hazards
    const hw = PHYS.robotW / 2;
    const x0 = r.x - hw, x1 = r.x + hw, y0 = r.y, y1 = r.y + PHYS.robotH;
    for (let i = Math.floor(x0); i <= Math.floor(x1); i++) for (let j = Math.floor(y0); j <= Math.floor(y1); j++) {
      const tp = this.type(i, j);
      if (!tp) continue;
      if (tp === 'spike' && x1 > i + 0.2 && x0 < i + 0.8 && y0 < j + 0.4) return this.hurt(r, 'spike');
      if (tp === 'laser' && laserOn(i, this.t) && x1 > i + 0.4 && x0 < i + 0.6) return this.hurt(r, 'laser');
      if (tp === 'saw') {
        const cx = Math.max(x0, Math.min(i + 0.5, x1)), cy = Math.max(y0, Math.min(j + 0.5, y1));
        if ((cx - i - 0.5) ** 2 + (cy - j - 0.5) ** 2 < 0.34 * 0.34) return this.hurt(r, 'saw');
      }
    }
    // enemies
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (x1 > e.x - e.w / 2 && x0 < e.x + e.w / 2 && y1 > e.y && y0 < e.y + e.h) {
        if (r.vy < 0 && r.y > e.y + e.h * 0.45) {
          if (e.kind === 'walker') { e.alive = false; e.back = this.t + 2.6; this.stats.stomps++; r.vy = 8; r.jumped = true; this.emit({ type: 'stomp', r, e }); this.emit({ type: 'say', r, text: 'Stomp!' }); }
          else if (e.inv <= 0) {
            e.hp--; e.inv = 0.6; r.vy = 10; r.jumped = true;
            if (e.hp <= 0) { e.alive = false; this.stats.bossBeaten = true; this.emit({ type: 'bossDie', r, e }); this.emit({ type: 'say', r, text: 'I beat the Boss!!' }); }
            else this.emit({ type: 'bossHit', r, e });
          } else r.vy = 6;
        } else if (r.invuln <= 0) return this.hurt(r, e.kind);
      }
    }
    // goal
    const [gx, gy] = this.goal;
    if (x1 > gx + 0.2 && x0 < gx + 0.8 && y1 > gy && y0 < gy + 1) return this.endRobot(r, 'won');
    // fell
    if (r.y < -1.5) return this.endRobot(r, 'dead', 'pit');
    // stuck?
    const p = -Math.hypot(r.x - gx - 0.5, r.y - gy);
    if (p > r.bestP + 0.35) { r.bestP = p; r.bestT = this.t; }
    if (this.t - r.bestT > 7) return this.endRobot(r, 'gaveup', 'stuck');
  }

  hurt(r, cause) {
    if (r.armor > 0) {
      r.armor--; r.invuln = 1.2; r.vy = 8; r.grounded = false; r.jumped = true;
      this.emit({ type: 'armor', r }); this.say(r, 'armor', true);
      return;
    }
    this.endRobot(r, 'dead', cause);
  }

  endRobot(r, state, cause = '') {
    if (r.state === 'won' || r.state === 'dead' || r.state === 'gaveup') return;
    r.state = state; r.cause = cause; r.endT = this.t;
    if (state === 'won') { this.emit({ type: 'win', r }); this.say(r, 'win', true); }
    else if (state === 'dead') { this.emit({ type: 'die', r, cause }); this.say(r, 'die', true); }
    else { this.emit({ type: 'giveup', r, cause }); if (cause === 'stuck') this.emit({ type: 'say', r, text: 'I\'m stuck!' }); if (cause === 'time') this.emit({ type: 'say', r, text: 'Out of time!' }); }
  }

  results() {
    return {
      robots: this.robots.map(r => ({ id: r.id, state: r.state, cause: r.cause, waited: r.waited })),
      wins: this.robots.filter(r => r.state === 'won').length,
      total: this.robots.length,
      stats: this.stats,
    };
  }
}

// How hard a level is, before testing (used for fans).
export function challengeOf(level, CH) {
  let c = 0;
  const g = level.grid;
  for (const k in g) c += CH[g[k]] || 0;
  // count holes: columns between start and goal with no solid ground at all
  const a = Math.min(level.start[0], level.goal[0]), b = Math.max(level.start[0], level.goal[0]);
  for (let x = a; x <= b; x++) {
    let any = false;
    for (let y = 0; y < H; y++) if (SOLID.has(g[x + ',' + y])) { any = true; break; }
    if (!any) c += CH.pit;
  }
  return Math.min(c, 40);
}

export function scoreRun(res, level, CH) {
  const r = res.total ? res.wins / res.total : 0;
  let verdict, mult;
  if (res.wins === 0) { verdict = 'impossible'; mult = 0; }
  else if (res.wins === res.total) { verdict = 'easy'; mult = 0.2; }
  else { verdict = r <= 0.34 ? 'tough' : 'fair'; mult = 1 - Math.abs(r - 0.5) * 0.7; }
  const ch = challengeOf(level, CH);
  const base = 4 + ch * 2;
  return { verdict, fans: Math.round(base * mult), challenge: ch, ratio: r };
}
