# Baseline release (B6): `baseline-v1`

_2026-12-07._ Tag `baseline-v1` marks commit `dc1a750` on `claude/farm-b6-release`. This build environment is not allowed to push tags, so the tag still has to be added on GitHub: `git tag baseline-v1 dc1a750 && git push origin baseline-v1` (or create a release on that commit).

This is the finished classic foundation for Sunny Acres. Modern changes start from here, each on its own branch.

## What the baseline includes

- **Farming (B2):** 16 crops, plow/plant/grow/harvest/wither on real time, 6-step tutorial, farmer who walks to each job, click queue, sound, level-ups.
- **Estate (B3):** trees, animals, buildings and decorations; placement preview, turn, move, sell (5%), storage shed.
- **Progression (B4):** six land sizes (coins at a level gate, or cash), tractor/seeder/harvester/combine with fuel, crop mastery stars, 7 ribbons; economy simulation.
- **Classic depth (B5):** chicken coop, dairy barn and orchard (built from materials, hold 20 each), bakery and winery (bushels into goods), three collections, Items window.
- **Saves:** IndexedDB with a memory fallback, one writer per farm across tabs, save file export/import, format 4 with upgrades from formats 1-3.

## Release checks (all run 2026-12-07)

| Check | Command | Result |
|---|---|---|
| Lint, types, unit tests, build | `npm run check` | pass; 77 unit tests |
| Browser checks, desktop and touch phone | `npm run e2e` | base 16, B3 27, B4 26, B5 30, B6 10: all pass |
| Production bundle under `/Pixel-Empire/farm/` | `npm run release:check` | 12 pass: no test hook shipped, every file loads under the sub-path, no errors, reference farm opens |
| Economy simulation | `npm run sim:economy` | 7 robot players × 90 days pass; report in `docs/economy/report.md` |

What B6 adds on top of the earlier checks:

- **No missing pictures:** a unit test checks that every crop stage, tree, animal, object, building site, item and icon in the catalog has a sprite.
- **Old saves:** a real format 1 save (`tests/fixtures/save-v1.json`) opens and plays in today's game. Export then import gives back exactly the same farm (starter and the large reference farm). Broken, foreign and too-new files are refused with a message.
- **Dense farm:** a full 24×24-plot farm (576 planted plots) pans smoothly and a tap on the far-corner plot harvests exactly that plot. Frame rate in the test browser, which draws with a software GPU (so real devices are faster): about 13 fps desktop-sized and about 40 fps phone-sized.
- **Accessibility:** every visible button has a name (farm, market, items, ribbons, settings); Esc closes every window; keyboard shortcuts work; focus goes back to the controls when a window closes; reduced-motion setting and `prefers-reduced-motion` are respected.
- **Phone layout fix:** the zoom buttons moved to the left on phones so they no longer cover the settings button when the top-right buttons stack.

Screenshots: `docs/qa/b6/` (dense farm and reference farm, desktop and phone) plus `docs/qa/b3` to `b5`.

## Known deviations and deferred features

All decisions are in [fidelity-log.md](fidelity-log.md). In short: no neighbours, gifts, co-op, market stall, adoption or feed (no servers or live multiplayer in this project); expansions use coins and level gates instead of neighbour counts; materials come from farming or coins instead of neighbour requests; the stable waits for horse gifts; art is original procedural drawing, not the original game's.

## Publishing (not done; needs Matt's go-ahead)

GitHub Pages serves the `main` branch of this public repo. The game must be built first, so publishing needs one of these, and only when Matt says so:

1. merge the stacked PRs (#33 → #37 and this one) into `main`, and
2. add a Pages workflow that runs `npm run build:pages` in `farm/` and deploys `farm/dist` to `/Pixel-Empire/farm/` (free on a public repo), or commit the built files.

Until then the private play link is the way to play.
