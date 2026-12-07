# Implementation status

_Last updated 2026-12-07._

## Where we are

- **B0 Repository: done.** Vite + TypeScript + Phaser 3 + React, injected clock, IndexedDB saves behind a `SaveRepository` interface, export/import, version-checked save envelope, one-writer-per-farm across tabs.
- **B1 Visual proof: done. Art style approved by the owner on 2026-12-07.**
- **B2 Farming: done** (branch `claude/farm-b2-farming`). All 16 seeds drawn in the approved style; starter farm from spec 6; plow, plant, grow, harvest, wither; 6-step tutorial that is skippable and resumes after reload; farmer walks to each job with a short work animation; click queue (max 30, repeat clicks on one target ignored, Esc clears); synthesised sound effects with a volume setting; level-up window with unlocks; wither warning badge and tooltip; tap-for-timer on touch; once-a-day 100-coin helping hand when a player is broke with nothing growing (spec 10.4).

- **B3 Estate: built** (branch `claude/farm-b3-estate`). Market tabs for Trees, Animals, Buildings and Decorations with prices, returns, level locks and gift-only items; charged only when placed; the item stays in hand for the next one (fences, rows of trees). Placement preview with green/red footprint and a see-through picture; phones tap once to preview and tap the preview to place. Turn (R or the Turn button): fences and corners have drawn turns, other items mirror (footprint swaps). Move tool (keeps identity, timers and crops; plots snap to the field grid). Sell tool asks first and shows the 5% refund; plots are removed for nothing. Storage: a Storage Shed gives 20 slots; stored items keep their timers and earn no XP when placed again; the last shed cannot be sold while it holds things. Paths take up cells so plots cannot go through them. New art: plum, peach, lemon, lime, banana and date trees; chicken, duck, pig, goat, horse; white fence corners, wooden fence, gate, dirt and stone paths, flower bed, round hay bale, barrel, bench, scarecrow, well, tent, pond, silo, windmill, storage shed. Save format 2 (adds storage; format 1 saves upgrade). The farm opens framed on the part in use, so phones start closer.
- Gift-only animals and the banana tree are shown in the market but cannot be bought: gifts arrive with neighbours/gifts later. Animal housing (coop, dairy barn, stable, orchard) is a later classic system (spec "L") and is left for B5.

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

B4 Classic progression: land expansion bought with coins, vehicles and fuel, crop mastery and ribbons, economy simulation.

## Resume commands

```bash
cd farm
npm ci
npm run dev                       # play at http://localhost:5173  (add ?farm=reference for the art-review farm)
npm run check                     # lint + types + unit tests + build
npm run e2e                       # real-browser checks (needs Playwright's Chromium)
npm run art                       # redraw all sprites, rebuild the atlas and contact sheet
npm run build && npm run shots    # retake the review screenshots
```

## Notes

- Saves live in the browser (IndexedDB) on each device and website address separately: `localhost` saves are not the same as a published site's. Use Settings → Save farm to a file / Load farm from a file to move a farm.
- Clearing site data deletes saves. The game asks the browser to keep storage (`navigator.storage.persist`), but browsers can still refuse.
- Local saves can be edited by the player; there is no anti-cheat and none is claimed.
