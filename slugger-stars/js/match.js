// The rules of one game: pitches, swings, outs, bases and runs.
// No drawing here, so it can be tested on its own.
import { TIMING, PITCHES, INNINGS, PITCH_LIMIT } from './data.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TIERS = ['miss', 'foul', 'good', 'great', 'perfect'];

export class Match {
  constructor({ hero, arena, rivalMean = 1, rnd = Math.random, fixedRival = null }) {
    this.hero = hero;            // from heroStats()
    this.arena = arena;
    this.rnd = rnd;
    this.rivalMean = rivalMean;
    this.fixedRival = fixedRival; // array of runs per inning (used for the first game)
    this.inning = 1; this.half = 'top';
    this.outs = 0; this.balls = 0; this.strikes = 0;
    this.bases = [false, false, false];
    this.score = { you: 0, rival: 0 };
    this.lines = { you: [], rival: [] };
    this.superCharge = 0;
    this.superOn = null;        // { type, left }
    this.bonusBase = 0;
    this.over = false; this.result = null;
    this.stats = { hits: 0, hr: 0, perfect: 0, takes: 0, supers: 0, bestHit: 0, pitches: 0, strikeouts: 0, walks: 0 };
    this.maxInnings = INNINGS + 2;
  }

  // ---------- pitching ----------
  nextPitch(force = {}) {
    const r = this.rnd, a = this.arena;
    let type = force.type;
    if (!type) {
      const pool = Object.entries(a.pitches); let tot = pool.reduce((s, p) => s + p[1], 0), x = r() * tot;
      type = pool[0][0]; for (const [k, w] of pool) { x -= w; if (x <= 0) { type = k; break; } }
    }
    const def = PITCHES[type];
    // more balls when the count is good for the pitcher
    const ballChance = this.balls >= 3 ? 0.12 : this.strikes >= 2 ? 0.38 : 0.26;
    const isStrike = force.strike !== undefined ? force.strike : r() > ballChance;
    let tx, ty;
    if (isStrike) { tx = (r() * 2 - 1) * 0.2; ty = 0.6 + r() * 0.45; }
    else {
      const side = Math.floor(r() * 4);
      if (side === 0) { tx = -(0.42 + r() * 0.2); ty = 0.5 + r() * 0.6; }
      else if (side === 1) { tx = 0.42 + r() * 0.2; ty = 0.5 + r() * 0.6; }
      else if (side === 2) { tx = (r() * 2 - 1) * 0.3; ty = 0.22 + r() * 0.12; }
      else { tx = (r() * 2 - 1) * 0.3; ty = 1.32 + r() * 0.15; }
    }
    let flight = a.flight / def.speed * (0.96 + r() * 0.08);
    if (force.flight) flight = force.flight;
    const slow = this.superOn && this.superOn.type === 'slow';
    if (slow) flight *= 1.9;
    const laser = this.superOn && this.superOn.type === 'laser';
    const mph = Math.round(52 + 40 * (a.flight / flight) * def.speed * 0.95 + r() * 3);
    return { type, def, isStrike, tx, ty, flight, mph, ring: laser || slow ? 1 : (force.ring || a.ringShow), ringHide: laser || slow || force.ring ? 0 : (a.ringHide || 0), laser, curveSign: r() < 0.5 ? -1 : 1, seed: r() * 100 };
  }

  windows() {
    const c = this.hero.contactX * (this.arena.windowX || 1);
    const w = { perfect: TIMING.perfect * c, great: TIMING.great * c, good: TIMING.good * c, foul: TIMING.foul * c };
    const s = this.superOn;
    if (s && s.type === 'sweet') { w.perfect *= 4; w.great = Math.max(w.great, w.perfect * 1.4); w.good = Math.max(w.good, w.great * 1.3); w.foul = Math.max(w.foul, w.good * 1.3); }
    if (s && s.type === 'laser') { for (const k in w) w[k] *= 1.6; }
    if (this.assist) { for (const k in w) w[k] *= this.assist; }
    return w;
  }

  tierFor(err) {
    const w = this.windows(), e = Math.abs(err);
    if (e <= w.perfect) return 'perfect';
    if (e <= w.great) return 'great';
    if (e <= w.good) return 'good';
    if (e <= w.foul) return 'foul';
    return 'miss';
  }

  // err: seconds early (+) or late (-). swung=false means you let it go by.
  resolve(pitch, swung, err = 0) {
    const r = this.rnd, h = this.hero;
    this.stats.pitches++; this.halfPitches = (this.halfPitches || 0) + 1;
    if (!swung) {
      if (pitch.isStrike) return { kind: 'strike', looking: true };
      this.stats.takes++;
      return { kind: 'ball' };
    }
    let tier = this.tierFor(err);
    const rawTier = tier;
    if (!pitch.isStrike) {
      // chasing a bad pitch makes it much harder to hit well
      tier = TIERS[Math.max(0, TIERS.indexOf(tier) - 2)];
    }
    const s = this.superOn;
    if (s && s.type === 'gold' && TIERS.indexOf(tier) >= 1) tier = TIERS[Math.min(4, TIERS.indexOf(tier) + 1)];
    if (tier === 'miss') return { kind: 'miss', tier, rawTier, err };
    if (tier === 'perfect') this.stats.perfect++;
    let kind;
    if (s && s.type === 'moon') kind = 'hr';
    else if (tier === 'foul') kind = 'foul';
    else if (tier === 'perfect') kind = 'hr';
    else if (tier === 'great') {
      const x = r(), hrP = 0.12 * h.powerX * h.powerX;
      if (x < hrP) kind = 'hr';
      else if (x < hrP + 0.06 * h.speedX) kind = 'triple';
      else if (x < 0.54) kind = 'double';
      else if (x < 0.70) kind = 'single';
      else kind = 'flyout';
    } else {
      const x = r();
      if (x < 0.36) kind = 'single';
      else if (x < 0.42) kind = 'double';
      else if (x < 0.72) kind = 'flyout';
      else kind = 'groundout';
      if (kind === 'single' && r() < 0.16 * (h.speedX - 0.7)) kind = 'double';
    }
    const isHit = ['single', 'double', 'triple', 'hr'].includes(kind);
    if (isHit && this.bonusBase && kind !== 'hr') { kind = { single: 'double', double: 'triple', triple: 'hr' }[kind]; }
    // where does the ball go?
    const w = this.windows();
    const lean = clamp(err / w.good, -1.2, 1.2);
    let angle = -lean * 34 + (r() * 2 - 1) * 9;         // degrees, minus = left field
    if (kind === 'foul') angle = (lean >= 0 ? -1 : 1) * (52 + r() * 25) + (Math.abs(lean) < 0.2 ? (r() < 0.5 ? 120 : 0) : 0);
    if (kind === 'foul' && Math.abs(angle) > 100) angle = (r() < 0.5 ? -1 : 1) * 150; // popped back
    angle = kind === 'foul' ? angle : clamp(angle, -42, 42);
    const P = h.powerX * (this.arena.gravity < 1 ? 1.15 : 1);
    const D = {
      hr: 112 + r() * 22 * P + (tier === 'perfect' ? 10 + 12 * P : 0) + (s && s.type === 'moon' ? 15 : 0),
      triple: 90 + r() * 8, double: 66 + r() * 22, single: 34 + r() * 20, flyout: 52 + r() * 30, groundout: 18 + r() * 14, foul: 25 + r() * 40,
    }[kind];
    const H = { hr: 26 + r() * 14, triple: 9 + r() * 6, double: 7 + r() * 8, single: 1.5 + r() * 4, flyout: 22 + r() * 12, groundout: 0.4, foul: 8 + r() * 14 }[kind];
    return { kind, tier, rawTier, err, angle, dist: D, height: H, chased: !pitch.isStrike };
  }

  // Change the count / bases / score after a pitch. Returns what happened.
  apply(o) {
    const ev = { runs: 0, out: false, strikeout: false, walk: false, halfOver: false, gameOver: false, walkoff: false, newCount: true };
    const s = this.superOn;
    const usedSuper = s && (o.kind !== 'ball' && o.kind !== 'strike' || s.type === 'slow' || s.type === 'laser');
    switch (o.kind) {
      case 'ball':
        this.balls++;
        if (this.balls >= 4) { ev.walk = true; this.stats.walks++; ev.runs = this.advance(1, true); this.resetCount(); }
        break;
      case 'strike': case 'miss':
        this.strikes++;
        if (this.strikes >= 3) { ev.out = true; ev.strikeout = true; this.stats.strikeouts++; this.outs++; this.resetCount(); }
        break;
      case 'foul':
        if (this.strikes < 2) this.strikes++;
        break;
      case 'flyout': case 'groundout':
        ev.out = true; this.outs++; this.resetCount();
        // a fly ball can bring the runner from third home (if not the third out)
        if (o.kind === 'flyout' && this.bases[2] && this.outs < 3 && this.rnd() < 0.5) { this.bases[2] = false; ev.runs = 1; ev.sacFly = true; }
        break;
      default: {
        const n = { single: 1, double: 2, triple: 3, hr: 4 }[o.kind];
        this.stats.hits++;
        if (o.kind === 'hr') this.stats.hr++;
        this.stats.bestHit = Math.max(this.stats.bestHit, Math.round(o.dist));
        ev.runs = this.advance(n, false, o.kind === 'single' && this.hero.speedX > 1.2);
        this.resetCount();
        this.bonusBase = 0;
        this.superCharge = Math.min(this.superCost(), this.superCharge + (o.kind === 'hr' ? 2 : 1));
      }
    }
    if (o.kind === 'foul' || o.kind === 'flyout' || o.kind === 'groundout') this.superCharge = Math.min(this.superCost(), this.superCharge + (o.tier === 'perfect' ? 1 : 0));
    // supers wear off
    if (s && usedSuper) {
      if (s.type === 'sweet' || s.type === 'moon') { if (o.kind !== 'ball' && o.kind !== 'strike') this.superOn = null; }
      else if (s.type === 'gold') { if (['single', 'double', 'triple', 'hr'].includes(o.kind)) { s.left--; if (s.left <= 0) this.superOn = null; } }
      else { s.left--; if (s.left <= 0) this.superOn = null; }
    }
    this.score.you += ev.runs;
    this.lineAdd('you', ev.runs);
    ev.kind = o.kind;
    if (this.half === 'bottom' && this.inning >= INNINGS && this.score.you > this.score.rival) { ev.walkoff = true; ev.gameOver = true; this.finish(); }
    else if (this.outs >= 3) { ev.halfOver = true; this.endBottom(ev); }
    else if (this.halfPitches >= PITCH_LIMIT) { ev.halfOver = true; ev.limit = true; this.endBottom(ev); }
    return ev;
  }

  lineAdd(who, runs) {
    const L = this.lines[who]; while (L.length < this.inning) L.push(0); L[this.inning - 1] += runs;
  }

  advance(n, forced, speedy = false) {
    let runs = 0; const b = this.bases;
    if (forced) {
      if (b[0]) { if (b[1]) { if (b[2]) runs++; b[2] = true; } b[1] = true; }
      b[0] = true; return runs;
    }
    const nb = [false, false, false];
    for (let i = 2; i >= 0; i--) if (b[i]) {
      let to = i + n + (speedy && i >= 1 ? 1 : 0);
      if (to >= 3) runs++; else nb[to] = true;
    }
    if (n >= 4) runs++; else nb[n - 1] = true;
    this.bases = nb; return runs;
  }

  pitchesLeft() { return PITCH_LIMIT - (this.halfPitches || 0); }
  resetCount() { this.balls = 0; this.strikes = 0; }
  superCost() { return this.hero.superCost; }
  superReady() { return this.superCharge >= this.superCost() && !this.superOn; }
  useSuper() {
    if (!this.superReady()) return null;
    this.superCharge = 0; this.stats.supers++;
    const t = this.hero.super;
    const out = { type: t, runs: 0 };
    if (t === 'zoom') {
      // every runner moves up one base
      const b = this.bases; if (b[2]) out.runs++;
      this.bases = [false, b[0], b[1]];
      this.score.you += out.runs; this.lineAdd('you', out.runs);
      this.bonusBase = 1;
      if (this.inning >= INNINGS && this.score.you > this.score.rival) { out.walkoff = true; this.finish(); }
    } else this.superOn = { type: t, left: 3 };
    return out;
  }

  endBottom(ev) {
    this.halfPitches = 0;
    this.outs = 0; this.bases = [false, false, false]; this.resetCount();
    if (this.inning >= INNINGS && this.score.you !== this.score.rival) { ev.gameOver = true; this.finish(); return; }
    if (this.inning >= this.maxInnings) { ev.gameOver = true; this.finish(); return; }
    this.inning++; this.half = 'top';
  }

  // ---------- the rival bats (simulated) ----------
  rivalTargetRuns() {
    if (this.fixedRival) return this.fixedRival[this.inning - 1] ?? 0;
    const m = this.rivalMean * (this.inning > INNINGS ? 0.7 : 1);
    // Poisson
    let L = Math.exp(-m), k = 0, p = 1;
    do { k++; p *= this.rnd(); } while (p > L && k < 12);
    return Math.min(6, k - 1);
  }
  simRivalHalf() {
    const target = this.rivalTargetRuns();
    let best = null;
    for (let tries = 0; tries < 400; tries++) {
      const seq = []; let outs = 0, runs = 0, b = [false, false, false];
      while (outs < 3 && seq.length < 14) {
        const x = this.rnd();
        let k = x < 0.64 ? 'out' : x < 0.80 ? 'single' : x < 0.88 ? 'double' : x < 0.905 ? 'triple' : x < 0.95 ? 'hr' : 'walk';
        if (k === 'out') { outs++; seq.push({ k, r: 0 }); continue; }
        let r = 0;
        if (k === 'walk') { if (b[0]) { if (b[1]) { if (b[2]) r++; b[2] = true; } b[1] = true; } b[0] = true; }
        else {
          const n = { single: 1, double: 2, triple: 3, hr: 4 }[k]; const nb = [false, false, false];
          for (let i = 2; i >= 0; i--) if (b[i]) { if (i + n >= 3) r++; else nb[i + n] = true; }
          if (n >= 4) r++; else nb[n - 1] = true; b = nb;
        }
        runs += r; seq.push({ k, r });
      }
      if (outs < 3) continue;
      if (runs === target) { best = seq; break; }
      if (!best || Math.abs(runs - target) < Math.abs(best.runs - target)) { best = seq; best.runs = runs; }
    }
    const runs = best.reduce((s, e) => s + e.r, 0);
    this.score.rival += runs;
    this.lineAdd('rival', runs);
    this.half = 'bottom';
    let gameOver = false;
    // already ahead before your last turn? You win!
    if (this.inning >= INNINGS && this.score.you > this.score.rival) { gameOver = true; this.finish(); }
    return { seq: best, runs, gameOver };
  }

  finish() {
    this.over = true;
    const y = this.score.you, r = this.score.rival;
    this.result = { won: y > r, draw: y === r, runs: y, rivalRuns: r, innings: this.inning, ...this.stats };
  }
}
