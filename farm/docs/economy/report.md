# Economy simulation (B4)

Made by `npm run sim:economy` (tests/sim/economy.ts). Robot players follow fixed rules, so the numbers repeat exactly every run.
Each robot harvests and collects everything ready, clears withered plots, buys the next land size as soon as it can afford it plus a 2,000 coin cushion, plows new plots only while it can also pay for seeds, and plants the crop that earns most per hour for its own visit times without withering. Daily CSVs are next to this file.

| Scenario | Level day 30 | Level day 90 | Coins day 90 | Plots day 90 | Land day 90 | First expansion | Level 10 on day | Level 12 on day | Withered | Helper coins used | Vehicle passes |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 visit a day (evening) | 21 | 35 | 830,980 | 481 | 22×22 | 7 | 7 | 11 | 4 | 0 | 2778 |
| 2 visits a day (morning, evening) | 20 | 38 | 598,597 | 573 | 24×24 | 5 | 8 | 13 | 2 | 0 | 5414 |
| Active berry grower (6 visits a day) | 24 | 39 | 292,826 | 482 | 22×22 | 4 | 5 | 7 | 2 | 0 | 5154 |
| Livestock collector (2 a day, buys animals and trees) | 20 | 36 | 863,424 | 455 | 22×22 | 5 | 8 | 13 | 2 | 0 | 5434 |
| 2 a day, misses 20% of visits | 17 | 34 | 671,034 | 481 | 22×22 | 8 | 11 | 17 | 737 | 1 | 4297 |
| No neighbours (2 a day; the baseline has no neighbour income at all) | 20 | 38 | 1,145,320 | 481 | 22×22 | 5 | 9 | 13 | 4 | 0 | 5323 |
| Restaurant (2 a day, collects the restaurant, upgrades) | 20 | 38 | 910,379 | 570 | 24×24 | 5 | 8 | 13 | 2 | 0 | 5457 |
| County Contracts (2 a day, 300 clicks, plants for orders, claims bonuses) | 26 | 44 | 2,464,760 | 573 | 24×24 | 4 | 6 | 8 | 4 | 0 | 5676 |
| Decorate-heavy (2 a day, spends on decorations) | 21 | 38 | 825,884 | 436 | 22×22 | 5 | 7 | 12 | 2 | 0 | 5603 |

## What it shows

- Highest level by day 90: **Active berry grower (6 visits a day)** (level 39). Lowest: **2 a day, misses 20% of visits** (level 34).
- Early on, frequent visits with short crops level fastest (the berry grower reaches level 10 first). Later, the number of clicks a visit is worth becomes the limit, so bigger farms and vehicles matter more than visiting often. This matches the classic game and is kept on purpose (spec 10.4 keeps historical imbalances that do not break the game).
- Vehicles (level 12, 5,000 coins each) pay for themselves within days: one click works 4 plots, and the tank (150, +1 every 5 minutes) did not run dry for these players.
- Missing visits is the real danger. The robot that skips 20% of visits lost 737 crops to withering, ran its coins down after spreading over 481 plots, and leaned on the helper coins 1 times. It never got fully stuck, but it barely moved after day 60 (a person would plant fewer plots); the helper coins always let it plant again.
- The helper coins (100 a day, only when a farm has no way to earn) are a safety net. Busy players never needed them.
- Nothing produces coins or items in a loop: every coin comes from a timed crop, tree or animal, a level-up, a ribbon or a mastery star (each paid once), or the once-a-day helper.
- Farm-to-table (from level 10): the restaurant player ended with 910,379 coins against 1,145,320 for the same twice-a-day player without it, at about the same level. It is a steady bonus, not a shortcut: XP still only comes from farming.
- County Contracts (board from level 15, day 10 for this robot). The robot plants what open orders ask for whenever the crop will be ripe at one of its visits before the deadline, and claims every filled order. It filled 53 orders and missed 151 (Rush orders ask for berries, which a twice-a-day player can't pick in time), for 1,791,800 bonus coins. Against the same robot without the board, with the same land: day 40: 796,546 coins against 474,759 (+68%), level 30 against 30; day 60: 1,526,174 coins against 1,000,745 (+53%), level 36 against 37; day 90: 2,464,760 coins against 1,993,440 (+24%), level 44 against 47. Order crops often earn less than the robot's best crop, so each order makes up that gap and pays a share of its market value on top (25% Rush, 20% Daily, 35% Big). The lead is biggest in the weeks after the board unlocks and settles near the +15 to 25% target by day 90. The robot levels a little slower, because order crops give less XP.
- Land is the long-term goal: 14×14 needs level 7 and 10,000 coins, and each bigger size needs a much higher level. There is no farm cash: everything costs coins, and each new level pays 50 coins times the level.
