/**
 * Haystack Raids economy robots: deterministic players over 30 days, before raids exist (step 2).
 * Run with `npm run sim:economy`. Writes docs/economy/sim-<scenario>.csv and docs/economy/report.md.
 * Coins come only from the silo's coin bubble (crops that spill over a full silo), level-ups and the
 * daily helping hand; raids will add more in step 3.
 */
import { raidCatalog as cat } from '../../src/catalog/catalog';
import { applyCommand, type Command } from '../../src/application/commands';
import { createStarterFarm } from '../../src/application/farms';
import { buildOccupancy, PLOT_SIZE } from '../../src/application/world';
import { armySpace, barnTier, production, settleFarm, siloTier, upkeep } from '../../src/domain/economy';
import { nextExpansion } from '../../src/domain/progress';
import { GOALS } from '../../src/domain/goals';
import type { FarmState } from '../../src/domain/state';

const H = 3600_000;
const DAY = 24 * H;
const T0 = Date.UTC(2026, 0, 5, 0);

export interface Scenario {
  id: string;
  name: string;
  /** Hours of the day (UTC) the player visits. */
  visits: number[];
  /** Share of field slots kept for hay (bigger haystacks). */
  hayShare: number;
}

export const SCENARIOS: Scenario[] = [
  { id: 'twice', name: 'Twice a day', visits: [7, 19], hayShare: 0.25 },
  { id: 'often', name: 'Every 2 hours (8am to 10pm)', visits: [8, 10, 12, 14, 16, 18, 20, 22], hayShare: 0.25 },
  { id: 'daily', name: 'Once a day', visits: [18], hayShare: 0.25 },
];

export interface DayRow {
  day: number;
  level: number;
  xp: number;
  coins: number;
  fields: number;
  hayFields: number;
  animals: number;
  armySpace: number;
  siloTier: number;
  barnTier: number;
  bubbleCoins: number;
  helpClaims: number;
}

function freeFieldSpot(s: FarmState): { x: number; y: number } | null {
  const grid = buildOccupancy(s, cat);
  for (let y = 0; y + PLOT_SIZE <= s.height; y += PLOT_SIZE) {
    for (let x = 0; x + PLOT_SIZE <= s.width; x += PLOT_SIZE) {
      if (grid.isFree({ x, y, w: PLOT_SIZE, h: PLOT_SIZE })) return { x, y };
    }
  }
  return null;
}

export function simulate(sc: Scenario, days: number): DayRow[] {
  let s = createStarterFarm('sim', T0, cat);
  let bubble = 0, help = 0;
  const run = (cmd: Command, now: number): boolean => {
    const r = applyCommand(s, cmd, cat, now);
    if (r.ok) s = r.state;
    return r.ok;
  };
  const rows: DayRow[] = [];
  for (let d = 0; d < days; d++) {
    for (const h of sc.visits) {
      const now = T0 + d * DAY + h * H;
      s = settleFarm(s, cat, now);
      const bank = Math.floor(s.silo.bank);
      if (bank >= 1 && run({ type: 'COLLECT_BANK' }, now)) bubble += bank;
      if (run({ type: 'DAILY_HELP' }, now)) help++;
      for (const g of GOALS) run({ type: 'CLAIM_GOAL', goalId: g.id }, now);
      // Spend until nothing sensible is left (cap the loop so a bug can't spin forever).
      for (let k = 0; k < 40; k++) {
        const made = production(s, cat), eaten = upkeep(s, cat);
        const fields = s.entities.filter((e) => e.type === 'field');
        const hay = fields.filter((e) => e.type === 'field' && cat.fields[e.cropId]?.hay).length;
        // 1. Feed whoever is short: a field of their crop.
        const short = Object.keys(eaten).find((c) => (made[c] ?? 0) < eaten[c]! * 1.1);
        const spot = freeFieldSpot(s);
        if (short && spot && run({ type: 'BUY_FIELD', cropId: short, ...spot }, now)) continue;
        // 2. Hay for the stacks.
        if (spot && hay < Math.ceil((fields.length + 1) * sc.hayShare) && run({ type: 'BUY_FIELD', cropId: 'hay', ...spot }, now)) continue;
        // 3. The best animal the barn has room for and the fields can feed.
        const best = Object.values(cat.animals).filter((a) => a.level <= s.level).sort((a, b) => b.level - a.level);
        let bought = false;
        for (const a of best) {
          const room = barnTier(s, cat).size - armySpace(s, cat);
          if (a.space > room) continue;
          if ((made[a.eats] ?? 0) < (eaten[a.eats] ?? 0) + a.upkeepPerHour) {
            if (spot && run({ type: 'BUY_FIELD', cropId: a.eats, ...spot }, now)) { bought = true; break; }
            continue;
          }
          if (run({ type: 'BUY_ANIMAL', animalId: a.id, count: 1 }, now)) { bought = true; break; }
        }
        if (bought) continue;
        // 4. Upgrades, then land.
        if (run({ type: 'UPGRADE', building: 'barn' }, now)) continue;
        if (run({ type: 'UPGRADE', building: 'silo' }, now)) continue;
        if (!spot && nextExpansion(s, cat) && run({ type: 'EXPAND' }, now)) continue;
        // 5. Spare coins: another field of the best-paying crop (more spill-over coins, more XP).
        const crop = Object.values(cat.fields).filter((f) => f.level <= s.level && !f.hay).sort((a, b) => b.perHour * b.unitCoins - a.perHour * a.unitCoins)[0];
        if (crop && spot && s.coins >= crop.setupCoins * 3 && run({ type: 'BUY_FIELD', cropId: crop.id, ...spot }, now)) continue;
        break;
      }
      // Place any haystack that arrived in storage.
      for (const st of [...s.storage]) {
        const p = freeFieldSpot(s);
        if (p) run({ type: 'PLACE_STORED', storedId: st.id, x: p.x, y: p.y, rot: 0 }, now);
      }
    }
    rows.push({
      day: d + 1, level: s.level, xp: s.xp, coins: s.coins,
      fields: s.entities.filter((e) => e.type === 'field').length,
      hayFields: s.entities.filter((e) => e.type === 'field' && cat.fields[e.cropId]?.hay).length,
      animals: Object.values(s.army).reduce((a, b) => a + b, 0), armySpace: armySpace(s, cat),
      siloTier: s.tiers.silo + 1, barnTier: s.tiers.barn + 1, bubbleCoins: bubble, helpClaims: help,
    });
    void siloTier;
  }
  return rows;
}
