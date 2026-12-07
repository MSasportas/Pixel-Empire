# Economy simulation (B4)

Made by `npm run sim:economy` (tests/sim/economy.ts). Robot players follow fixed rules, so the numbers repeat exactly every run.
Each robot harvests and collects everything ready, clears withered plots, buys the next land size as soon as it can afford it plus a 2,000 coin cushion, plows new plots only while it can also pay for seeds, and plants the crop that earns most per hour for its own visit times without withering. Daily CSVs are next to this file.

| Scenario | Level day 30 | Level day 90 | Coins day 90 | Plots day 90 | Land day 90 | First expansion | Level 10 on day | Level 12 on day | Withered | Helper coins used | Vehicle passes |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 visit a day (evening) | 21 | 35 | 852,917 | 481 | 22×22 | 8 | 8 | 12 | 4 | 0 | 2763 |
| 2 visits a day (morning, evening) | 20 | 38 | 574,541 | 573 | 24×24 | 6 | 9 | 14 | 2 | 0 | 5388 |
| Active berry grower (6 visits a day) | 24 | 39 | 224,600 | 482 | 22×22 | 4 | 4 | 7 | 66 | 0 | 5774 |
| Livestock collector (2 a day, buys animals and trees) | 20 | 34 | 609,311 | 443 | 22×22 | 6 | 9 | 14 | 2 | 0 | 4748 |
| 2 a day, misses 20% of visits | 16 | 22 | 78 | 321 | 18×18 | 10 | 14 | 21 | 773 | 19 | 1464 |
| No neighbours (2 a day; the baseline has no neighbour income at all) | 20 | 37 | 1,156,354 | 481 | 22×22 | 6 | 9 | 14 | 4 | 0 | 5280 |
| Restaurant (2 a day, collects the restaurant, upgrades) | 20 | 37 | 1,397,657 | 479 | 22×22 | 6 | 9 | 14 | 2 | 0 | 5360 |
| Decorate-heavy (2 a day, spends on decorations) | 21 | 38 | 367,670 | 517 | 24×24 | 6 | 9 | 14 | 2 | 0 | 5467 |

## What it shows

- Highest level by day 90: **Active berry grower (6 visits a day)** (level 39). Lowest: **2 a day, misses 20% of visits** (level 22).
- Early on, frequent visits with short crops level fastest (the berry grower reaches level 10 first). Later, the number of clicks a visit is worth becomes the limit, so bigger farms and vehicles matter more than visiting often. This matches the classic game and is kept on purpose (spec 10.4 keeps historical imbalances that do not break the game).
- Vehicles (level 12, 5,000 coins each) pay for themselves within days: one click works 4 plots, and the tank (150, +1 every 5 minutes) did not run dry for these players.
- Missing visits is the real danger. The robot that skips 20% of visits lost 773 crops to withering, ran its coins down after spreading over 321 plots, and leaned on the helper coins 19 times. It never got fully stuck, but it barely moved after day 60 (a person would plant fewer plots); the helper coins always let it plant again.
- The helper coins (100 a day, only when a farm has no way to earn) are a safety net. Busy players never needed them.
- Nothing produces coins or items in a loop: every coin comes from a timed crop, tree or animal, a level-up, a ribbon or a mastery star (each paid once), or the once-a-day helper.
- Farm-to-table (from level 10): the restaurant player ended with 1,397,657 coins against 1,156,354 for the same twice-a-day player without it, at about the same level. It is a steady bonus, not a shortcut: XP still only comes from farming.
- Land is the long-term goal: 14×14 needs level 7 and 10,000 coins, and each bigger size needs a much higher level. Farm cash (1 per level) is the other way in.
