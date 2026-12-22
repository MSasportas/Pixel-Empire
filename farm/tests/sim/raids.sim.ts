import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { lootFor } from '../../src/domain/raid/rival';
import { makeRival } from '../../src/domain/raid/rival';
import { RaidSim } from '../../src/domain/raid/sim';
import { F0, F1, KIND_ORDER } from '../../src/domain/raid/rules';
const ARMIES: Record<string, number>[] = [
  { chicken: 6 }, { chicken: 12 }, { chicken: 14, pig: 2 }, { chicken: 15, pig: 4, goat: 1 },
  { chicken: 20, pig: 5, goat: 3 }, { chicken: 20, pig: 6, goat: 4, cow: 1 }, { chicken: 24, pig: 6, goat: 5, cow: 3 }, { chicken: 25, pig: 8, goat: 6, cow: 4, horse: 2 },
];
function spotNear(x: number, y: number) {
  // nearest point outside the fence
  const opts = [[x, F0 - 30], [x, F1 + 30], [F0 - 30, y], [F1 + 30, y]] as [number, number][];
  return opts.sort((a, b) => Math.hypot(a[0] - x, a[1] - y) - Math.hypot(b[0] - x, b[1] - y))[0]!;
}
// Robot raids on computer farms: a naive player drops everything next to one or two stacks.
// Writes docs/economy/raids.md. Run with `npm run sim:economy`.
it('raid robot', () => {
  const rows: string[] = [];
  for (let tier = 0; tier < 8; tier++) for (const strat of ['one', 'split']) {
    let found = 0, lost = 0, tired = 0, sent = 0, time = 0; const N = 12;
    for (let seed = 1; seed <= N; seed++) {
      const farm = makeRival(seed * 13 + tier, tier);
      const sim = new RaidSim(farm, ARMIES[tier]!);
      const big = [...farm.stacks].sort((a, b) => b.hay0 - a.hay0);
      const spots = strat === 'one' ? [spotNear(big[0]!.x, big[0]!.y)] : [spotNear(big[0]!.x, big[0]!.y), spotNear(big[1]!.x, big[1]!.y)];
      let i = 0;
      const queue: string[] = []; for (const k of KIND_ORDER) for (let n = 0; n < (ARMIES[tier]![k] ?? 0); n++) queue.push(k);
      // tanks first
      queue.reverse();
      let tt = 0;
      while (sim.phase !== 'over' && tt < 200) {
        if (queue.length && tt >= i * 0.25) { const s = spots[i % spots.length]!; sim.drop(queue.shift()!, s[0] + (i % 3) * 6, s[1]); i++; }
        sim.advance(1 / 30); tt += 1 / 30;
      }
      const o = sim.outcome(); found += o.found; tired += o.tired; time += 90 - sim.t;
      lost += Object.values(o.lost).reduce((a, b) => a + b, 0); sent += Object.values(o.sent).reduce((a, b) => a + b, 0);
    }
    rows.push(`| ${tier} | ${strat === 'one' ? 'one spot' : 'two spots'} | ${(sent / N).toFixed(0)} | ${(found / N).toFixed(2)} | ${(lost / N).toFixed(1)} | ${(tired / N).toFixed(1)} | ${(time / N).toFixed(0)} s | ${Math.round((lootFor(tier).coins * found) / N / 3).toLocaleString('en-US')} |`);
  }
  const md = ['# Raid robot (computer farms)', '',
    'Made by `npm run sim:economy` (tests/sim/raidprobe.sim.ts). For each farm tier, 12 computer farms; the robot drops its whole army (tanks first, one every quarter second) next to the biggest stack, or split between the two biggest. A real player who watches and aims will do better.', '',
    'Armies by tier: 0: 6 chickens. 1: 12 chickens. 2: 14 chickens, 2 pigs. 3: 15 chickens, 4 pigs, 1 goat. 4: 20/5/3. 5: 20/6/4 + 1 cow. 6: 24/6/5 + 3 cows. 7: 25/8/6 + 4 cows + 2 horses.', '',
    '| Tier | Drops | Animals | Needles | Netted (lost) | Bonked or asleep (came home) | Raid time | Coins won |', '|---:|---|---:|---:|---:|---:|---:|---:|', ...rows, ''];
  writeFileSync('docs/economy/raids.md', md.join('\n'));
  console.log(rows.join('\n'));
}, 120000);
