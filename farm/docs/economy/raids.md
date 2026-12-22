# Raid robot (computer farms)

Made by `npm run sim:economy` (tests/sim/raidprobe.sim.ts). For each farm tier, 12 computer farms; the robot drops its whole army (tanks first, one every quarter second) next to the biggest stack, or split between the two biggest. A real player who watches and aims will do better.

Armies by tier: 0: 6 chickens. 1: 12 chickens. 2: 14 chickens, 2 pigs. 3: 15 chickens, 4 pigs, 1 goat. 4: 20/5/3. 5: 20/6/4 + 1 cow. 6: 24/6/5 + 3 cows. 7: 25/8/6 + 4 cows + 2 horses.

| Tier | Drops | Animals | Needles | Netted (lost) | Bonked or asleep (came home) | Raid time | Coins won |
|---:|---|---:|---:|---:|---:|---:|---:|
| 0 | one spot | 6 | 1.83 | 0.0 | 4.0 | 62 s | 489 |
| 0 | two spots | 6 | 1.33 | 0.0 | 5.8 | 63 s | 356 |
| 1 | one spot | 12 | 2.42 | 2.8 | 4.4 | 61 s | 1,208 |
| 1 | two spots | 12 | 2.08 | 3.0 | 7.7 | 66 s | 1,042 |
| 2 | one spot | 16 | 1.33 | 2.1 | 13.2 | 44 s | 978 |
| 2 | two spots | 16 | 1.08 | 2.3 | 13.1 | 49 s | 794 |
| 3 | one spot | 20 | 1.42 | 1.5 | 17.3 | 45 s | 1,369 |
| 3 | two spots | 20 | 1.42 | 1.7 | 17.1 | 48 s | 1,369 |
| 4 | one spot | 28 | 1.42 | 3.0 | 24.0 | 60 s | 1,700 |
| 4 | two spots | 28 | 1.75 | 3.8 | 22.2 | 62 s | 2,100 |
| 5 | one spot | 31 | 2.17 | 2.0 | 24.8 | 43 s | 3,106 |
| 5 | two spots | 31 | 2.42 | 3.1 | 23.0 | 47 s | 3,464 |
| 6 | one spot | 38 | 2.17 | 3.7 | 30.8 | 50 s | 3,611 |
| 6 | two spots | 38 | 2.58 | 4.4 | 28.3 | 49 s | 4,306 |
| 7 | one spot | 45 | 2.00 | 3.8 | 37.0 | 39 s | 3,800 |
| 7 | two spots | 45 | 2.58 | 3.1 | 32.4 | 36 s | 4,908 |
