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
| 2026-12-07 | Audio | Short original effects synthesised with Web Audio; no music yet | Spec 4.6 |

## Not done yet (by milestone)

- B3: buying/placing/moving/selling trees, animals, buildings and decorations (market shows them as "Coming soon"), storage.
- B4: expansions, vehicles and fuel, mastery stars and ribbons, economy simulation.
- B5: housing, collections, crafting.
- Art: only 3 of 6 trees and 2 of 7 animals are drawn; the farmer has one pose (walking is a hop, work is a squash).
- Recovery item for withered crops (spec 3.1) is not in yet.
