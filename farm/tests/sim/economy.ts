/**
 * Economy simulation (spec 10.4): deterministic robot players, 30 and 90 days.
 * Run with `npm run sim:economy`. Writes docs/economy/sim-<scenario>.csv and docs/economy/report.md.
 */
import { classicCatalog as cat } from '../../src/catalog/catalog';
import { applyCommand, needsHelp, type Command } from '../../src/application/commands';
import { createStarterFarm } from '../../src/application/farms';
import { plotPhase } from '../../src/domain/crops';
import { producerIsReady } from '../../src/domain/producers';
import { hash01 } from '../../src/domain/random';
import { cropsWanted, isDone, SLOTS } from '../../src/domain/contracts';
import { fuelNow, masteryStars, nextExpansion } from '../../src/domain/progress';
import type { CropDef, VehicleAction } from '../../src/catalog/types';
import type { FarmState, PlotEntity } from '../../src/domain/state';

const H = 3600_000;
const DAY = 24 * H;
const T0 = Date.UTC(2026, 0, 5, 0); // a Monday, midnight UTC

export interface Scenario {
  id: string;
  name: string;
  /** Hours of the day (UTC) the player visits. */
  visits: number[];
  /** Chance (0..1) that a visit is skipped. */
  miss: number;
  /** Only grow the fastest crops. */
  berries?: boolean;
  /** Share of spare coins put into animals and trees. */
  livestock?: number;
  /** Share of spare coins put into decorations. */
  decorate?: number;
  /** Uses the farm-to-table restaurant (modern twist 1): places it, collects its coins, upgrades. */
  restaurant?: boolean;
  /** Places the County Board (level 15), plants what open orders ask for, and claims the bonuses. */
  contracts?: boolean;
  /** Clicks a visit is worth (a real player has only so much time). A vehicle pass is one click for up to 4 plots. */
  clicks: number;
}

export const SCENARIOS: Scenario[] = [
  { id: 'once-a-day', name: '1 visit a day (evening)', visits: [19], miss: 0, clicks: 250 },
  { id: 'twice-a-day', name: '2 visits a day (morning, evening)', visits: [7, 19], miss: 0, clicks: 150 },
  { id: 'berry-grower', name: 'Active berry grower (6 visits a day)', visits: [7, 9, 11, 13, 17, 21], miss: 0, berries: true, clicks: 120 },
  { id: 'livestock', name: 'Livestock collector (2 a day, buys animals and trees)', visits: [7, 19], miss: 0, livestock: 0.5, clicks: 150 },
  { id: 'missed-20', name: '2 a day, misses 20% of visits', visits: [7, 19], miss: 0.2, clicks: 150 },
  { id: 'no-neighbours', name: 'No neighbours (2 a day; the baseline has no neighbour income at all)', visits: [8, 20], miss: 0, clicks: 150 },
  { id: 'restaurant', name: 'Restaurant (2 a day, collects the restaurant, upgrades)', visits: [7, 19], miss: 0, restaurant: true, clicks: 150 },
  { id: 'contracts', name: 'County Contracts (2 a day, 300 clicks, plants for orders, claims bonuses)', visits: [8, 20], miss: 0, contracts: true, clicks: 300 },
  { id: 'decorator', name: 'Decorate-heavy (2 a day, spends on decorations)', visits: [7, 19], miss: 0, decorate: 0.5, clicks: 150 },
];

export interface DayRow {
  day: number; coins: number; cash: number; xp: number; level: number; plots: number; planted: number;
  unlocked: number; witherLosses: number; expansions: number; expandEligible: boolean; assets: number;
  helpClaims: number; ribbons: number; farmCoins: number; spent: number; contractCoins: number; contractsDone: number; contractsMissed: number; masteryStars: number; landPlots: number; vehicles: number; fuel: number; vehiclePasses: number;
}

/** The next visit time strictly after t. */
function nextVisit(sc: Scenario, t: number): number {
  const day = Math.floor(t / DAY) * DAY;
  for (let d = 0; d < 3; d++) for (const h of sc.visits) { const v = day + d * DAY + h * H; if (v > t) return v; }
  return t + DAY;
}

/** The crop that earns most per hour for this player's schedule (ready, then picked at a visit before it withers). */
function pickCrop(s: FarmState, sc: Scenario, now: number): CropDef | null {
  let best: CropDef | null = null, bestRate = -Infinity;
  for (const d of Object.values(cat.crops)) {
    if (d.level > s.level || d.seedCost > s.coins) continue;
    if (sc.berries && d.growSeconds > 8 * 3600) continue;
    const ready = now + d.growSeconds * 1000;
    const pick = nextVisit(sc, ready - 1);
    if (pick - now > d.growSeconds * 1000 * cat.balance.witherBase) continue; // would wither first
    const rate = (d.harvestCoins - d.seedCost + 3 * d.seedXp) / ((pick - now) / H);
    if (rate > bestRate) { bestRate = rate; best = d; }
  }
  if (best) return best;
  // Nothing fits the schedule: plant the longest crop we can afford (a person would plant something).
  const ok = Object.values(cat.crops).filter((d) => d.level <= s.level && d.seedCost <= s.coins);
  return ok.sort((a, b) => b.growSeconds - a.growSeconds)[0] ?? null;
}

export function simulate(sc: Scenario, days: number): DayRow[] {
  let s: FarmState = createStarterFarm('sim', T0, cat);
  const rows: DayRow[] = [];
  let witherLosses = 0, expansions = 0, helpClaims = 0;
  const cleared = new Set<string>();
  const run = (cmd: Command, now: number): boolean => {
    const r = applyCommand(s, cmd, cat, now);
    if (r.ok) s = r.state;
    return r.ok;
  };
  let clicks = 0, vehiclePasses = 0, contractCoins = 0, contractsDone = 0, contractsMissed = 0;
  const seen = new Set<string>();
  const act = (cmd: Command, now: number): boolean => {
    if (clicks <= 0) return false;
    clicks--;
    return run(cmd, now);
  };
  const owns = (id: string) => s.entities.some((e) => e.type === 'object' && e.defId === id);
  const fuel = (now: number) => fuelNow(s.vehicle, cat.balance.fuel, now);
  /** Work the farm in 2x2-plot blocks: a vehicle pass when there are 2+ plots to do, otherwise plot by plot. */
  const work = (now: number, action: VehicleAction, vehicle: string, wants: (p: PlotEntity) => boolean, one: (p: PlotEntity) => Command | null, cropId?: string) => {
    for (let by = 0; by < s.height; by += 8) {
      for (let bx = 0; bx < s.width; bx += 8) {
        if (clicks <= 0) return;
        const todo = s.entities.filter((e): e is PlotEntity => e.type === 'plot' && e.x >= bx && e.x < bx + 8 && e.y >= by && e.y < by + 8 && wants(e));
        if (!todo.length) continue;
        if (todo.length >= 2 && owns(vehicle) && fuel(now) >= todo.length && act({ type: 'VEHICLE', action, x: bx, y: by, cropId }, now)) { vehiclePasses++; continue; }
        for (const p of todo) { const c = one(p); if (c) act(c, now); }
      }
    }
  };
  const visit = (now: number) => {
    clicks = sc.clicks;
    if (needsHelp(s, cat, now) && run({ type: 'DAILY_HELP' }, now)) helpClaims++;
    // harvest, collect, clear withered
    work(now, 'harvest', 'harvester', (p) => plotPhase(p, now) === 'ripe', (p) => ({ type: 'HARVEST', plotId: p.id }));
    for (const e of [...s.entities]) {
      if (e.type !== 'producer') continue;
      const def = cat.producers[e.defId];
      if (def && producerIsReady(e, def, now)) act({ type: 'COLLECT', entityId: e.id }, now);
    }
    if (sc.restaurant) tendRestaurant(now);
    if (sc.contracts) tendBoard(now);
    witherLosses += s.entities.filter((e) => e.type === 'plot' && plotPhase(e, now) === 'withered' && !cleared.has(`${e.id}:${e.crop?.plantedAt}`) && cleared.add(`${e.id}:${e.crop?.plantedAt}`)).length;
    work(now, 'plow', 'tractor', (p) => { const ph = plotPhase(p, now); return ph === 'withered' || ph === 'fallow'; }, (p) => ({ type: 'REPLOW', plotId: p.id }));
    // land first: expansions are the main long-term goal
    const next = nextExpansion(s, cat);
    if (next && s.level >= next.level && s.coins >= next.coins + 2000 && act({ type: 'EXPAND', pay: 'coins' }, now)) expansions++;
    // vehicles once they unlock (one each, when the coins are spare)
    for (const v of ['tractor', 'seeder', 'harvester']) {
      const d = cat.objects[v]!;
      if (!owns(v) && s.level >= d.level! && s.coins >= d.coins! + 5000) buyItems(now, d.coins!, [v]);
    }
    // spare coins: animals/trees and decorations, if this player likes them
    const spare = () => Math.max(0, s.coins - 2000);
    if (sc.livestock) buyItems(now, spare() * sc.livestock, ['cow', 'chicken', 'sheep', 'apple', 'cherry', 'orange', 'plum', 'peach', 'lemon', 'lime', 'date']);
    if (sc.decorate) buyItems(now, spare() * sc.decorate, ['hay_bale', 'flower_bed', 'barrel', 'bench', 'scarecrow', 'well', 'fence_straight']);
    // plow more plots while there is money for the seeds too (new plots fill each 2x2 block in turn)
    const crop0 = pickCrop(s, sc, now);
    const unit = cat.balance.plowCost + (crop0?.seedCost ?? 10);
    outer: for (let by = 0; by < s.height; by += 8) {
      for (let bx = 0; bx < s.width; bx += 8) {
        if (s.coins < 4 * unit + 50 || clicks <= 0) break outer;
        const cells = [[0, 0], [4, 0], [0, 4], [4, 4]].map(([dx, dy]) => [bx + dx!, by + dy!] as const).filter(([x, y]) => x + 4 <= s.width && y + 4 <= s.height);
        const free = cells.filter(([x, y]) => !s.entities.some((e) => e.type === 'plot' && e.x === x && e.y === y));
        if (!free.length) continue;
        if (free.length >= 2 && owns('tractor') && fuel(now) >= free.length && act({ type: 'VEHICLE', action: 'plow', x: bx, y: by }, now)) { vehiclePasses++; continue; }
        for (const [x, y] of free) act({ type: 'PLOW', x, y }, now);
      }
    }
    if (sc.contracts) plantForOrders(now);
    // plant everything that is plowed
    const d = pickCrop(s, sc, now);
    if (d) work(now, 'seed', 'seeder', (p) => plotPhase(p, now) === 'plowed' && s.coins >= d.seedCost, (p) => (s.coins >= d.seedCost ? { type: 'PLANT', plotId: p.id, cropId: d.id } : null), d.id);
  };
  for (let day = 0; day < days; day++) {
    for (const h of sc.visits) {
      const now = T0 + day * DAY + h * H;
      if (sc.miss && hash01('miss', sc.id, now) < sc.miss) continue;
      visit(now);
    }
    const end = T0 + (day + 1) * DAY - 1;
    const plots = s.entities.filter((e): e is PlotEntity => e.type === 'plot');
    const next = nextExpansion(s, cat);
    rows.push({
      day: day + 1, coins: s.coins, cash: s.cash, xp: s.xp, level: s.level, plots: plots.length,
      planted: plots.filter((p) => p.crop && plotPhase(p, end) !== 'withered').length,
      unlocked: [...Object.values(cat.crops), ...Object.values(cat.producers), ...Object.values(cat.objects)].filter((d) => d.level !== null && d.level <= s.level).length,
      witherLosses, expansions, expandEligible: !!next && s.level >= next.level && s.coins >= next.coins,
      assets: s.entities.filter((e) => e.type !== 'plot').length, helpClaims, farmCoins: s.stats.coins_earned ?? 0, spent: s.stats.coins_spent ?? 0, contractCoins, contractsDone, contractsMissed,
      ribbons: Object.entries(s.achievements).filter(([k]) => cat.balance.ribbons.some((r) => r.id === k)).reduce((n, [, v]) => n + (v as number), 0),
      masteryStars: Object.keys(cat.crops).reduce((n, id) => n + masteryStars(s, id), 0),
      landPlots: (s.width / 4) * (s.height / 4),
      vehicles: s.entities.filter((e) => e.type === 'object' && cat.objects[e.defId]?.kind === 'vehicle').length,
      fuel: fuel(end), vehiclePasses,
    });
  }
  return rows;

  function placeFree(now: number, storedId: string, w: number, h: number): boolean {
    for (let y = s.height - h; y >= 0; y -= h) for (let x = s.width - w; x >= 0; x -= w) if (run({ type: 'PLACE_STORED', storedId, x, y, rot: 0 }, now)) return true;
    return false;
  }

  function tendRestaurant(now: number) {
    if (!sc.restaurant || !s.farmBiz) return;
    for (const g of [...s.giftBox]) {
      const d = cat.objects[g.defId];
      if (d && d.restaurantTier !== undefined) placeFree(now, g.id, d.footprint.w, d.footprint.h);
    }
    const r = s.entities.find((e) => e.type === 'object' && cat.objects[e.defId]?.restaurantTier !== undefined);
    if (r) act({ type: 'BIZ_COLLECT', entityId: r.id }, now);
    const biz = s.farmBiz!;
    const cfg = cat.balance.farmBiz;
    const next = cfg.tiers[biz.tier + 1];
    if (next && s.coins >= next.upgradeCoins + 10000) act({ type: 'BIZ_UPGRADE' }, now);
  }

  function tendBoard(now: number) {
    for (const g of [...s.giftBox]) {
      const d = cat.objects[g.defId];
      if (d?.contractBoard) placeFree(now, g.id, d.footprint.w, d.footprint.h);
    }
    const board = s.contracts;
    if (!board) return;
    for (const slot of SLOTS) {
      const o = board.slots[slot];
      if (!o) continue;
      seen.add(o.id);
      if (o.items.some((it) => it.kind === 'good' && it.have < it.need)) run({ type: 'CONTRACT_DELIVER', slot }, now);
      const fresh = s.contracts!.slots[slot]!;
      if (isDone(fresh)) {
        const before = s.coins;
        if (act({ type: 'CONTRACT_CLAIM', slot }, now)) { contractCoins += s.coins - before; contractsDone++; }
      }
    }
    contractsMissed = seen.size - contractsDone - SLOTS.filter((k) => s.contracts!.slots[k]).length;
  }

  /** Plant the crops open orders still need, when they will be ripe at a visit before the order ends. */
  function plantForOrders(now: number) {
    const wanted = cropsWanted(s, now);
    for (const [cropId, endsAt] of wanted) {
      const d = cat.crops[cropId];
      if (!d || d.level > s.level) continue;
      const pick = nextVisit(sc, now + d.growSeconds * 1000 - 1);
      if (pick > endsAt || pick - now > d.growSeconds * 1000 * cat.balance.witherBase) continue;
      // how many more are needed, counting what is already growing since the order posted
      let short = 0;
      for (const k of SLOTS) {
        const o = s.contracts?.slots[k];
        const it = o?.items.find((i) => i.kind === 'crop' && i.id === cropId);
        if (o && it) short = Math.max(short, it.need - it.have - s.entities.filter((e) => e.type === 'plot' && e.crop?.cropId === cropId && e.crop.plantedAt >= o.postedAt && plotPhase(e, now) !== 'withered').length);
      }
      if (short <= 0) continue;
      work(now, 'seed', 'seeder', (p) => short > 0 && plotPhase(p, now) === 'plowed' && s.coins >= d.seedCost && (short--, true),
        (p) => (s.coins >= d.seedCost ? { type: 'PLANT', plotId: p.id, cropId: d.id } : null), d.id);
    }
  }

  function buyItems(now: number, budget: number, ids: string[]) {
    let left = budget;
    for (let k = 0; k < 20 && clicks > 0; k++) {
      const choices = ids
        .map((id) => cat.producers[id] ?? cat.objects[id])
        .filter((d) => d && d.level !== null && d.coins !== null && d.level <= s.level && d.coins <= left);
      if (!choices.length) return;
      const d = choices[k % choices.length]!;
      // place from the far corner inwards, so plots keep the near side (looking for a spot costs no clicks)
      let placed = false;
      for (let y = s.height - d.footprint.h; y >= 0 && !placed; y -= d.footprint.h) {
        for (let x = s.width - d.footprint.w; x >= 0 && !placed; x -= d.footprint.w) {
          if (run({ type: 'BUY', defId: d.id, x, y, rot: 0 }, now)) placed = true;
        }
      }
      if (!placed) return;
      clicks--;
      left -= d.coins!;
    }
  }
}
