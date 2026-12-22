# Fidelity log

Where this build follows the classic reference (master spec), where it differs, and why.
"Spec" = `docs/reference/classic_farming_game_master_spec_free_claude.md`; CLAUDE.md overrides it.

| Date | Area | Decision | Source / reason |
|---|---|---|---|
| 2026-12-06 | Projection | 2:1 isometric, 24x12 px fine cells, 96x48 crop plots, 4x4 fine-cell plots snapped to multiples of 4 | Spec 4.2 |
| 2026-12-06 | Starting farm | 48x48 fine cells, 200 coins, 5 cash, six strawberry plots at the spec 6 anchors (2 ripe, 2 half grown, 2 plowed), farmer at (7,7) | Spec 2, 6 (H + R) |
| 2026-12-06 | Crop timing | readyAt = planted + grow; witherAt = planted + grow x (2 + jitter), jitter 0-0.5, deterministic per plot and stored at planting; day crops use 23-hour days | Spec 7.2 (R reconstruction) |
| 2026-12-06 | Economy values | Seeds, trees, animals, objects and level curve copied as data from spec 7.3, 8.1, 9.1, 10.2 into `src/catalog/catalog.ts` with H/R/V status | Spec |
| 2026-12-06 | Harvest XP | Harvest gives no XP; plow +1, seeds give seed XP | Spec 7.1 |
| 2026-12-06 | Neighbours | Bottom strip kept as a visual concept: Home card plus empty slots. No pretend players and no network | CLAUDE.md (social deferred) |
| 2026-12-06 | Premium currency | Shown as "cash" with an original green-bill icon; no real purchases | CLAUDE.md |
| 2026-12-06 | Reference scene size | 80x80 fine cells (20x20 plots), read as the "20x20 land" in spec 4.7 | Interpretation, owner can change |
| 2026-12-06 | Depth sorting | Upright objects sorted by footprint-centre depth (x + y + (w+h)/2) with id tie-break; plots/soil on a ground layer underneath | Spec 4.3 says front-footprint depth; centre depth handled large-barn-next-to-small-item cases better in the reference scene. Revisit with dependency ordering if a case breaks |
| 2026-12-06 | Art pipeline | Art is procedural SVG drawn by code and rendered at 2x in headless Chromium instead of Blender | CLAUDE.md allows original SVG/2D with free tooling; Blender is not installed in the build environment. Blender stays an option on the owner's Windows PC |

| 2026-12-07 | Art | Owner approved the B1 art direction | Owner, in the project thread |
| 2026-12-07 | Click queue | Clicks queue for the farmer (cap 30, duplicates ignored); each command commits and saves when the farmer arrives (walk ≤ 0.5 s), so a click is not instant | Spec 4.6 / 5.2 |
| 2026-12-07 | Tutorial | Six steps from spec 6; step 5 says neighbours come later instead of showing pretend neighbours | Spec 6 + CLAUDE.md |
| 2026-12-07 | Helping hand | 100 coins once per UTC day, only when the player cannot afford plow + cheapest seed and has nothing growing, ripe or collectable | Spec 10.4 (R) |
| 2026-12-07 | Expansions | Coins plus a level gate (or 20 cash) replace the classic neighbour counts; sizes 14 → 24 plots, prices from the spec's R table | CLAUDE.md: no mandatory real-neighbour counts |
| 2026-12-07 | Farm cash | +1 cash per level gained, so cash expansions and fuel cans are reachable without payments | CLAUDE.md (simulated premium currency, no real purchases); R |
| 2026-12-07 | Fuel | 150 tank, filled once with the first vehicle, +1 per 5 minutes, 1 per processed plot; cans cost cash and are stored until used | Spec 11 (R/V) |
| 2026-12-07 | Vehicles | One action per click on a 2×2 block, plots processed row by row; ineligible plots skipped; stops at the first plot that cannot be paid for; no driving required, short animation | Spec 11 |
| 2026-12-07 | Ribbons | 7 solo ribbons kept; neighbour/gift ribbons left out until social features exist | CLAUDE.md (social deferred) |
| 2026-12-07 | Mastery | From level 10; star thresholds by grow time; tier rewards once; 3 stars gives a sign in the gift box | Spec 12 (R) |
| 2026-12-07 | Audio | Short original effects synthesised with Web Audio; no music yet | Spec 4.6 |
| 2026-12-07 | Housing | Chicken coop (chickens), dairy barn (cows) and orchard (any fruit tree), 20 each; animals keep their ids and timers inside; one click collects every ready occupant and restarts only those; a building with things inside cannot be sold or stored | Spec 8.2 (R/V) |
| 2026-12-07 | Construction | Housing is bought as a building site and finished with boards, nails and bricks (coop 5 each, barn/orchard 8 each). Materials drop on 5% of harvests and collections or cost 250 coins each, replacing neighbour material requests | Spec 9.4 + CLAUDE.md (local rewards instead of neighbour requests) |
| 2026-12-07 | Stable | In the catalog but not sold: horses only come as gifts, which need neighbours (changed later the same day: see modern twist 1) | CLAUDE.md (social deferred) |
| 2026-12-07 | Bushels and crafting | 10% bushel chance per harvest (cap 50 per crop, no expiry); bakery (bread, pumpkin pie) and winery (berry juice, fruit drink), one job at a time; goods sell for coins. No market stall (needs visitors) and no wellness workshop (no aloe/lavender crops yet) | Spec 14.1 (R) |
| 2026-12-07 | Collections | Garden Tools (crops), Barnyard (animals), Orchard (trees): 6 items each, 1% chance per action, weighted common to rare; a full set trades for coins/XP (Barnyard also gives a 50-fuel can); repeatable; no gifting of duplicates yet | Spec 12.3 (R) |
| 2026-12-07 | Random finds | Every drop is a hash of farm, item and time, so retrying an action can never reroll it | Spec 12.3 |

## Modern twist 1: farm-to-table (owner-directed, 2026-12-07)

| Date | Topic | Decision | Source |
|---|---|---|---|
| 2026-12-07 | Neighbours and gifts | Removed for good: no neighbour strip, no "gift only" items. The gift box is now "Rewards to place" (mastery signs, the farm stand) | Owner, project chat |
| 2026-12-07 | Former gift-only animals and trees | Pig (L10), banana tree (L14), duck (L15), goat (L18), horse (L21) are sold for coins at 20× their classic sell price, from their classic gift level. The stable is sold from level 21 | Owner removed gifts; prices R |
| 2026-12-07 | Restaurant | Unlocks at level 10 as a free Farm Stand to place. Every harvest goes into it until it is full; after that crops sell at harvest as before, so harvesting feels the same. No barn, no setting, no dishes | Owner, project chat |
| 2026-12-07 | Restaurant pay | Uses one crop every 20 minutes and pays the crop's market price × 1.5 (stand), 1.6 (café, 20,000 coins), 1.75 (restaurant, 75,000 coins); holds 10 / 25 / 50 crops. Coins build up continuously in a coin bubble (shown from 20 coins) and wait to be tapped; it stops earning when its crops run out | Owner set 1.5×; tier numbers R, tune in catalog |
| 2026-12-07 | Restaurant rules | Upgrades with coins only, never real money. It cannot be sold or stored, only moved. No visitors yet | Owner |

## Modern twist 2: County Contracts (owner-directed, 2026-12-10)

| Date | Topic | Decision | Source |
|---|---|---|---|
| 2026-12-10 | County Board | Free board at level 15, placed from Storage, moved but not sold or stored. Three timed orders: Rush 8 h (crops 4 h or less), Daily 24 h (8-12 h crops), Big 7 days (12 h-3.5 day crops, plus produce and goods when owned) | Owner (level 15, name, no skip); slot lengths R |
| 2026-12-10 | Counting | Only crops planted after an order posts count; orders count harvests and collections, which still pay as before; goods are delivered from Items | Studio design, owner reviewed |
| 2026-12-10 | Missed orders | No penalty and no deposit; a filled order waits to be claimed | Owner |
| 2026-12-10 | Bonus | Share of market value (Rush 25%, Daily 20%, Big 35%) plus, for crops, the gap to the player's best 12 h+ crop over the grow time. Big also gives 500 coins and 3 boards, nails and bricks | R, tuned with sim:economy |

## Coins only (owner-directed, 2026-12-11)

| Date | Topic | Decision | Source |
|---|---|---|---|
| 2026-12-11 | Farm cash removed | No second currency: everything costs coins. Land is bought with coins at its level gate only (the 20-cash path is gone). Fuel cans cost 500 / 900 / 2,500 coins (25 / 50 / 150 fuel) | Owner ("everything is coins, even the fuel") |
| 2026-12-11 | Level-up reward | Each new level pays 50 coins times the level (level 15 = 750), shown in the level-up window, instead of +1 farm cash | R, replaces spec 10.1 cash |
| 2026-12-11 | Old saves | Save format 7: each farm cash left becomes 500 coins; a waiting order's cash reward becomes 500 coins | R |
| 2026-12-10 | Competing with others at your level | Not built: needs an online service, which CLAUDE.md rules out without owner approval | Owner wants it; deferred |


- Deferred (needs more content): co-op farming, bushel market stall, rare-animal adoption and breeding, gifting collectibles, building upgrades that add housing room, the wellness workshop, seasonal/limited events, the mansion.
- Art: the farmer has one pose (walking is a hop, work is a squash).
- Recovery item for withered crops (spec 3.1) is not in yet.
| 2026-12-08 | Low-poly prototype: carrots | Carrots added as a crop so the prototype has the three crops the art brief asks for. Values (3 coin seed, 12 h, 60 coins, 12 XP) are provisional | R/V, owner to confirm |
| 2026-12-08 | Low-poly prototype: decor | Apple Crate (120 coins) and Farm Sign (400 coins) added as decorations for the art brief | R/V |
| 2026-12-08 | Low-poly prototype: art only | No gameplay, timer or economy changes. `#classic` shows the old art. Owner approved the prototype and the full conversion on 2026-12-08; only the effect badges stay classic | Owner brief, owner decision |

## Raids on computer farms (owner-directed, 2026-12-22)

Raids are the owner's own design (2026-12-11 to 2026-12-14). Opponents are clearly labelled computer farms made on
the device: no fake players or network. Ribbons are personal progress, not a shared ranking. Design team calls
(cows and horses on raids, knocked-out animals come home, loot numbers, 15 minute rest) are listed in
modern/haystack-raids-step3.md.

## Haystack Raids farm rework (owner-directed, 2026-12-11 to 2026-12-14)

The owner turned the game into a Clash of Clans style raid game with the farm as the base. This replaces the
classic loop on purpose: fields produce every minute instead of plow/plant/harvest/wither; crops feed an animal
army through a Feed Silo; haystacks hide needles for raids. Removed: restaurant, County Contracts, trees, animal
produce, vehicles and fuel, mastery, crafting, collections, materials, housing, achievement ribbons. Old saves
start fresh (owner: "Just restart"). Field limit per level and XP for collecting the coin bubble are design
team calls to keep the economy from snowballing until raids exist. See modern/haystack-raids-farm.md.
