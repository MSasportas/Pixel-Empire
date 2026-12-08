# Low-poly art pipeline

How the cozy low-poly 3D sprites are made. Everything is free and open source: Blender
(through its Python module), Python and Pillow. No paid assets, plugins or AI generation.
The look itself is described in [`ART_DIRECTION.md`](../ART_DIRECTION.md).

## The idea in one paragraph

Every model is built by a Python script out of simple shapes (boxes, prisms, chunky blobs,
tubes). Blender renders each model with the same camera, lights and materials into a
transparent PNG. A packing script shrinks those PNGs to game size and packs them into atlas
pages, with a manifest that tells the game where each sprite's "feet" are. The game itself
stays 2D isometric: it only sees new pictures.

## Setup (once)

Pick one:

- **Blender app 4.2 or newer** (free, blender.org). Use the `blender -b ...` commands below.
- **Blender as a Python module** (what this repo's sandbox uses):
  ```bash
  python3.11 -m venv /opt/bpyenv
  /opt/bpyenv/bin/pip install bpy==4.5.0
  ```
  Then run `/opt/bpyenv/bin/python scripts/blender/build.py ...` instead of `blender -b -P`.

Pillow is needed for packing: `pip install pillow`.

## Commands (run in `farm/`)

```bash
npm run art:lowpoly:render   # render every sprite to build/lowpoly/src (slow: about an hour on a 4-core CPU)
npm run art:lowpoly:pack     # shrink, pack atlas pages, write manifests + contact sheet
npm run art:lowpoly:blend    # save every model into assets/source/blender/sunny-acres-lowpoly.blend

# useful options for build.py
python scripts/blender/build.py --list                       # list sprite keys
python scripts/blender/build.py --only "crop.wheat.*,animal.cow*" --samples 32
```

Re-rendering only some sprites is fine: `pack_atlas.py` always packs everything found in
`build/lowpoly/src`. `build/` is not committed; the packed results in `public/assets/lowpoly/`
are.

## What gets written

| Output | What it is |
|---|---|
| `build/lowpoly/src/<key>.png` / `.json` | 6x source render and its metadata (size, pivot, footprint, layer, animation) |
| `public/assets/lowpoly/lp-N.webp` | Atlas pages (2048 wide, WebP to keep downloads small). Classic sprites with no low-poly version (the small effect badges) are copied onto these pages too, so the low-poly set never loads the classic atlas |
| `public/assets/lowpoly/atlas-*.json` | Phaser multi-atlas data (low-poly set and classic set) |
| `public/assets/lowpoly/manifest-lowpoly.json` | Sprite anchors and animations, the default art |
| `public/assets/lowpoly/manifest-classic.json` | The old art, kept for `#classic` and as the baseline |
| `public/assets/lowpoly/grass.png` | Seamless grass texture |
| `docs/qa/lowpoly/contact-sheet.jpg` | Every sprite on one sheet for review |

## Files

| File | Job |
|---|---|
| `scripts/blender/build.py` | Command line batch renderer |
| `lowpoly/rig.py` | Camera (matches the game's 2:1 isometric exactly), sun, fill light, render settings, framing, shadow catcher |
| `lowpoly/palette.py` | The shared colour palette |
| `lowpoly/geo.py` | Shape helpers (box, prism, blob, tube, leaf...) with bevels and per-face colour |
| `lowpoly/terrain.py`, `crops.py`, `crops2.py`, `trees.py`, `buildings.py`, `buildings2.py`, `animals.py`, `animals2.py`, `decor.py`, `decor2.py`, `icons.py`, `characters.py` | The models, each with an `ASSETS` list. `crops2.py` builds most crops from shared plant kinds (bush, trellis, ground vine, tall flower, rosette, rice); `buildings2.py` has a reusable house shell (walls + gable roof) the smaller buildings share |
| `lowpoly/registry.py` | Which modules are rendered |
| `scripts/blender/pack_atlas.py` | Packing, manifests, contact sheet |
| `scripts/blender/preview.py` | Quick layout previews without the game |

## Camera and anchors

- 1 game cell = 1 Blender unit. Blender X = game x, Blender Y = minus game y, Z is up.
- Orthographic camera at rotation (60°, 0°, 45°), 12√2 game pixels per unit, so a cell is
  exactly the game's 24 x 12 diamond.
- An object with footprint w x h occupies X 0..w, Y -h..0. Its anchor is the front corner of
  the footprint (or the centre for ground tiles); the renderer shifts the camera so that point
  lands on an exact pixel and records it as the pivot.
- Light always comes from the upper left, so the front-left faces are lit and the front-right
  faces are in shade, matching the classic art.

## Adding a new asset

1. Pick the closest module (say `decor.py`) and write a function that returns a `Model`:
   ```python
   def wheelbarrow():
       m = Model()
       box(m, (0.5, 0.5, 0.25), (0.6, 0.35, 0.2), 'wood', chamfer=0.03)
       ...
       return m
   ```
   Use palette names and the shared materials (MATTE, SATIN, FOLIAGE, SOIL) so it matches.
2. Add an entry to that module's `ASSETS` list:
   ```python
   {'key': 'decor.wheelbarrow', 'cat': 'decor', 'fp': (1, 1), 'pivot': 'front',
    'layer': 'upright', 'build': wheelbarrow, 'r1': True}
   ```
   `r1: True` also renders the quarter-turned version, so turning the object in the game
   shows its real other side instead of a mirror image. For animation add
   `'anim': {'frames': N, 'seq': [...], 'fps': F}` and let the build function take `frame`.
3. Make sure the catalogue item's art key matches (the classic key, e.g. `decor.wheelbarrow`).
4. `python scripts/blender/build.py --only "decor.wheelbarrow*"`, then `npm run art:lowpoly:pack`.
5. Check `docs/qa/lowpoly/contact-sheet.jpg` and the game (`npm run dev`, `?farm=showcase`).

## In the game

- `src/main.tsx` loads `manifest-lowpoly.json` (or `manifest-classic.json` with `#classic`).
- `FarmScene` loads the atlas pages, uses `<key>@r1` for turned objects (`turnedFrame` in
  `src/render/manifest.ts`), and plays `key#i` animation frames on a timer (paused when the
  player asks for reduced motion).
- Every catalogue item has a low-poly version. The only classic pictures left are the small effect badges (coin, XP, ready, warning, arrow, dust), which the packer copies onto the low-poly pages.
