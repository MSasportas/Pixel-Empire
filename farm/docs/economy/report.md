# Economy simulation (Haystack Raids, before raids)

Made by `npm run sim:economy` (tests/sim/economy.ts). Robot players follow fixed rules, so the numbers repeat exactly every run.
Each visit the robot collects the silo coin bubble, feeds any animal kind that is short with a field of its crop, keeps about a quarter of its fields on hay, buys the best animal its barn and fields can take, then upgrades the barn and silo, buys land, and puts spare coins into more fields of its best-paying crop. Coins only come from the coin bubble, level-ups and the helping hand: raids will add more in step 3.

| Robot | Level day 7 | Level day 30 | Coins day 30 | Fields (hay) | Animals (space) | Silo / barn size | Bubble coins total | Helping hands |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Twice a day | 6 | 13 | 5,862 | 17 (5) | 45 (55) | 3 / 4 | 58,362 | 1 |
| Every 2 hours (8am to 10pm) | 6 | 14 | 15,969 | 18 (5) | 50 (55) | 3 / 4 | 65,269 | 9 |
| Once a day | 5 | 9 | 6,223 | 13 (3) | 35 (35) | 2 / 3 | 23,223 | 0 |

