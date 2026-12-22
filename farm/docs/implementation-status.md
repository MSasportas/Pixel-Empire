# Implementation status

_Last updated 2026-12-14._

## Where we are

- **B0 Repository: done.** Vite + TypeScript + Phaser 3 + React, injected clock, IndexedDB saves behind a `SaveRepository` interface, export/import, version-checked save envelope, one-writer-per-farm across tabs.
- **B1 Visual proof: done. Art style approved by the owner on 2026-12-07.**
- **B2 Farming: done** (branch `claude/farm-b2-farming`). All 16 seeds drawn in the approved style; starter farm from spec 6; plow, plant, grow, harvest, wither; 6-step tutorial that is skippable and resumes after reload; farmer walks to each job with a short work animation; click queue (max 30, repeat clicks on one target ignored, Esc clears); synthesised sound effects with a volume setting; level-up window with unlocks; wither warning badge and tooltip; tap-for-timer on touch; once-a-day 100-coin helping hand when a player is broke with nothing growing (spec 10.4).

- **B3 Estate: built** (branch `claude/farm-b3-estate`). Market tabs for Trees, Animals, Buildings and Decorations with prices, returns, level locks and gift-only items; charged only when placed; the item stays in hand for the next one (fences, rows of trees). Placement preview with green/red footprint and a see-through picture; phones tap once to preview and tap the preview to place. Turn (R or the Turn button): fences and corners have drawn turns, other items mirror (footprint swaps). Move tool (keeps identity, timers and crops; plots snap to the field grid). Sell tool asks first and shows the 5% refund; plots are removed for nothing. Storage: a Storage Shed gives 20 slots; stored items keep their timers and earn no XP when placed again; the last shed cannot be sold while it holds things. Paths take up cells so plots cannot go through them. New art: plum, peach, lemon, lime, banana and date trees; chicken, duck, pig, goat, horse; white fence corners, wooden fence, gate, dirt and stone paths, flower bed, round hay bale, barrel, bench, scarecrow, well, tent, pond, silo, windmill, storage shed. Save format 2 (adds storage; format 1 saves upgrade). The farm opens framed on the part in use, so phones start closer.
- Gift-only animals and the banana tree are shown in the market but cannot be bought: gifts arrive with neighbours/gifts later. Animal housing (coop, dairy barn, stable, orchard) is a later classic system (spec "L") and is left for B5.
- **B6 Baseline release: done** (branch `claude/farm-b6-release`; `baseline-v1` tag to add on GitHub, see baseline-release.md). Full regression, missing-art test, old-save fixture, export/import round trip, dense 24×24 farm speed and tap test, accessibility checks, production bundle check under the Pages path, phone layout fix. Details and results: [baseline-release.md](baseline-release.md). Not published to Pages (needs Matt's go-ahead).
- **B5 Local classic depth: built** (branch `claude/farm-b5-depth`). Chicken coop (level 4), dairy barn and orchard (level 10) are bought as building sites and finished with boards, nails and bricks (found while farming, or bought for coins). Finished, they hold 20 chickens, cows or fruit trees each; "Move in" takes them off the farm, and one tap collects everything ready inside. Take one out again with "Take out". Bakery (level 15) and winery (level 17) turn bushels into bread, pumpkin pie, berry juice and fruit drinks over real time; goods sell for coins. Harvests sometimes give bushels (10%), building materials (5%) or collectibles (1%). Three collections of six items each trade in for rewards. New Items window (bag button, or I) with collections, bushels, goods and materials. Save format 4. Deferred items are listed in the fidelity log.
- **B4 Classic progression: built** (branch `claude/farm-b4-progression`). Land: six bigger sizes (14×14 up to 24×24 plots) bought in the new **Farm Aides** tab with coins at a level gate or with 20 farm cash; it asks first, nothing moves, and the new land draws at once. Farm cash: +1 per level. Vehicles: tractor (plow), seeder (plant), harvester (harvest) at level 12 for 5,000 coins, combine (harvest, plow and replant) at level 31; the Vehicle tool works a 2×2 block of plots with one click, row by row, skips plots that do not apply, stops when coins or fuel run out, and plays a short drive animation. Fuel: 150 tank, filled once with the first vehicle, +1 every 5 minutes, 1 per plot; fuel cans bought with cash (25/50/150) wait until used. Crop mastery from level 10: three stars per crop with coin and XP rewards and a mastery sign (gift box, shown in the Storage window) at 3 stars; seed cards show the stars; 10% bonus-XP chance on mastered harvests. Ribbons: 7 ribbons × 4 tiers (yellow, white, red, blue) with one-time rewards, shown in the new Ribbons window (top right). Save format 3 (adds stats, gift box, awards; older saves upgrade). New art: tractor, seeder, harvester, combine, mastery signs. Economy simulation: `npm run sim:economy` → [docs/economy/report.md](economy/report.md).

## Raids on computer farms (2026-12-22)

Branch `claude/haystack-raids-step3` (stacked on the goals and field-limit PR). Build plan step 3: raid computer
farms with your fed animals in the real game, with the raid test's six defenses drawn in the farm's art, ribbons,
loot, netted animals and a rest between raids. Details: [modern/haystack-raids-step3.md](modern/haystack-raids-step3.md).

## Haystack Raids farm rework (2026-12-14)

Branch `claude/project-thread-hrinpb` (PR #45). The farm is rebuilt as the base for Haystack Raids: fields that
make crops every minute, the Feed Silo, haystacks with needles, the animal army in the Red Barn, and Edit farm.
The restaurant, County Contracts and the old plant-and-harvest systems are gone. Save format 8; older farms start
fresh. Details: [modern/haystack-raids-farm.md](modern/haystack-raids-farm.md). Screenshots: `docs/qa/raids/`.

## Low-poly 3D art (2026-12-08)

Branch `claude/project-thread-83vpva`. New cozy low-poly art for the prototype set (see
`ART_DIRECTION.md` and `docs/art-pipeline.md`), shown on a demo farm at `?farm=showcase`.
Low-poly is the default art; `#classic` shows the old art. Gameplay unchanged.
`npm run check` and `npm run e2e` (now with `run-e2e-lowpoly.mjs`) pass. Screenshots in
`docs/qa/lowpoly/`. The owner approved the prototype the same day and asked to convert
everything: every catalogue item now has low-poly art; only the small effect badges stay classic.

## County Contracts (2026-12-10)

Branch `claude/project-thread-hrinpb`. Timed orders on a County Board from level 15: see
the County Contracts doc (removed with the Haystack Raids rework; see git history). Save format 6. New art: County Board (classic and
low-poly; low-poly added on an add-on atlas page with `scripts/blender/add_sprites.py`, no full re-render).
Checks: `npm run check` (lint, types, 106 unit tests, build), `npm run sim:economy`, `npm run e2e` with the new
`run-e2e-contracts.mjs` (desktop and phone). Screenshots: `docs/qa/contracts/`.

## Coins only (2026-12-11)

Farm cash is gone at Matt's request: land and fuel cost coins, level-ups pay 50 coins times the level, the cash
counter is off the HUD. Save format 7 turns leftover cash into coins (500 each). See the fidelity log.

## Checks run (2026-12-07, B6)
See [baseline-release.md](baseline-release.md): `npm run check` (77 unit tests), `npm run e2e` (5 suites, desktop and phone), `npm run release:check`, `npm run sim:economy`: all pass.

## Checks run (2026-12-07, B5)
| Check | Command | Result |
|---|---|---|
| Unit tests | `npm test` | 72 passed (B5: foundation and materials, XP once; housing species, capacity, ids and timers kept, collect only ready ones, take out, no selling a full building; orchard takes any tree; crafting uses bushels, ready on time, pays once, goods sell; drop rates and no reroll; collection trade-in and repeat; format 3 → 4) |
| B5 browser checks, desktop and phone (touch) | `node tests/e2e/run-e2e-b5.mjs` | 30 passed (building site, build window, buy the rest, coop window, move chickens in, one tap collects all, bakery makes and collects bread, trade in a collection, sell bread, reload, no page errors) |
| Earlier browser checks | `npm run e2e` | base 16, B3 27, B4 26: all pass |

B5 screenshots: `docs/qa/b5/`.

## Checks run (2026-12-07, B4)
| Check | Command | Result |
|---|---|---|
| Unit tests | `npm test` | 62 passed (B4: expansion order, level gate and cash, nothing moves; cash per level; vehicle 2×2 order, skip, stop on coins/fuel, atomic plots; fuel recharge and cans; mastery tiers, sign and bonus XP; ribbon tiers paid once; format 2 → 3 upgrade) |
| B4 browser checks, desktop and phone (touch) | `node tests/e2e/run-e2e-b4.mjs` | 26 passed (buy tractor and seeder, tank fills to 150, one tap plows 4 plots for 4 fuel, plant asks for a seed then plants 4, buy land asks first and grows the farm to 14×14, ribbons window, everything saved after reload, no page errors) |
| Economy simulation | `npm run sim:economy` | 7 robot players × 90 days; nobody goes below zero coins or gets stuck; report in `docs/economy/report.md` |

B4 screenshots: `docs/qa/b4/`.

## Checks run (2026-12-07, B3)

| Check | Command | Result |
|---|---|---|
| Unit tests | `npm test` | 49 passed (B3: buy/levels/gift-only, turning footprints, paths block plots, move keeps timer and crop, plot snapping, sell 5% / plot removal, storage capacity and last-shed rule, 10-day ready tree pays once, format 1 → 2 upgrade) |
| Browser checks | `npm run e2e` | 16 passed |
| B3 browser checks, desktop and phone (touch) | `node tests/e2e/run-e2e-b3.mjs` | 27 passed (buy and place, two-tap placing on phones, repeat placing, 10 fences, turned gate, shed, move with same timer, sell for 5%, store and place back, reload, no page errors) |

B3 screenshots: `docs/qa/b3/`.

## Checks run (2026-12-06)

| Check | Command | Result |
|---|---|---|
| Lint | `npm run lint` | pass |
| Types | `npm run typecheck` | pass |
| Unit tests | `npm test` | 36 passed |
| Production build | `npm run build` | pass |
| Browser checks under `/Pixel-Empire/farm/` | `npm run e2e` | 16 passed (tutorial start/advance/resume/skip, harvest, double-click, reload, planting, 4h clock jump, plow, drag-to-pan, second tab view-only, export, no missing files, no page errors) |

## Screenshots (in-game, real browser)

`docs/qa/b1/` (JPEG copies; full-size PNGs are made by `npm run shots`): 01 full farm, 02 medium zoom, 03 crop close-up, 04 market, 05 neighbour strip, 06 phone portrait, 07 phone landscape. Art contact sheet: `docs/qa/contact-sheet.png`.

B2 screenshots: `docs/qa/b2/` (tips, harvest, seed market, wither warning, level up).

## Next

The classic baseline is complete. Next: Matt's modern-twist ideas, each on its own branch from `baseline-v1`. Publishing to Pages waits for Matt's go-ahead.

## Resume commands

```bash
cd farm
npm ci
npm run dev                       # play at http://localhost:5173  (add ?farm=reference for the art-review farm)
npm run check                     # lint + types + unit tests + build
npm run e2e                       # real-browser checks (needs Playwright's Chromium)
npm run release:check             # production bundle under /Pixel-Empire/farm/
npm run sim:economy               # robot players, writes docs/economy/
npm run art                       # redraw all sprites, rebuild the atlas and contact sheet
npm run build && npm run shots    # retake the review screenshots
```

## Notes

- Saves live in the browser (IndexedDB) on each device and website address separately: `localhost` saves are not the same as a published site's. Use Settings → Save farm to a file / Load farm from a file to move a farm.
- Clearing site data deletes saves. The game asks the browser to keep storage (`navigator.storage.persist`), but browsers can still refuse.
- Local saves can be edited by the player; there is no anti-cheat and none is claimed.
