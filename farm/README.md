# Sunny Acres (working title)

A farming game: plow, plant, wait for real time to pass, harvest, and grow your farm.
It starts from the classic 2009-era farming game style and will get its own modern
twists later. All the art is drawn by code in this folder, so nothing is borrowed.

## Play it on your computer

```bash
cd farm
npm ci
npm run dev
```

Open http://localhost:5173. Add `?farm=reference` to see the big example farm.

## How to play

- **Multi-tool (hand):** harvest ripe crops, collect from trees and animals. Click a plowed plot to pick seeds.
- **Plow:** click grass to make a new plot (15 coins). Click an old plot to plow it again.
- **Market:** pick seeds. You only pay when you plant.
- Drag to move around. Scroll or pinch to zoom. Esc cancels.
- Farm lots of plots in one go: press and hold on the farm for a moment, then slide your finger (or hold Shift and drag with a mouse). With the Plow it plows, with a seed it plants, and with the Multi-tool it harvests ripe crops and collects from animals. A quick slide still moves the camera.

## Where things are

| Folder | What's inside |
|---|---|
| `src/catalog/` | **All the numbers**: seed prices, grow times, levels. Change things here. |
| `src/domain/` | The rules: how crops grow and wither, the map grid. |
| `src/application/` | The actions (plow, plant, harvest) and saving them. |
| `src/persistence/` | Saving in the browser and farm files. |
| `src/render/` | Drawing the farm with Phaser. |
| `src/ui/` | Buttons, money bar, market. |
| `scripts/art/` | The code that draws every picture. Run `npm run art`. |
| `docs/` | Status, decisions, licenses, screenshots. |

`CLAUDE.md` is the project's rulebook and `docs/reference/` holds the long design spec.
