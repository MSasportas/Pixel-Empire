# Economy simulation (B4)

Made by `npm run sim:economy` (tests/sim/economy.ts). Robot players follow fixed rules, so the numbers repeat exactly every run.
Each robot harvests and collects everything ready, clears withered plots, buys the next land size as soon as it can afford it plus a 2,000 coin cushion, plows new plots only while it can also pay for seeds, and plants the crop that earns most per hour for its own visit times without withering. Daily CSVs are next to this file.

| Scenario | Level day 30 | Level day 90 | Coins day 90 | Plots day 90 | Land day 90 | First expansion | Level 10 on day | Level 12 on day | Withered | Helper coins used | Vehicle passes |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 visit a day (evening) | 21 | 35 | 852,917 | 481 | 22×22 | 8 | 8 | 12 | 4 | 0 | 2763 |
| 2 visits a day (morning, evening) | 20 | 38 | 1,153,294 | 481 | 22×22 | 5 | 8 | 13 | 2 | 0 | 5398 |
| Active berry grower (6 visits a day) | 24 | 39 | 224,600 | 482 | 22×22 | 4 | 4 | 7 | 66 | 0 | 5774 |
| Livestock collector (2 a day, buys animals and trees) | 20 | 35 | 734,886 | 448 | 22×22 | 5 | 8 | 13 | 2 | 0 | 5127 |
| 2 a day, misses 20% of visits | 15 | 30 | 490,319 | 397 | 20×20 | 10 | 13 | 20 | 1070 | 9 | 3479 |
| No neighbours (2 a day; the baseline has no neighbour income at all) | 20 | 37 | 1,156,809 | 481 | 22×22 | 6 | 9 | 14 | 4 | 0 | 5327 |
| Restaurant (2 a day, collects the restaurant, upgrades) | 20 | 38 | 1,174,938 | 481 | 22×22 | 5 | 8 | 13 | 2 | 0 | 5341 |
| County Contracts (2 a day, 300 clicks, plants for orders, claims bonuses) | 25 | 44 | 2,179,321 | 573 | 24×24 | 4 | 7 | 9 | 14 | 0 | 5557 |
| Decorate-heavy (2 a day, spends on decorations) | 21 | 38 | 834,825 | 435 | 22×22 | 5 | 8 | 13 | 2 | 0 | 5515 |

## What it shows

- Highest level by day 90: **Active berry grower (6 visits a day)** (level 39). Lowest: **2 a day, misses 20% of visits** (level 30).
- Early on, frequent visits with short crops level fastest (the berry grower reaches level 10 first). Later, the number of clicks a visit is worth becomes the limit, so bigger farms and vehicles matter more than visiting often. This matches the classic game and is kept on purpose (spec 10.4 keeps historical imbalances that do not break the game).
- Vehicles (level 12, 5,000 coins each) pay for themselves within days: one click works 4 plots, and the tank (150, +1 every 5 minutes) did not run dry for these players.
- Missing visits is the real danger. The robot that skips 20% of visits lost 1,070 crops to withering, ran its coins down after spreading over 397 plots, and leaned on the helper coins 9 times. It never got fully stuck, but it barely moved after day 60 (a person would plant fewer plots); the helper coins always let it plant again.
- The helper coins (100 a day, only when a farm has no way to earn) are a safety net. Busy players never needed them.
- Nothing produces coins or items in a loop: every coin comes from a timed crop, tree or animal, a level-up, a ribbon or a mastery star (each paid once), or the once-a-day helper.
- Farm-to-table (from level 10): the restaurant player ended with 1,174,938 coins against 1,156,809 for the same twice-a-day player without it, at about the same level. It is a steady bonus, not a shortcut: XP still only comes from farming.
- County Contracts (board from level 15, day 12 for this robot). The robot plants what open orders ask for whenever the crop will be ripe at one of its visits before the deadline, and claims every filled order. It filled 47 orders and missed 152 (Rush orders ask for berries, which a twice-a-day player can't pick in time), for 1,533,600 bonus coins. Against the same robot without the board, with the same land: day 60: 1,236,607 coins against 1,005,629 (+23%), level 36 against 37; day 90: 2,179,321 coins against 1,894,717 (+15%), level 44 against 47. The order crops earn less at the market and less XP than the robot's best crop, so the bonus pays for the time those plots are tied up (60% of what the best long crop would earn there) and the difference is the gain. Target: +15 to 25%.
- Land is the long-term goal: 14×14 needs level 7 and 10,000 coins, and each bigger size needs a much higher level. Farm cash (1 per level) is the other way in.
