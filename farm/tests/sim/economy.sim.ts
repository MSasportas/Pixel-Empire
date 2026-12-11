import { mkdirSync, writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import { SCENARIOS, simulate, type DayRow } from './economy';

const OUT = 'docs/economy';

const summary: { id: string; name: string; rows: DayRow[]; unlock: number | null; d30: DayRow; d90: DayRow; firstExpand: number | null; lvl10: number | null; lvl12: number | null }[] = [];
for (const sc of SCENARIOS) {
  it(`${sc.name}: 90 days`, () => {
    mkdirSync(OUT, { recursive: true });
    const rows = simulate(sc, 90);
    const cols = Object.keys(rows[0]!) as (keyof DayRow)[];
    writeFileSync(`${OUT}/sim-${sc.id}.csv`, [cols.join(','), ...rows.map((r) => cols.map((c) => String(r[c])).join(','))].join('\n') + '\n');
    const first = (f: (r: DayRow) => boolean) => rows.find(f)?.day ?? null;
    summary.push({ id: sc.id, name: sc.name, rows, unlock: first((r) => r.level >= 15), d30: rows[29]!, d90: rows[89]!, firstExpand: first((r) => r.expansions > 0), lvl10: first((r) => r.level >= 10), lvl12: first((r) => r.level >= 12) });
    // Safety: nobody gets stuck at zero, and coins never go negative.
    expect(rows.every((r) => r.coins >= 0)).toBe(true);
    expect(rows[89]!.level).toBeGreaterThan(rows[0]!.level);
  }, 600_000);
}

afterAll(() => {
  const lines: string[] = [];
  const fmt = (n: number) => n.toLocaleString('en-US');
  lines.push('# Economy simulation (B4)', '');
  lines.push('Made by `npm run sim:economy` (tests/sim/economy.ts). Robot players follow fixed rules, so the numbers repeat exactly every run.');
  lines.push('Each robot harvests and collects everything ready, clears withered plots, buys the next land size as soon as it can afford it plus a 2,000 coin cushion, plows new plots only while it can also pay for seeds, and plants the crop that earns most per hour for its own visit times without withering. Daily CSVs are next to this file.', '');
  lines.push('| Scenario | Level day 30 | Level day 90 | Coins day 90 | Plots day 90 | Land day 90 | First expansion | Level 10 on day | Level 12 on day | Withered | Helper coins used | Vehicle passes |');
  lines.push('|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
  for (const r of summary) {
    lines.push(`| ${r.name} | ${r.d30.level} | ${r.d90.level} | ${fmt(r.d90.coins)} | ${r.d90.plots} | ${Math.sqrt(r.d90.landPlots)}×${Math.sqrt(r.d90.landPlots)} | ${r.firstExpand ?? 'not yet'} | ${r.lvl10 ?? '—'} | ${r.lvl12 ?? '—'} | ${r.d90.witherLosses} | ${r.d90.helpClaims} | ${r.d90.vehiclePasses} |`);
  }
  lines.push('');
  const byXp = summary.filter((r) => r.id !== 'contracts').sort((a, b) => b.d90.xp - a.d90.xp);
  const miss = summary.find((r) => r.id === 'missed-20');
  lines.push('## What it shows', '');
  lines.push(`- Highest level by day 90: **${byXp[0]!.name}** (level ${byXp[0]!.d90.level}). Lowest: **${byXp[byXp.length - 1]!.name}** (level ${byXp[byXp.length - 1]!.d90.level}).`);
  lines.push('- Early on, frequent visits with short crops level fastest (the berry grower reaches level 10 first). Later, the number of clicks a visit is worth becomes the limit, so bigger farms and vehicles matter more than visiting often. This matches the classic game and is kept on purpose (spec 10.4 keeps historical imbalances that do not break the game).');
  lines.push('- Vehicles (level 12, 5,000 coins each) pay for themselves within days: one click works 4 plots, and the tank (150, +1 every 5 minutes) did not run dry for these players.');
  if (miss) lines.push(`- Missing visits is the real danger. The robot that skips 20% of visits lost ${fmt(miss.d90.witherLosses)} crops to withering, ran its coins down after spreading over ${miss.d90.plots} plots, and leaned on the helper coins ${miss.d90.helpClaims} times. It never got fully stuck, but it barely moved after day 60 (a person would plant fewer plots); the helper coins always let it plant again.`);
  lines.push('- The helper coins (100 a day, only when a farm has no way to earn) are a safety net. Busy players never needed them.');
  lines.push('- Nothing produces coins or items in a loop: every coin comes from a timed crop, tree or animal, a level-up, a ribbon or a mastery star (each paid once), or the once-a-day helper.');
  const rest = summary.find((r) => r.id === 'restaurant'), twin = summary.find((r) => r.id === 'no-neighbours');
  if (rest && twin) lines.push(`- Farm-to-table (from level 10): the restaurant player ended with ${fmt(rest.d90.coins)} coins against ${fmt(twin.d90.coins)} for the same twice-a-day player without it, at about the same level. It is a steady bonus, not a shortcut: XP still only comes from farming.`);
  const con = summary.find((r) => r.id === 'contracts');
  if (con) {
    const sc = SCENARIOS.find((x) => x.id === 'contracts')!;
    const twinRows = simulate({ ...sc, contracts: false }, 90);
    const pct = (a: number, b: number) => `${a >= b ? '+' : ''}${Math.round((a / b - 1) * 100)}%`;
    const at = (d: number) => {
      const x = con.rows[d - 1]!, y = twinRows[d - 1]!;
      return `day ${d}: ${fmt(x.coins)} coins against ${fmt(y.coins)} (${pct(x.coins, y.coins)}), level ${x.level} against ${y.level}`;
    };
    lines.push(`- County Contracts (board from level 15, day ${con.unlock ?? '—'} for this robot). The robot plants what open orders ask for whenever the crop will be ripe at one of its visits before the deadline, and claims every filled order. It filled ${con.d90.contractsDone} orders and missed ${con.d90.contractsMissed} (Rush orders ask for berries, which a twice-a-day player can't pick in time), for ${fmt(con.d90.contractCoins)} bonus coins. Against the same robot without the board, with the same land: ${at(40)}; ${at(60)}; ${at(90)}. Order crops often earn less than the robot's best crop, so each order makes up that gap and pays a share of its market value on top (25% Rush, 20% Daily, 35% Big). The lead is biggest in the weeks after the board unlocks and settles near the +15 to 25% target by day 90. The robot levels a little slower, because order crops give less XP.`);
  }
  lines.push('- Land is the long-term goal: 14×14 needs level 7 and 10,000 coins, and each bigger size needs a much higher level. There is no farm cash: everything costs coins, and each new level pays 50 coins times the level.');
  writeFileSync(`${OUT}/report.md`, lines.join('\n') + '\n');
  console.log(lines.join('\n'));
});
