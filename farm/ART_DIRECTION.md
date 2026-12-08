# Sunny Acres — Cozy Low-Poly Art Direction

Status: **prototype for owner approval** (branch `claude/project-thread-83vpva`). Nothing in the
full catalogue is converted until the owner approves this direction. The classic SVG art is
kept untouched and still loads with `?art=classic` (or `#classic`).

## 1. Identity in one line

A premium, cozy, low-poly farm: chunky hand-shaped 3D models with visible facets, warm
afternoon light and soft shadows, rendered into crisp 2D sprites for the existing isometric game.

## 2. Camera and projection (matches the game exactly)

| Item | Value | Why |
|---|---|---|
| Game projection | 2:1, one fine cell = 24 x 12 px (`src/domain/iso.ts`) | unchanged |
| Blender camera | orthographic, rotation (60°, 0°, 45°) | 30° elevation gives exactly 2:1 |
| Scale | 12·√2 = 16.97 logical px per Blender unit on the image plane | one unit along X or Y = half a cell diagonal = 12 px across |
| Vertical | 1 Blender unit tall = cos 30° x 16.97 = **14.70 px** | classic SVG art used 13 px |
| Axes | Blender X = game +x (screen lower-right); Blender Y = **−** game y | footprint of a w x h item is X∈[0,w], Y∈[−h,0] |
| Visible faces | −Y face = front-left (lit), +X face = front-right (shaded) | same as the classic art |
| Pivots | `center` (plots, paths, crops) or `front` (front corner, everything upright) | identical to the classic manifest, so placement, depth sorting and picking are unchanged |
| Pixel snapping | every sprite is framed so its pivot falls on an exact pixel | no half-pixel drift between tiles |

Rotation: classic art mirrors a picture for the second facing, which would move the light to
the wrong side on shaded 3D renders. Low-poly assets ship a real quarter-turn render
(`<key>@r1`); the renderer picks it automatically (`turnedFrame`, `src/render/manifest.ts`).

## 3. Light

* **Key sun**: warm (1.0, 0.93, 0.80), strength 2.8, from the screen-left and slightly toward
  the viewer, 55° up, 7° soft angle. Shadows fall to the right and a little forward, onto
  ground that is drawn later, so they never smear across things behind.
* **Fill**: cool shadowless sun from the front-right (strength 0.9) so the shaded side reads
  as cool shade, not black.
* **Sky**: soft blue world light at 0.5 for gentle ambient occlusion.
* **Shadows**: Cycles shadow catchers. Crops use their own furrowed bed as the catcher, so
  plant shadows fall into the furrows. Outer 4 px of each sprite fade out (shadow only).
* Same rig, same values, for every asset (`scripts/blender/lowpoly/rig.py`).

## 4. Palette (`scripts/blender/lowpoly/palette.py`)

Rich natural greens, warm earthy soils, golden wheat, warm timber, saturated-but-calm
accents. No neon, no gradients, no gloss.

| Family | Key colours |
|---|---|
| Grass | `#58963A` base, `#70A948` light, `#457F31` dark |
| Soil | `#7C4F31` ridge, `#93603B` crest, `#4E3020` furrow; dry `#9A7A58` |
| Crops | wheat `#E7B746`/`#F3D27A`, strawberry `#D8343A`, carrot `#EE8A2C`, leaf `#4C9A3C` |
| Timber | `#B07842`, light `#C99159`, dark `#835530` |
| Buildings | barn red `#B2443A`, slate roof `#4F5F66`, terracotta `#C0613F`, cream wall `#F2E2BC`, trim `#F1EADA` |
| Accents | blossom `#F4A9C2`, apple `#D63B2E`, door blue `#4E7FA0`, shutter sage `#6D9A6A` |

## 5. Materials

All colour lives in a per-face colour attribute; each face is nudged ±4–10% in brightness so
the facets read. Five shared materials: Matte (rough 0.88), Satin (0.5, painted wood, fruit),
Foliage (0.8 + a touch of sheen), Glass (0.22, windows only), Soil (1.0). No textures.

## 6. Geometry rules

* Deliberate facets: flat shading, icospheres at subdivision 0–1 for foliage and fruit,
  6–10 sided prisms for posts, barrels, stalks.
* Chamfer, don't sharpen: boxes get a 1-segment bevel (2–8 cm) so silhouettes are chunky
  and edges catch light.
* Hand-made irregularity: seeded vertex jitter (never random per build: every build is
  identical).
* No bare primitives: every object is assembled from purposeful parts (barn: stone plinth,
  board-and-batten walls, gambrel roof with shingle courses, timber doors with strap hinges,
  hayloft, pulley beam, cupola, weather vane).
* Slightly exaggerated proportions: fruit, heads of wheat, hens and hats a little large.

## 7. Scale guide (Blender units = fine cells)

| Thing | Footprint | Height |
|---|---|---|
| Crop plot bed / ridges | 4 x 4 | 0.07 / 0.24 |
| Ripe wheat | 4 x 4 | ~1.4 |
| Strawberry plant / carrot fronds | — | ~0.5 / ~0.8 |
| Fence post | 1 x 1 | 1.05 |
| Hen / cow | 1 x 1 / 2 x 2 | 0.75 / 1.55 |
| Farmer | 1 x 1 | 2.0 |
| Apple / cherry tree | 1 x 1 (crown spills over) | ~2.9 |
| Farmhouse / barn | 6 x 6 / 8 x 6 | 5.2 / 7.5 (vane) |

## 8. Readability rules

* Each growth stage changes silhouette, not just colour: seed mounds → sprouts → leafy →
  flowering / green heads → abundant colour → collapsed brown.
* Ripe crops carry the strongest colour on the plot (gold, red, orange).
* Ready trees show fruit on the camera-facing side of the crown; picked trees show leaves
  and only small green fruit.
* Withered plots use a dry, pale bed so the state reads even when the crop is small.

## 9. Resolution

Source renders at 6 px per logical pixel; game sprites are exported at 3x (2x for UI icons
and the grass texture) with Lanczos downsampling. The game already draws every sprite at
`1 / scale`, so mixed scales need no code changes.

## 10. Original designs

The barn, farmhouse and all props are original. In particular the barn avoids the familiar
white X-braced doors and red-and-white scheme of other farming games: it has natural timber
doors with iron strap hinges, a stone plinth, slate roof and a cupola with weather vane.
