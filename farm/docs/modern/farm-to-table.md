# Modern twist 1: farm-to-table restaurant

Owner design, settled 2026-12-07. Keep it simple and calm.

- At level 10 a free **Farm Stand** appears in Storage under "Rewards to place".
- Once it is on the farm, **every harvest goes into it** until it is full. After that, crops sell at harvest exactly like before. The player just harvests; nothing else changes.
- It uses up **one crop every 20 minutes** and turns it into coins at **1.5× the crop's market price** (the same step up for every crop). Coins build up little by little.
- A **gold coin bubble** shows over it once there are 20 coins or more. Tap it to collect. It stops earning when its crops run out, and nothing is earned while the game is closed beyond what its crops allow.
- Upgrades with coins only: Farm Stand (10 crops, 1.5×) → Farm Café (25 crops, 1.6×, 20,000 coins) → Farm-to-Table Restaurant (50 crops, 1.75×, 75,000 coins).
- No real money anywhere. No visitors yet. It can be moved, not sold or stored.

Numbers live in `src/catalog/catalog.ts` (`balance.farmBiz`); rules in `src/domain/kitchen.ts` and the `HARVEST`, `BIZ_COLLECT` and `BIZ_UPGRADE` commands. Save format 5 adds `farmBiz`.
The economy sim has a restaurant player (`docs/economy/report.md`): a steady bonus, not a shortcut, since XP still only comes from farming.
