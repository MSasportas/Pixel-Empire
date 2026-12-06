# Implementation status

_Last updated 2026-12-06._

## Where we are

- **B0 Repository: done.** Vite + TypeScript + Phaser 3 + React, injected clock, IndexedDB saves behind a `SaveRepository` interface, export/import, version-checked save envelope, one-writer-per-farm across tabs.
- **B1 Visual proof: built, waiting for the owner's art approval.** Isometric projection, camera pan/zoom/pinch, pixel-accurate picking, depth sorting, art pipeline, reference farm, HUD, toolbar, market, neighbour strip.
- Basic plow → plant → grow → harvest and tree/animal collecting already work, because the HUD needed real actions to test against. B2 finishes the farming loop (tutorial, polish, more tests).

## Checks run (2026-12-06)

| Check | Command | Result |
|---|---|---|
| Lint | `npm run lint` | pass |
| Types | `npm run typecheck` | pass |
| Unit tests | `npm test` | 25 passed |
| Production build | `npm run build` | pass |
| Browser checks under `/Pixel-Empire/farm/` | `npm run e2e` | 12 passed (harvest, double-click, reload, planting, 4h clock jump, plow, drag-to-pan, second tab view-only, export, no missing files, no page errors) |

## Screenshots (in-game, real browser)

`docs/qa/b1/` (JPEG copies; full-size PNGs are made by `npm run shots`): 01 full farm, 02 medium zoom, 03 crop close-up, 04 market, 05 neighbour strip, 06 phone portrait, 07 phone landscape. Art contact sheet: `docs/qa/contact-sheet.png`.

## Next

1. Owner approves or changes the art style (the only approval gate).
2. Then draw the rest of the catalogue and start B2.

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
