import { mkdirSync, writeFileSync } from 'node:fs';
import { afterAll, expect, it } from 'vitest';
import { SCENARIOS, simulate, type DayRow } from './economy';

const OUT = 'docs/economy';
const DAYS = 30;
const summary: { name: string; rows: DayRow[] }[] = [];

for (const sc of SCENARIOS) {
  it(`${sc.name}: ${DAYS} days`, () => {
    mkdirSync(OUT, { recursive: true });
    const rows = simulate(sc, DAYS);
    const cols = Object.keys(rows[0]!) as (keyof DayRow)[];
    writeFileSync(`${OUT}/sim-${sc.id}.csv`, [cols.join(','), ...rows.map((r) => cols.map((c) => String(r[c])).join(','))].join('\n') + '\n');
    summary.push({ name: sc.name, rows });
    expect(rows.every((r) => r.coins >= 0)).toBe(true);
    expect(rows[DAYS - 1]!.level).toBeGreaterThan(rows[0]!.level);
  }, 600_000);
}

afterAll(() => {
  const fmt = (n: number) => n.toLocaleString('en-US');
  const at = (rows: DayRow[], d: number) => rows[d - 1]!;
  const lines = [
    '# Economy simulation (Haystack Raids, before raids)', '',
    'Made by `npm run sim:economy` (tests/sim/economy.ts). Robot players follow fixed rules, so the numbers repeat exactly every run.',
    'Each visit the robot collects the silo coin bubble, feeds any animal kind that is short with a field of its crop, keeps about a quarter of its fields on hay, buys the best animal its barn and fields can take, then upgrades the barn and silo, buys land, and puts spare coins into more fields of its best-paying crop. Coins only come from the coin bubble, level-ups and the helping hand: raids will add more in step 3.', '',
    '| Robot | Level day 7 | Level day 30 | Coins day 30 | Fields (hay) | Animals (space) | Silo / barn size | Bubble coins total | Helping hands |',
    '|---|---:|---:|---:|---:|---:|---:|---:|---:|',
    ...summary.map(({ name, rows }) => {
      const r = at(rows, DAYS);
      return `| ${name} | ${at(rows, 7).level} | ${r.level} | ${fmt(r.coins)} | ${r.fields} (${r.hayFields}) | ${r.animals} (${r.armySpace}) | ${r.siloTier} / ${r.barnTier} | ${fmt(r.bubbleCoins)} | ${r.helpClaims} |`;
    }),
    '',
  ];
  writeFileSync(`${OUT}/report.md`, lines.join('\n') + '\n');
  console.log(lines.join('\n'));
});
