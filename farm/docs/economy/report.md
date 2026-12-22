# Economy simulation (Haystack Raids, before raids)

Made by `npm run sim:economy` (tests/sim/economy.ts). Robot players follow fixed rules, so the numbers repeat exactly every run.
Each visit the robot collects the silo coin bubble, feeds any animal kind that is short with a field of its crop, keeps about a quarter of its fields on hay, buys the best animal its barn and fields can take, then upgrades the barn and silo, buys land, and puts spare coins into more fields of its best-paying crop. Coins only come from the coin bubble, level-ups and the helping hand: raids will add more in step 3.

| Robot | Level day 7 | Level day 30 | Coins day 30 | Fields (hay) | Animals (space) | Silo / barn size | Bubble coins total | Helping hands |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Twice a day | 8 | 13 | 53,843 | 17 (5) | 34 (55) | 3 / 4 | 103,193 | 0 |
| Every 2 hours (8am to 10pm) | 9 | 23 | 234,918 | 27 (7) | 41 (80) | 5 / 5 | 422,618 | 2 |
| Once a day | 6 | 10 | 27,921 | 14 (4) | 29 (35) | 3 / 3 | 48,171 | 0 |

