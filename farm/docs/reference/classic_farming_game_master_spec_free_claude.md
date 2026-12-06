# Classic Farming Social Simulator — Master Developer Specification

**Document version:** 1.1 | **Status:** zero-additional-cost Claude Code implementation baseline | **Reference era:** original Facebook FarmVille, 2009–2010 | **Target:** desktop-first browser game, responsive on mobile | **Audience:** software engineers, game designers, artists, QA, and autonomous coding agents

## 0. Instructions to the implementing agent

Build a faithful, independent recreation of the *gameplay experience* of the original FarmVille, not a modern farming RPG or a reinterpretation. The reference is the flat green, isometric, point-and-click Facebook farming game, with plowed plots, real-world crop timers, harvests, trees, livestock, decorations, neighbors, vehicles and a persistent economy. The user wants minimal changes. Treat fidelity as the primary product requirement, not an invitation to add features.

Use original code, independently created art/audio/UI assets and a distinct public-facing title, branding and identity. Do not extract Zynga's SWF files, copy its sprites, logos, sounds, text, proprietary code or impersonate its service. General farming mechanics, genre conventions and independently designed numerical systems are the target. For public distribution, obtain legal review of the overall presentation and any intended use of third-party IP; this document is not an IP clearance. No original assets are bundled. The supplied reference screenshot is a visual reference only.

### 0.1 Requirements language and provenance

- **MUST**: required for acceptance at the applicable milestone.
- **SHOULD**: default unless a documented technical reason prevents it.
- **MAY**: explicitly optional, not a required feature.
- **H**: historically supported behavior or value, with reference in §25; may have varied by date.
- **R**: reconstruction decision, a proposed exact behavior/value for implementation where original data are uncertain or unavailable.
- **L**: later classic-era system; introduce after the foundational game is complete.
- **V**: verify against dated historical evidence before claiming exact historical parity.

Numbers marked R are executable defaults, not facts about the original. Preserve the baseline until an explicit design decision or verified historical correction changes it. If sources disagree, record both in `docs/fidelity-log.md`, select one coherent era-specific rule, add a test, and do not silently alter production data. The public evidence does not establish every original item, animation, interface pixel, timer, or balance value.

### 0.2 Agent operating rules

1. Inspect the existing repository and environment before scaffolding. If empty, follow §17. Never overwrite unrelated work.
2. Maintain `docs/implementation-status.md` with feature IDs, dependencies, tests, known gaps, and evidence. Maintain `docs/fidelity-log.md` and `docs/asset-register.csv`.
3. Implement vertical slices in order. Each slice must be runnable, persisted where appropriate, and tested; no placeholder claiming completion.
4. Do not introduce energy systems, mandatory narrative quests, farming minigames, stamina, battle passes, combat, 3D free camera, hunger, seasons affecting crops, or forced ads.
5. Never treat client-calculated balances, prices, permissions, random rewards, or clock values as authoritative. Never implement real purchases until explicitly approved.
6. Use a local development mode, seeded test accounts and an injectable server clock; never expose debug time controls to public users.
7. At each milestone run lint, type checks, unit, integration and browser tests. Record actual results, screenshots and remaining failures.
8. Deliver the playable application, not just a mockup, design document or static farm image. Do not stop after building the renderer or front end.

### 0.3 Mandatory zero-additional-cost policy (supersedes conflicting optional tooling choices)

The user will implement this project with Claude Code on a Windows PC and requires exclusively free development resources. Treat existing authorized Claude Code access, existing hardware, internet and ordinary electricity as outside the additional software/services budget. No new paid software, asset packs, hosted AI generation, API credits, subscriptions, paid plugins, paid fonts, domains, or paid infrastructure may be required. Do not assume the Claude free chat plan provides Claude Code or unlimited coding usage; the user's actual access and quota govern. Never purchase, enter payment details, enable billable overages, upgrade a plan, or invoke metered third-party APIs without separate explicit authorization. Free trials requiring payment or expiring credits are not acceptable dependencies. Free tiers are optional, not prerequisites to local development.

- Preserve all M0–M7 gameplay and fidelity requirements. Cost is a tooling/implementation constraint, not permission to omit systems or use generic permanent placeholder art.
- Prefer locally installed open-source tools, offline execution, standard permissive libraries, and original procedural assets. No runtime dependency on any LLM or image generator.
- Verify every external dependency's version, license and actual free terms before adoption. Maintain `docs/dependency-register.md` with purpose, source URL, pinned version, license, price/limits, date verified, fallback, and attribution requirements. Maintain `docs/cost-register.md` with a $0 additional recurring-cost target and explicit exceptions requiring user approval.
- If a provider becomes paid, exceeds quota, requires billing enrollment, or is unavailable, fall back to local execution or another verified free equivalent without changing gameplay. Never silently substitute paid services or evade provider limits.
- Work in dependency-ordered slices with compact progress checkpoints. Write a short root `CLAUDE.md` pointing to this master spec and active milestone, update implementation status after each tested slice, and resume from those files when context or authorized usage resets. Never bypass usage controls. Avoid rereading the entire master on every minor task; read relevant sections and dependency contracts after the initial full review.

---

## 1. Product definition

### 1.1 Experience to reproduce

The player starts with a modest farm. They plow individual plots, buy seed, plant, leave the game and return after real elapsed time. Harvesting gives coins immediately. Coins buy more planting capacity, livestock, trees, tools, buildings and decorations. XP unlocks the market and additional systems. The farm is a visible representation of accumulated progress and remains the central screen throughout play. Friends visit one another's farms, help, exchange gifts and compare accomplishments without playing together in real time.

The game must support both the highly optimized farm with hundreds of tightly packed plots and the decorative farm with fences, paths, ponds, animal pens, orchard rows and elaborate layouts. Neither style is wrong. There is no final boss or required end state.

### 1.2 Era and release scope

| Layer | Target | Included |
|---|---|---|
| Foundation | 2009 classic | Home farm, farmer, crop cycle, market, coins/cash, XP, animals, trees, decoration, expansion, neighbors, gifts |
| Classic depth | late 2009–2010 | Mastery, ribbons, fuel, vehicles, storage, housing, collectible drops, cooperative jobs, bushels, crafting, orchards |
| Optional future | 2011 onward | Additional themed farms and further collections; separate approval, not required for classic release |

Do not blend FarmVille 2/3, Hay Day or Stardew Valley systems into the baseline. Do not build a town, global player marketplace, order board, delivery truck, walkable RPG world, weather simulation, real animal feeding or manual product inventory for basic harvests. Do not substitute a modern 3D aesthetic. Preserve manual plot interactions before introducing vehicles.

### 1.3 Design pillars

- **Visible ownership:** the farm is always the main attraction; improvements remain visible.
- **One-click clarity:** the state of each object determines the obvious action.
- **Real-world persistence:** time passes while offline, with no active process per crop.
- **Compound growth:** production funds capacity and unlocks; larger farms yield more potential income.
- **Flexible cadence:** 2–4 hour crops, overnight crops, and multiday crops support distinct play schedules.
- **Spatial creativity:** unrestricted decorative layouts within land and collision rules.
- **Asynchronous neighbors:** meaningful cooperation without requiring simultaneous logins.
- **Classic visual density:** many small, readable illustrated sprites, not oversized mobile cards or sparse scenes.

### 1.4 Non-goals and constraints

No blockchain, NFTs, pay-to-earn, real-money trading, mandatory subscriptions, forced recruitment spam, real-time multiplayer simulation or AI-generated mechanics. Use consent-based internal friend invitations instead of obsolete Facebook publishing APIs. Premium currency exists mechanically but payments are off by default. All essential UI must work with mouse and keyboard; touch adaptations must retain the original gameplay semantics.

### 1.5 Acceptance vision

A player familiar with the 2009 game should recognize the crop geometry, interaction cadence, market organization, farm layout, real-time timers and neighbor strip within seconds, while recognizing that this is an independent game rather than an official revival. A player must be able to start fresh, reach level 10, expand, decorate, buy a vehicle, and exchange gifts with a second real account without intervention.

---

## 2. Reference-era decisions

| Mechanic | Classification | Baseline |
|---|---|---|
| Starting land | H [S2,S3] | 12×12 crop-plot capacity |
| Starting resources | H [S2] | 200 coins, 5 premium cash, six starter plots in a 3×2 arrangement |
| Starting plot states | H [S2] | Two mature, two halfway grown, two plowed |
| Starter crop identity/placement | R | Strawberries; coordinates in §6 |
| Plow fee | H [S4,S5] | 15 coins, +1 XP |
| Crop time | H [S4,S5] | Real elapsed time; day-labelled crops use 23-hour days in this profile |
| Withering | H/R [S5,S6] | Loss after lateness; deterministic staged cutoff chosen in §7 |
| Trees/livestock | H [S7] | Repeated direct coin collection; no ordinary withering |
| Plot vs placement grid | H [S2,S3] | Crop = 4×4 fine cells; 50×50 underlying start incl. border |
| First expansion | H [S3] | 10,000 coins + 8 neighbors OR 20 cash |
| Mastery | H/L [S8] | Three milestones, crop-specific, unlocked at level 10 |
| Vehicles | H [S9] | Basic 2×2 actions; fuel consumed per eligible plot |
| Market/UI | H/R [S2,S10] | Category tabs, top status, bottom-right tools, bottom neighbor strip; original artwork/layout dimensions |
| Social integration | H/R [S11,S12] | Internal account-based equivalents of neighbor actions and feed sharing |
| Current technical stack | R | TypeScript, Phaser, PostgreSQL, server-authoritative HTTP |

Primary scope decision: target the recognizable Home Farm era rather than one exact release date or the full 11-year service catalog. Features with conflicting historical behavior remain configurable. Core systems do not wait for exhaustive historical research.

---

## 3. Gameplay loops and progression

### 3.1 Primary loop

```mermaid
flowchart LR
  A[Grass or fallow land] -->|15 coins + 1 XP| B[Plowed plot]
  B -->|Buy and plant seed| C[Growing crop]
  C -->|Real time| D[Ripe crop]
  D -->|Harvest| E[Coins and mastery]
  E --> F[Fallow plot]
  F --> A
  D -->|Miss harvest window| G[Withered crop]
  G -->|Replow| B
  G -->|Recovery item| D
  E --> H[Purchase trees, animals, tools, land and decor]
  H --> I[More capacity and options]
  I --> A
```

The recovery item path restores a withered crop to ripe, not plowed. Implement the precise state table in §7.

### 3.2 Loop timescales

| Cadence | Activity | Reward |
|---|---|---|
| Seconds | Click plot, move object, collect | Immediate visual confirmation |
| Minutes | Complete field, visit neighbors, buy assets | Coins, XP, layout improvements |
| Hours | Crop maturity, fuel recharge | Return to harvest or operate vehicles |
| Days | Trees, livestock, neighbor cycles, crafting | Recurring rewards and social exchange |
| Weeks | Expand, reach mastery, unlock items | Visible estate growth |

XP is cumulative. No XP reset or mandatory prestige. Levels do not directly multiply all income. Efficiency improves via choices and unlocked assets rather than global power inflation.

---

## 4. Visual identity and art production

### 4.1 Art direction (mandatory)

Original independently drawn or rendered isometric **2D cartoon sprites**. Use a fixed orthographic camera with a 2:1 ground diamond. Bright flat lawn, earthy red-brown soil, tidy rows of exaggerated crops, squat round livestock, saturated building colors and compact decorative objects. Render plants and fruit with high readability at small size. Use soft baked shading, subtle outlines, and short soft ground shadows. The scene is a flat, clean, slightly toy-like illustrated diorama, not photorealistic. Small details should be distinct but not visually noisy.

Proposed palette (R; art lead may tune once against original style references):

| Token | Hex | Application |
|---|---|---|
| grass | #4E9D43 | Main farm ground |
| grass_edge | #438B3A | Fine border/shade |
| tilled_dark | #754424 | Soil furrows |
| tilled_mid | #9E6035 | Main soil |
| tilled_light | #BB8050 | Furrow highlights |
| crop_leaf | #438B35 | Vegetation |
| leaf_highlight | #80B949 | Sunlit leaf |
| fence_white | #E5E7DD | Fences |
| barn_red | #B74336 | Farm architecture |
| roof_dark | #80513D | Roof |
| UI cream | #F4E5C4 | Panels |
| UI wood | #916B45 | Trim and buttons |
| UI green | #5F9B46 | Confirm/available |
| gold | #EAB73D | Coins/rewards |

Do not sample or trace proprietary sprites. Use this palette as an independent style guide; create custom silhouettes and patterns. Strong colors are reserved for readability, not glowing sci-fi effects. No realistic PBR lighting, 3D orbit, depth of field, modern neon gradients, pixel-art dithering, or 16-bit character sheets as the main art direction. Avoid dense grass texture that makes plots illegible.

### 4.2 Coordinate system and projection (R)

World units are **fine cells**, not crop plots. One crop plot occupies 4×4 fine cells. For a 96×48 logical crop diamond, use 24×12 logical pixel fine-cell diamonds. Start with a 48×48 productive core plus a one-cell margin on each side (50×50 overall). Fine-grid coordinates may be negative only for visual border if desired; persisted buildable coordinates remain nonnegative.

```ts
const CELL_W = 24;
const CELL_H = 12;
function worldToScreen(x: number, y: number) {
  return { x: (x - y) * CELL_W / 2, y: (x + y) * CELL_H / 2 };
}
function screenToWorld(sx: number, sy: number) {
  return { x: sx / CELL_W + sy / CELL_H, y: sy / CELL_H - sx / CELL_W };
}
```

Use camera inverse transform before inverse projection. Apply a consistent half-open boundary convention, `floor` for picking cells; clamp or reject only after computing world coordinates. Crop anchors snap to multiples of four from the productive core origin; other assets snap to fine cells. Fine cell `(0,0)` is the north/top corner of the playable grid in projection. Each plot's visual sprite has its center aligned with the projected center of its footprint. Tall objects use a bottom ground-contact pivot at the projected footprint's front corner, not the center of their bitmap. Ground margins can be decorative-only in this implementation; document that choice (R). Preserve existing coordinates on expansion by appending new rows/columns on the positive axes. Visual centering is a camera concern only.

Use a 2× source-art pipeline, rendered down to logical size. Default zoom fits the starting farm with UI and avatar visible; range 0.35–2.0, clamp and tune against actual screen. Maintain cursor-centered wheel zoom, plus/minus buttons, click-drag background pan, touch pan/pinch. Do not rotate the camera. Camera and scene redraw must not mutate world positions.

### 4.3 Depth, picking and occlusion

Render in layers: backdrop > grass/border > ground overlays/paths > plots and low objects > depth-sorted upright objects/actors > selection/reward effects > UI. For upright objects compute projected front-footprint depth, then deterministic tie-break with stable IDs. For large intersecting screen bounds use dependency-based ordering of footprints when simple depth sort is inadequate. Do not use raw sprite top Y. Fence intersections, building behind tree, avatar behind barn and dense adjacent crops must pass visual regression.

Use the inverse grid for ground hits and an indexed visible-object hit test for tall sprites. Test visible sprites front-to-back using simplified polygons or optional alpha masks; transparent margins are not clickable. In planting/vehicle mode prefer ground targets and show valid footprint overlay. A hover tooltip for an occluded item must not force an unwanted action. Provide a selected-object outline and temporary occlusion transparency only while editing if needed.

### 4.4 Asset manifest

| Asset category | Required variants at foundation | State / animation |
|---|---|---|
| Grass and land | base, edges, corners | static repeatable diamonds |
| Plot | plowed, fallow, withered base | static ground |
| Crops | at least 12 species | seeded, early, mid, late, ripe, withered; catalog expansion adds more |
| Trees | apple, cherry, orange, peach, plum, banana | bare/ready fruit, subtle idle optional |
| Animals | cow, chicken, sheep, pig, horse, goat, duck | idle, short collect reaction, ready marker; facing variants where appropriate |
| Farmer | original male/female or customizable base | four diagonal directions, idle, walk, plow, seed, harvest, collect |
| Buildings | farmhouse, barn, shed, chicken coop, dairy barn, stable | base; foundation/construction for functional housing |
| Vehicles | tractor, seeder, harvester, combine | directional idle and operating animation |
| Decoration | fence segments/corners, gates, hay bales, flower beds, paths, pond, bench, barrel, scarecrow, windmill | static, rotated variants where relevant |
| UI | coin, cash, star, fuel, gift, tools, market, inventory, neighbor, settings | default, hover, pressed, disabled |
| FX | XP/coins, selection, dust, confetti | short sprites/tweens |

Asset design targets: crop visuals approximately 96×48 ground plus plant height; fine-cell trees approximately 40–90 px high at logical zoom; standard animals compact enough to pack in pens; ordinary barn approximately 100–200 px tall depending on footprint. These are R and should be tuned by visual test, not used as claims about original sprite dimensions.

### 4.5 Asset pipeline

The default zero-cost pipeline is Claude Code-authored procedural Blender Python (`bpy`) scripts executed locally, with GIMP/Krita/Inkscape available for optional manual refinement. No paid asset generator, AI image API, texture service or plugin may be required. For Blender, maintain a consistent orthographic camera near 45° azimuth and 30° elevation (2:1 ground projection); use orthographic scale and verify actual 2:1 footprint in the render. Render soft lighting from upper left, AO, transparent PNG, no hard floor except baked separate shadow. Retouch into a cohesive illustrated style. For hand-drawn assets use the same footprint guides, pivot, lighting and scale. Never combine unrelated art styles. Use original sources and record license/provenance for every asset, including generated assets.

Required directory convention:

```text
assets/source/{terrain,crops,animals,trees,buildings,decor,vehicles,avatar,ui,audio}/
assets/export/{atlas,icons,audio}/
assets/catalog/asset-manifest.json
```

Each asset manifest record:

```json
{
  "key": "crop.strawberry.ripe",
  "atlas": "crops-base",
  "frame": "strawberry_ripe.png",
  "logicalWidth": 96,
  "logicalHeight": 76,
  "pivot": {"x": 0.5, "y": 0.82},
  "footprint": {"w": 4, "h": 4},
  "layer": "ground_crop",
  "scale": 2,
  "provenance": "original-art-asset-register-id"
}
```

Pivot values above are examples only; calibrate against the footprint overlay. Pack atlas with at least 2 px padding/extrusion at export resolution; max texture 2048 or 4096 based on device capability, load categories lazily. Use WebP/PNG depending on alpha and quality. Maintain shared color management. Do not upscale low-resolution screenshots. No permanent missing sprites or emoji as asset substitutes at release.

### 4.5.1 Procedural production requirements (free tools only)

Use a pinned locally installed Blender release, with scripts executed in background mode. No Blender MCP, paid add-on, or remote renderer is required. Keep original parameterized source scenes and deterministic random seeds. Make scripts runnable on Windows using a configurable `BLENDER_EXE`; do not assume the binary is on PATH. Example PowerShell invocation (paths are illustrative):

```powershell
& $env:BLENDER_EXE --background --factory-startup --python scripts/art/render.py -- --catalog assets/catalog/art-jobs.json --out assets/export/sprites
```

Use separate art script modules for geometry, shared materials, orthographic camera/lighting, animation, render/export, pivot metadata, and validation. Choose a free CPU-compatible rendering configuration; GPU acceleration optional. Store shared scene settings in one versioned configuration. Match §4 geometry and palette; a 30° elevation gives a 2:1 ground diamond for a 45° azimuth. Validate rendered dimensions with a reference quad; do not derive the game's projection from arbitrary bounding boxes. Render at 2× target resolution with transparent background, then downsample and inspect at actual in-game size. Render or bake shadows separately where necessary. Do not allow realistic PBR, hard specular highlights, high-contrast outlines, or obvious primitive-only geometry to replace the intended illustrated classic style.

| Generator | Implementation and visual variants |
|---|---|
| Terrain and soil | Grass tile, plowed furrows, planted soil, path edges, selection overlays; use deterministic pattern variations without visible seams |
| Crop families | Shared leaf/stem/fruits primitives and custom meshes; ground footprint stays identical; seed, multiple growing states, ripe and withered variants; distinguish crops at normal zoom |
| Trees | Parameterized trunk branching, canopy silhouette, leaf clusters, fruit color/size, ready and empty variants; one consistent scale |
| Animals | Custom rounded body/head/limb meshes, ears and species-specific silhouette, material variants, short idle loops and collect reactions; believable proportions in classic cartoon style, not generic cubes |
| Buildings | Parameterized foundations, roofs, windows, doors, plank detail and trims; use footprint constraints; allow original silhouettes and facade variants |
| Vehicles | Wheels, chassis, body, cabin and implement; compact silhouettes, directional and work frames |
| Farmer | Reusable original character rig, four diagonal facings, idle/walk/work animations; consistent anchor and scale |
| Decor | Fence posts/rails, path variants, gate, hay, flowers, pond and scenery; align fence/path edges to grid |
| UI and audio | Original SVG/PNG icons and scalable panel artwork; synthesize short original WAV effects in Python or use Audacity and properly licensed free sounds |

First create a **visual proof of quality** alongside M1: grass and furrow tile, all strawberry states, apple tree, cow, sheep, fence, hay bale and farmhouse. Render a small populated farm at 100%, 75% and 50% zoom. Save contact sheet and actual browser screenshot. Confirm consistent camera, scale, pivots, layering, soft illustrative shading and readable silhouettes; review against §4.7 before generating the full catalog. If art is visibly crude, adjust the shared templates and rerender rather than mass-producing low-quality art. Human review may be required to establish acceptable visual fidelity; do not claim exact original visual parity.

Automate `pnpm art:render`, `pnpm art:pack`, `pnpm art:validate`, `pnpm art:contact-sheet`, `pnpm art:smoke` (or equivalent documented commands); use a free local atlas packer or custom script and Pillow/Node image processing with verified licenses. Make rendering resumable by input hash (job settings, script, asset source, Blender version); pack deterministically; validate no missing catalog sprite keys, alpha, pivots, texture size, padding and footprint. Store binary assets responsibly; avoid unnecessary duplicate renders, paid Git LFS or oversized commits. Build the game from committed or locally generated exports, not a cloud service. Keep source and generated metadata reproducible.

Free resource hierarchy: (1) own original generated art and audio, (2) explicitly CC0 or public-domain assets from a reputable source, (3) compatible permissive or attribution licenses only if recorded and obligations met. Kenney assets are useful for temporary UI or supplemental objects, not a substitute for cohesive custom farm art. OpenGameArt requires a per-item license check; reject ripped assets, unclear ownership, noncommercial-only assets if future commercial release is possible, and incompatible terms. Do not treat search results, fan wikis, screenshots or extracted game files as freely reusable assets. Record author, URL, exact license and changes in asset register, retain license text and credit required assets. Check Blender script distribution obligations separately from original rendered artwork. No third-party asset imports without license/provenance review.

### 4.6 Motion and audio

Walk cycle ~6–8 frames per direction at 8–12 fps; avatar walks to valid action-adjacent cell, turns toward target, plays 300–700 ms work animation. Classic short action queue, not elaborate movement. Animals use occasional 2–4 second idle loops staggered by deterministic visual seed; no random movement that changes occupancy. Use lightweight floating coin/XP labels (0.6–1.0 s), seed dust, harvest bounce, UI sounds and soft farm ambiance. Distinct sound for plow, seed, harvest, animal collect, gift, level up and error. Use original/licensed sounds, volume sliders, mute, and reduced-motion setting. No autoplay sound until user gesture.

### 4.7 Visual acceptance scene

Build a deterministic reference farm: 20×20 land, two large rectangular plowed fields separated by grass paths, neat rows of trees on upper edge, white fence lines, clustered cows and sheep, hay-bale decorations, small farmhouse and farmer. At normal zoom, plots are dense and distinct, objects share consistent perspective, and pasture remains flat green. Use the conversation's screenshot as broad composition reference, not a pixel reproduction. Capture desktop full-farm, medium zoom, crop close-up, market open, and neighbor view. Include screenshots in repository QA artifacts.

---

## 5. User interface and interaction design

### 5.1 Desktop layout (R dimensions; H general structure)

- Top HUD: coins, premium cash, level star, XP bar, fuel when unlocked. Farm name shown above world or in HUD. Numeric amounts always legible. Currency gains animate briefly but final values match server.
- Main canvas: dominant central area, approximately 75–85% of viewport above neighbor bar; no permanent sidebar stealing land.
- Left compact controls: zoom +/−, fit farm, audio/settings. Bottom-right compact toolbar: multi-tool, plow, move, sell/delete, market, gifts/inventory, vehicles when unlocked. Group secondary tools under small menus.
- Bottom neighbor bar: own farm/home, friend cards with avatar, name, level and help availability, horizontal scrolling, add-neighbor card. Preserve while visiting.
- Modal overlays: market, inventory, ribbons, mastery, construction, settings, gifts. Farm remains visible behind modal. Cream/wood/cartoon styling, compact tiles and original icon art. Esc closes modal and cancels active placement.

At 1280×800, top HUD ~55 px, neighbor bar ~95 px, toolbar ~64 px above or within bottom overlay. Use DOM for accessible UI and Phaser for world. Scale with viewport; do not scale all UI to tiny text. Mobile retains compact HUD, expandable neighbor strip, tool drawer, finger-friendly controls (44 CSS px touch targets); support landscape first. No modern dashboard layout or fullscreen grid of cards replacing farm.

### 5.2 Tool modes

| Mode | Click behavior | Cursor/preview |
|---|---|---|
| Multi-tool | Ripe crop harvest; plowed plot opens seed selection or plants remembered seed only after deliberate mode selection; mature tree/animal collect; object inspect | Action icon based on target |
| Plow | Create plot on free aligned land; re-plow fallow/withered | 4×4 ghost, green/red |
| Seed | Plant selected crop on valid plowed plot | Crop icon + cost |
| Move | Select item then preview and commit new position | Ghost footprint, original remains until commit |
| Rotate | Change allowed orientation, preview occupied cells | Original sprite orientation variant |
| Sell/delete | Confirm valuable item/crop removal | Warning cursor + modal |
| Vehicle | Highlight 2×2 or upgraded footprint, action-specific eligible plots | Valid count, projected fuel/cost |
| Visit | Pan/inspect/help/gift only | No owner editing controls |

Hover shows crop name, growth percent or remaining time, harvest value, readiness/wither risk; tree/animal product, ready timer; buildings function/capacity; locked market item required level. Desktop drag over empty background pans, not accidental planting. Explicitly selected farming tool may support successive clicks while retaining mode. No general one-click harvest-all in baseline. Optional touch long-press for info; touch release commits only valid action. Allow click queues, show queued outlines, deduplicate pending plot targets, cap queue at 30 (R), and cancel only uncommitted entries. Use server-confirmed commands and reversible local previews.

### 5.3 Market

Tabs: Seeds, Trees, Animals, Buildings, Decorations, Farm Aides (Vehicles, Fuel, Expansions), Specials; later Clothes and crafting. Each card shows thumbnail, name, currency, price, unlock, and relevant stats. Seeds show harvest return, growth duration, XP, mastery stars and optional net profit tooltip. Show locked items but disable purchase with reason. Pagination or scrolling with searchable data; search can be a modest optional improvement, not a replacement for tabs. Select crop → seed tool; do not charge until plot successfully planted. Buy object → placement ghost; charge on valid placement. Gifts and stored items use inventory placement instead of purchase. Cancel placement costs nothing. Expansion purchase uses confirm dialog and no placement ghost.

### 5.4 Feedback and errors

Clear response for insufficient coins, locked level, not ready, blocked land, out of bounds, no fuel, inventory full, not neighbors, action already processed, stale state and temporary connection failure. No silent failures. No browser alert dialogs. When offline, show persistent connection notice, keep last known view read-only and do not invent earned rewards. On recovery, resync; pending retries reuse original action ID.

---

## 6. New player and tutorial

Historical baseline [S2]: 200 coins, 5 cash, six plots, two ready, two half-grown, two bare/plowed. R implementation: farm core 48×48 fine cells, six strawberry plots at anchors (8,8), (12,8), (16,8), (8,12), (12,12), (16,12). First row first two ready; third and second row first growing 50%; remaining two plowed. Use seeded timestamps relative to account creation: ready plots planted 4 hours earlier, growing plots planted 2 hours earlier; compute wither times by §7. Farmer spawns on free cell (7,7), name editable. Start level 1, XP 0, no vehicle, no forced decorative items. Tutorial seed configuration grants starter plots without charging or XP; subsequent actions use normal rules. Ready starter crops use ordinary strawberry value.

Tutorial stages: (1) harvest ready crop, (2) select plow and re-plow, (3) open seed market and plant strawberry, (4) inspect timer and explain real-world time, (5) show neighbor strip, (6) finish. All steps are resumable and skippable; no time acceleration in production, no mandatory friend invite. Do not wait four hours to complete tutorial. First three actions lead to standard balance effects. Provide empty-state assistance if all coins are lost: optional daily small coin grant and neighbor rewards; no paywall.

Acceptance: first new player sees six correctly aligned plots and correct balances; completing tutorial harvests, replows and plants with persisted XP/coins; reload resumes tutorial; two account creation retries do not duplicate starting funds.

---

## 7. Crop system — authoritative state machine

### 7.1 State and data

`UNPLOWED` = no plot object; `PLOWED` = empty prepared plot; `GROWING` and `RIPE` and `WITHERED` are derived states of a planted plot; `FALLOW` = bare used plot after harvest. No scheduled job per crop. Persist plot ID, anchor, lifecycle, crop-definition ID and revision, planted timestamp, grow seconds, wither timestamp, fertilization flag, and version. Retain plot after harvesting; user may remove it to restore grass. No crop collision with any occupied fine cell.

| Action | From | Preconditions | Result | Economy |
|---|---|---|---|---|
| plow | unplowed/fallow/withered | owned farm, valid footprint, enough coins | plowed; clear old crop | −15 coins, +1 XP |
| plant | plowed | valid seed unlocked, enough coins | planted with server time | −seed price, +seed XP |
| inspect | any | authorized view | derived status | none |
| harvest | ripe | server time in harvest window | fallow; clear crop, increment mastery if eligible | +harvest value, any defined bonus |
| restore | withered | recovery item and rule eligible | ripe with new recovery window | consume item once |
| remove | plowed/fallow | confirmation | unplowed | no refund |
| remove | growing/ripe/withered | explicit destructive confirmation | unplowed | no refund or harvest |

No double planting; no harvest of growing/withered crop; no negative balances; no automatic crop sale before player clicks. Preserve original direct-to-coins harvest. XP awarded for plow and seed; ordinary crop harvest has no baseline XP unless a documented bonus applies (H [S4,S5]).

### 7.2 Time rules

Use UTC timestamps, database/server clock, integer seconds, millisecond precision at boundary. No local clock trust. Historical references conflict: a contemporary account describes wither beginning at twice growth time and progressing across fields; later wiki reports 2.5× total planted-to-wither time [S5,S6]. Adopt the following explicit reconstruction (R) to emulate staggered loss, not claim recovered original algorithm:

- `readyAt = plantedAt + growSeconds`.
- `warningAt = plantedAt + 2 * growSeconds`.
- `witherAt = plantedAt + growSeconds * (2 + jitter)` where `jitter` is a deterministic server-assigned value in [0, 0.5], sampled at planting and persisted; minimum warning transition at 2×, all by 2.5×. Catalog profile may instead use fixed 2.5× for historical A/B testing; never change already planted crops.
- If `now < readyAt`, GROWING; if `readyAt <= now < witherAt`, RIPE; otherwise WITHERED. Display warning at/after warningAt and time-to-wither in inspect UI. Restore withered crop using a server-defined new `witherAt` (R: now + growth duration) without re-awarding planting XP.
- Day-labelled crops in classic profile use 23 real hours per day, so 1d=82,800s, 2d=165,600s, 3d=248,400s. Hour-labelled crops use literal hours. Label both when ambiguity matters (e.g. `1 day (23h)`). Animal/tree days default 24 hours (R until historical values verified).
- Crop progress `clamp((now-plantedAt)/growSeconds,0,1)`; stage seeded <0.15, early <0.40, mid <0.75, late <1, ripe >=1, withered overrides. Four growing sprites plus mature and withered if art supports; thresholds R.

```ts
function cropState(p: PlantedPlot, serverNowMs: number) {
  if (serverNowMs >= p.witherAtMs) return 'WITHERED';
  if (serverNowMs >= p.readyAtMs) return 'RIPE';
  return 'GROWING';
}
```

The client interpolates a server time offset for presentation only. The server recomputes eligibility inside transactions. If the client predicted ripe but server says growing, return authoritative state and retry only on new player intent. Reload after days must correctly display withering with no background job dependence.

### 7.3 Initial seed catalog

H values supported by contemporary guides [S4,S5,S13]; rows without corroborated details use R where indicated. All coins integer. Grow hours are executable baseline; XP excludes the +1 plow XP. `net = harvest - seed - 15`. For catalog changes preserve revision on existing crops.

| Seed ID | Level | Seed cost | Harvest coins | Hours | Seed XP | Net | Status |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| strawberry | 1 | 10 | 35 | 4 | 1 | 10 | H |
| eggplant | 1 | 25 | 88 | 46 | 2 | 48 | H |
| wheat | 1 | 35 | 115 | 69 | 2 | 65 | H |
| soybean | 1 | 15 | 63 | 23 | 2 | 33 | H |
| squash | 4 | 40 | 121 | 46 | 2 | 66 | H |
| pumpkin | 5 | 30 | 68 | 8 | 1 | 23 | H |
| artichoke | 6 | 70 | 204 | 92 | 2 | 119 | H |
| rice | 7 | 45 | 96 | 12 | 1 | 36 | H |
| raspberry | 8 | 20 | 46 | 2 | 0 | 11 | H |
| cotton | 9 | 75 | 207 | 69 | 2 | 117 | H |
| pepper | 12 | 70 | 162 | 23 | 2 | 77 | H |
| blueberry | 17 | 50 | 91 | 4 | 1 | 26 | H |
| tomato | 20 | 100 | 173 | 8 | 1 | 58 | H |
| sunflower | 25 | 135 | 315 | 23 | 2 | 165 | H |
| grape | 30 | 85 | 270 | 23 | 2 | 170 | R/V price & level |
| peas | 32 | 190 | 381 | 23 | 3 | 176 | R/V price & level |

Additional classic crops to implement before classic-depth release: bell pepper, aloe vera, pineapple, watermelon, potato, carrot, coffee, corn, cabbage, blackberry, red wheat, sugar cane, onion, broccoli, asparagus, green tea, flowers (tulip, daffodil, lavender, rose, lily). Verify dated unlocks, seed costs, returns and timings before labeling any H. Maintain data-driven catalog and asset coverage; no hardcoded crop-specific game logic. `R/V` rows are provisional balancing fixtures even when net/hour matches historical tables. Target at least 35 seed definitions by classic-depth release.

### 7.4 Crop batching and mastery

A normal action affects one plot. Vehicles are the only baseline area tool. A plot harvest increments its crop's mastery only on successful commit; one mastery point per successful plot (R baseline). No increment for merely planting, withering, deleting, retries or helping another farm. Fertilized crops receive configured XP on owner harvest; do not change maturity unless a specific historical feature later requires it.

Economy example: 100 strawberries cost 2,500 coins for plow + seeds, return 3,500, profit 1,000, +200 XP from plow + planting; if 20 wither, return only 2,800, profit 300. Test this exact example.

## 8. Trees, animals and recurring production

### 8.1 Shared mechanics

Buy/place or claim from inventory. On placement start production timer. `readyAt = lastCollectedAt + interval`, with placement treated as first cycle. Once ready, stay ready indefinitely. No offline stockpile of multiple cycles, no food/water inputs, no death, no forced sale. On collection award configured coins, display named product (e.g. milk), restart timer from transaction timestamp, and emit collection event. Moving does not reset timer. Store/retrieve retains original readiness timestamp (R). Animals and trees are not crops and must not use the withering logic. Product names are flavor/reward feedback for foundation, not required inventory items.

The following is a dated-guide-based starter dataset [S13], not an assertion that all values remained unchanged. Day lengths for recurring items default to 24 hours; validate against dated evidence. Footprints, missing XP and gift-only policy are R. `gift` means no coin purchase in this profile; a legitimate gift/adoption source must exist before enabling the item.

| Animal | Level / source | Coins | Product | Return | Interval | Purchase XP | Fine cells |
|---|---|---:|---|---:|---:|---:|---|
| cow | 1 | 300 | milk | 6 | 24h | 3 | 2×2 |
| chicken | 4 | 400 | eggs | 8 | 24h | 5 | 1×1 |
| sheep | 7 | 700 | wool | 28 | 72h | 7 | 2×2 |
| pig | gift at 10 | — | truffles | 30 | 48h | 0 | 2×2 |
| duck | gift at 15 | — | feathers | 45 | 48h | 0 | 1×1 |
| goat | gift at 18 | — | milk | 54 | 48h | 0 | 2×2 |
| horse | gift at 21 | — | horsehair | 84 | 72h | 0 | 2×2 |
| brown cow | adoption | — | chocolate milk | 12 | 24h | 0 | 2×2 |
| black sheep | adoption | — | black wool | 56 | 72h | 0 | 2×2 |

| Tree | Level / source | Coins | Return | Interval | Purchase XP | Fine cells |
|---|---|---:|---:|---:|---:|---|
| cherry | 1 | 225 | 18 | 48h | 5 | 1×1 |
| apple | 1 | 325 | 28 | 72h | 5 | 1×1 |
| orange | 1 | 425 | 40 | 96h | 5 | 1×1 |
| plum | 2 | 350 | 30 | 72h | 5 | 1×1 |
| peach | 4 | 500 | 47 | 96h | 5 | 1×1 |
| lemon | 7 | 475 | 41 | 72h | 5 | 1×1 |
| lime | 10 | 750 | 75 | 120h | 7 | 1×1 |
| banana | gift at 14 | — | 56 | 72h | 0 | 1×1 |
| date | 20 | 800 | 69 | 72h | 8 (R) | 1×1 |

Keep animals small relative to crops. Allow dense arrangements and pens without requiring fences to retain animals. Fences are visual/occupancy objects, not animal AI constraints. Each collection credits only once even if two browser tabs interact. No passive background money credit; reward only after user action. Test leaving a tree ready for 10 days then harvesting once, not several times.

### 8.2 Animal housing and orchards (L)

Housing buildings occupy fine cells and contain individually owned animals/trees, not copies. Define accepted species/tags, max capacity, construction requirements and collection cadence in catalog. Proposed baseline (R/V): chicken coop capacity 20 chickens, dairy barn 20 cows, stable 20 horses, orchard 20 trees. Do not claim historical exact capacities without a dated source.

- Moving an item in: validate ownership, species, capacity; remove world occupancy; retain identity and timer. Moving out: choose free footprint; no re-purchase or duplication.
- Collection: collect all eligible occupants in one atomic command, total their yields, restart timers only for collected items. Housing status shows ready count; ordinary cooldown rules remain intact. This is an explicit reconstruction of consolidated collection, not verified original shared-timer semantics.
- Sell/store a nonempty building: require emptying first; never silently delete contained animals.
- Expand building by consuming documented materials; no unlimited stacking or capacity exploits.
- Later classic breeding: optional eligible housing harvest may generate a rare adoption feed offer using a server probability and bounded supply; no complex genetics system in the core release. Add mystery eggs and tree seedlings as catalog-configured event rewards; use free-earned rewards only, no paid random boxes.

## 9. Buildings, storage and decoration

### 9.1 Catalog baseline (R unless specified)

| ID | Level | Price coins | Footprint fine cells | Purpose |
|---|---:|---:|---|---|
| hay_bale | 1 | 100 | 1×1 | decoration; +5 XP |
| fence_straight | 1 | 100 | 1×1 | independently rotatable section |
| fence_corner | 1 | 100 | 1×1 | fence corner |
| gate | 1 | 250 | 2×1 | visual entrance |
| dirt_path | 1 | 25 | 1×1 | walkable decoration, not crop-compatible |
| flower_bed | 2 | 300 | 2×2 | decoration |
| barrel | 3 | 150 | 1×1 | decoration |
| tent | 4 | 1,000 | 3×3 | decoration |
| scarecrow | 5 | 500 | 1×1 | decoration, no magic buffs |
| well | 7 | 2,000 | 2×2 | decoration, no irrigation in foundation |
| farmhouse | 8 | 15,000 | 6×6 | visual identity |
| barn | 1 | 40,000 | 8×6 | decorative barn |
| storage_shed | 10 | 5,000 | 4×4 | 20 storage slots |
| pond | 12 | 5,000 | 4×4 | decorative water |
| silo | 13 | 10,000 | 3×3 | decoration |
| windmill | 15 | 100,000 | 5×5 | decoration |
| mansion | 25 | 500,000 | 10×8 | aspirational cosmetic |
| chicken_coop | 4 | 5,000 | 5×3 | chicken housing (L) |
| dairy_barn | 10 | 10,000 | 6×5 | cow housing (L) |
| stable | 12 | 20,000 | 6×5 | horse housing (L) |
| orchard | 10 | 10,000 | 5×5 | tree housing (L) |

The table is a practical initial catalog, not an original market dump. Add white, wood and colored fences, several hay colors, flowerbeds, garden paths, benches, seasonal trees and at least four building silhouettes. Aim for ≥40 decorations by classic-depth release. Require original icon plus world art for every sellable definition.

### 9.2 Placement and editing

All items have rectangular or explicit footprint masks, allowed orientations, layers and walkability. Default no overlapping physical objects; pathways occupy cells but are traversable. Do not allow placing crops through paths. Only explicitly approved decorative overlays may share cells. A moved object retains identity, timer, upgrades and contents. Rotation changes footprint and orientation but not underlying identity. Failed move/rotate leaves original untouched. Move and store are free. Delete requires confirmation; no refund for plots. Sell placed/stored items using catalog-defined refund, with a provisional default of 5% of coin purchase (floor, may be zero), no cash refund, and explicit sell prices for gift items. Display resale before commit. Prevent buying/selling for profit unless intentional historical behavior is documented; achievement rewards are not repeatable.

### 9.3 Inventory and storage

Separate gift inbox from owned inventory, materials, consumables and placed entities. Accept gift to gift box without silently placing. Gift box initial 30 item slots (R based on historical guide); count instances or stack units by explicit category. Storage building grants 20 slots (R), expandable via catalog. Stored item preserves ID, original definition revision and state; no XP on repeated placement. Stack only fungible identical consumables/materials. No delete of unique items on inventory full; leave pending gift or return capacity error. Placing existing item and removing its inventory record occur atomically. Storage capacities are account/farm scoped in schema and cannot be bypassed by moving a building. Selling the last capacity provider requires contents fit remaining capacity.

### 9.4 Construction projects (L)

Purchase foundation at eligible level and free footprint. Example coop project: foundation purchase, 5 boards, 5 nails, 5 bricks (R). Contributors gift materials via direct requests. Building state `FOUNDATION → COMPLETE`, optional upgrades separate. Partial material contributions persisted. Complete only when all requirements met; consume once, award configured XP once, unlock function. Material requests expire after 72h (R); no duplicated request rewards or paid-only requirement. Moving unfinished building is allowed if footprint fits; cancel/sell requires confirmation.

## 10. Economy, leveling and land expansion

### 10.1 Currency model

Coins are integer ordinary currency. Cash is integer premium currency (a generic public name, not Zynga branded). Cash begins at 5; optional +1 per new level (R/V, classic-feeling). No real-money checkout by default. Cash items must be optional or provide alternate earned routes; no requirement to connect payment provider or buy tokens. Use atomic ledger for all currency mutations and immutable reward events. Include fuel as an integer resource, not a third purchased currency by default.

Sources: harvests, recurring production, item sales, achievement milestones, neighbor assistance, daily bonus, event rewards. Sinks: plowing, seeds, items, expansions, housing, consumables and construction. Starting XP grants are explicit. Purchase XP data-driven; default `floor(coinPrice/100)` for ordinary objects, at least 0; overrides such as hay bales and livestock. No award for moving, storing or retrieving. Sell values are explicit per item. Do not add economic inflation mechanisms or global dynamic prices to core release.

### 10.2 Level curve

Use cumulative threshold lookup, not a hand-coded condition per level. Dated guide thresholds [S13] for levels 1–20, subject to historical version differences:

| Level | Total XP | Level | Total XP |
|---:|---:|---:|---:|
| 1 | 0 | 11 | 2,300 |
| 2 | 30 | 12 | 2,800 |
| 3 | 60 | 13 | 3,300 |
| 4 | 90 | 14 | 3,900 |
| 5 | 200 | 15 | 4,500 |
| 6 | 350 | 16 | 5,500 |
| 7 | 550 | 17 | 6,500 |
| 8 | 800 | 18 | 7,500 |
| 9 | 1,300 | 19 | 8,500 |
| 10 | 1,800 | 20 | 9,500 |

For levels 21–70 (R fallback) use `threshold[L] = threshold[L-1] + 1000 + 100*(L-20)`; use verified historical data instead when available. Initial cap 70, expandable by data; XP continues accumulating at cap. Award each crossed level exactly once; a multi-level purchase grants all applicable configured rewards and unlocks. Prevent integer overflow with bigint database values and safe JSON string handling for large values. XP never decreases. At level 10 unlock mastery; level 5 enable fertilizing; vehicles default level 12 (R). Early game must not require more XP than attainable from normal crop cycles.

### 10.3 Expansions

Expansion sizes expressed in crop-plot dimensions. Buildable fine-grid side = 4 × dimension. Append new rows/columns without moving items; preserve camera point on successful purchase. No clearing requirement. Historical 14×14 gate [S3]; subsequent costs/requirements below are proposed where not independently verified [S14]. Preserve the classic social-or-cash route rather than auto-unlocking land on level-up.

| Size | Plot capacity | Coins | Accepted neighbors | Alternative cash | Status |
|---|---:|---:|---:|---:|---|
| 12×12 | 144 | free | 0 | — | H |
| 14×14 | 196 | 10,000 | 8 | 20 | H |
| 16×16 | 256 | 25,000 | 10 | 20 | R/V |
| 18×18 | 324 | 50,000 | 13 | 20 | R/V |
| 20×20 | 400 | 75,000 | 16 | 20 | R/V |
| 22×22 | 484 | 250,000 | 20 | 20 | R/V |
| 24×24 | 576 | 500,000 | 24 | 20 | R/V |
| 26×26 | 676 | 1,000,000 | 28 | 30 | R/V, L |
| 28×28 | 784 | 2,000,000 | 32 | 40 | R/V, L |

Must buy in order; server checks next tier, correct price, funds and distinct accepted nonblocked neighbors. Do not consume neighbors. Buying with cash bypasses neighbor gate, not previous tier. In private/single-player development provide a seeded neighbor fixture or optional `solo_expansion` profile that waives social gates; production classic profile retains gates by default. Document solo profile as deviation, not a historical claim. Players who lack neighbors must have an earnable cash route; do not force invitations or payment.

### 10.4 Balance simulation and economy safety

Provide `pnpm sim:economy` with deterministic scenarios: 1 login/day, 2/day, active berry grower, livestock collector, 20% missed harvests, no neighbors, and decorate-heavy. Simulate days 1–30 and 1–90; output CSV of balance, XP, planted count, unlocked items, wither losses, expansion eligibility and asset ownership. Include constraints of available capital and space; do not assume all plots filled immediately. Check that normal players can recover from zero coins via small daily grant (R: 100 coins when eligible once per UTC day), neighbor help or recurring production. Do not create infinite claim loops. Report dominant strategies and actual bottlenecks; preserve documented historical imbalances unless they create duplication, fraud or unplayable progression.

## 11. Vehicles and fuel

Classic vehicle progression reduces per-field click count, not real-time growth [S9]. Purchase and place vehicle on farm; owning one enables toolbar action. Vehicle ownership and tank persist. No requirement to physically drive across every target when using tool; play short local animation. Proposed prices, unlock and fuel recharge R/V except the basic 2×2/fuel-per-plot behavior and historically described combine.

| Tool | Unlock | Cost | Area | Action |
|---|---:|---:|---|---|
| tractor | 12 | 5,000 | 2×2 plots | plow |
| seeder | 12 | 5,000 | 2×2 plots | plant selected seed |
| harvester | 12 | 5,000 | 2×2 plots | harvest ripe |
| combine | 31 | 500,000 | 2×2 plots | harvest, plow, reseed |

Vehicles cost one fuel per successfully processed plot for a single action. R combine: one fuel per successfully completed full cycle per plot; verify historical combine fuel separately. Standard 15-coin plow and seed price still apply; normal XP and yield rules retained. Default tank capacity 150 plot actions and free initial fill on first vehicle purchase (R), recharge 1 unit every 5 minutes up to capacity, refill items +25/+50/+150; extra cans stored as items rather than tank overflow. Store `fuelUpdatedAt`, current amount, fractional recharge remainder or compute using elapsed seconds; persist derived state at mutation. Never grant unlimited refill by buying/selling vehicles. Fuel costs and free recharge are config. Upgrades (L) allow 3×3, then 4×3 and 4×4 footprints subject to verified era; do not change single action semantics.

Vehicle batch rules: deterministic row-major order; inspect each plot; skip invalid/ineligible/out-of-bounds, then stop or skip when insufficient funds/fuel (R: stop at first eligible plot that cannot be afforded). No charge for skipped plots. Commit eligible prefix as one transaction and return per-target results. Combine only targets ripe plots and requires selected unlocked seed; harvest value is available to pay same-plot plow/seed, but complete each plot atomically or skip without any change. Use one command idempotency key for the entire batch. Never perform three separate client requests for combine. Limit batch size to maximum allowed vehicle footprint (16 plots baseline). Show estimated/actual totals and skipped count.

## 12. Mastery, ribbons and collections

### 12.1 Mastery

Unlock at level 10 [S8]. Crop-specific cumulative successful harvest count; three tiers. Default R thresholds by growth cadence: ≤4h: 500/1,500/3,000 cumulative; 5–12h: 300/900/1,800; 13–24h: 200/600/1,200; >24h: 100/300/600. Replace with dated per-crop values where verified, never reinterpret existing player counters silently. R rewards tiers 1/2/3: 500/1,000/2,000 coins and 25/50/100 XP; final tier additionally awards a placeable crop mastery sign, and a 10% chance for +1 XP on subsequent harvest (server-configured, no paid random rewards). Stars in seed market, per-crop progress in mastery window, optional share event. No mastery before unlock (R). A threshold crossed by batch grants reward once; unique key `(user, crop, tier)`.

### 12.2 Ribbons

Four recognizable tiers: yellow, white, red, blue (H classic system; use original ribbon artwork). R initial criteria and rewards below. Counters derived from committed events, not client. Distinguish lifetime actions, current owned items and unique neighbors. Once awarded, never revoke; selling does not permit re-earning. Reward grant and achievement update in same action transaction or reliable idempotent outbox consumer.

| ID | Counter | Tier thresholds (R) |
|---|---|---|
| crops_harvested | successful harvests | 100/500/2,500/10,000 |
| coins_earned | eligible gameplay income | 1k/10k/100k/1m |
| coins_spent | eligible market expenses | 1k/10k/100k/1m |
| trees_harvested | collections | 25/100/500/2,000 |
| animal_collections | collections | 25/100/500/2,000 |
| buildings_owned | distinct current building instances | 2/5/10/25 |
| decorations_owned | current decoration instances | 10/30/100/250 |
| neighbors | distinct accepted neighbors | 5/10/20/40 |
| neighbor_help | completed eligible help visits | 10/50/200/500 |
| gift_variety | distinct gift definition IDs accepted | 3/7/14/21 |

R default tier rewards 1,000/2,500/5,000/10,000 coins plus 50/100/500/1,000 XP; tune by historical evidence and prevent recursive rewards (exclude achievement rewards from income counters). Reward events may unlock levels but must not trigger infinite award chains. Stats window shows all ribbons, counters, thresholds, earned date. Notifications queued so multiple awards do not block farming.

### 12.3 Collections (L)

Classic 2010 collection mechanic [S15]: certain actions have chance of collectible drop. Define themed collection (e.g. farm tools, gardening, dairy) with six distinct item IDs, drop action/type and per-item probability. R default 1% chance of a drop per eligible action, weighted common/uncommon/rare. Trade in one of each for deterministic coins/XP or fuel, consume exact units transactionally. Can repeat a completed set if owned items sufficient. Offer duplicate gifting via explicit friend opt-in. Randomness server-generated and persisted; unique event outcome so retries cannot reroll. Display collection slots and duplicates; no paid collection rolls.

## 13. Neighbors and asynchronous multiplayer

### 13.1 Accounts, friendships and visits

Independent persistent farms; not a shared MMO map. Users can find a friend by handle, send/accept/decline invite, remove/block neighbor. Undirected unique neighbor pair stored as canonical sorted IDs; pending sender/recipient retained. Accepted relationships only count toward expansion. No public email exposure. Search exact/limited partial handle with rate limits; no account enumeration by sensitive information. Built-in share link MAY be generated on explicit action; never automatically post externally.

Neighbor strip shows accepted neighbors with display name, level, avatar and availability of help. Visit renders authorized target farm state in read-only world mode; visiting player remains signed in as themselves, never receives owner editing commands. Return-home button prominent. When visit begins, load snapshot and revision; owner concurrent actions may invalidate help targets, so revalidate on server. Private/blocked farms not accessible. A public viewing profile (MAY) must never imply help or write permission.

### 13.2 Helping

At level 5 unlock crop fertilizing (H [S8,S11]). R: each visitor may help up to five eligible growing/ripe unfertilized crops per target per UTC day; each help yields +4 coins and +1 XP to helper; owner receives +1 XP when subsequently harvesting fertilized crop. Thus full visit yields up to 20 coins and 5 XP, consistent with a contemporary guide's visit-level reward [S13]. Persist `(helper, owner, day, targetPlot)` and per-visit quota; reject self-help, non-neighbor, duplicate or already-fertilized plot. Fertilization doesn't reset grow time. Allow other classic help categories via feature flags (weed cleanup, animal care, unwither) only after rules are documented; no permission to harvest owner crops, sell, move or spend owner funds. Visits are usable when owner offline. Optional daily help bonus only if defined; no double reward.

### 13.3 Gifts and requests

Free gifts catalog distinct from buy catalog, level-gated by sender. R limit 1 gift per recipient per UTC day, 20 distinct recipients/day; no coin charge to send free gift. Sender chooses gift and friend, confirm; recipient sees gift inbox. Accept once, credit exactly one item, optionally place later; decline/expire no reward. R expiry 7 days for ordinary gifts, no auto-send or spam. Gift-only species must be reachable at their configured sender unlock. Material requests let recipient send requested resource subject to same quota. Gifts use unique IDs and state `PENDING/ACCEPTED/DECLINED/EXPIRED`. Atomic state transitions enforce exactly-once delivery. Blocking prevents new interactions and hides outstanding requests (define pending cleanup policy). No transfer of premium currency or unlimited coins.

### 13.4 Social feed and adoption

Internal feed replaces Facebook news-feed mechanics without external API dependency. Event types: level up, mastery sign, ribbon, rare animal sighting, shareable bonus, construction request. Explicit share action for optional announcements; system-generated inbox messages only for direct transactions. R feed bonus example: 100 coins, claim limit 5 distinct neighbors, expiration 48h; actor cannot claim own, one claim per user/event. Adoption example: eligible event creates one rare animal offer with limited claims; claimant must be accepted neighbor, inventory room or pending claim slot; reward gift box, not direct placement. Race first valid claimant wins where supply=1. Owner event source cannot be repeatedly triggered by reload. Store feed and reward definitions separately, server computes visibility and claim eligibility.

### 13.5 Co-op farming (L)

A player creates crop-specific job from template (e.g. harvest 100 pumpkins), invites accepted neighbors, chooses start, everyone joins voluntarily. R max team 5, deadline 48h, medals gold ≤24h, silver ≤36h, bronze ≤48h, reward per eligible participant. Count only successful harvests of matching crop planted after job start (R). Each participant may have one active job; each harvest contributes at most once. Job membership freezes on start, no late join unless explicitly enabled, no host ability to steal reward. Completion time server-calculated; grant one reward per contributing member, event-driven settlement and idempotent claims. Expired job retained as history. Do not require simultaneous online presence.

## 14. Advanced crafting and live content (L)

### 14.1 Bushels and crafting

Later 2010-style system, not required for foundation. Crop harvest may yield a bushel (R: 10% chance); ordinary coin revenue unchanged. Market stall displays owned spare bushels, visitors claim limited quantities (R: max 3 per neighbor per day), owner is not charged coins. Use separate inventory namespace; no auction house. Crafting building recipes consume ingredients at start, take real-world time, grant finished good on collect. Initial recipe examples R: bakery bread 3 wheat + 1 soybean bushel → 6h; winery fruit drink 3 grapes + 1 strawberry → 8h; wellness workshop herbal soap 2 aloe + 2 lavender → 8h. Each building starts with one slot, configurable upgrades add slots. Recipe XP/mastery per successful collect. Finished goods may convert to fuel or sell at defined value; no automatic production chains and no mandatory crafting for simple harvests. Recipes, slots, reward conversion and bushel expiry documented per profile. No double collect, no negative ingredients; persist job state. Later additions require explicit scope approval.

### 14.2 Events and limited editions

Catalog entries have `availableFrom`, `availableUntil`, visibility, source, season theme and release ID. Event end hides/disables new purchases but does not delete placed/stored items, invalidate growing crops or stop recurring production. Default holidays cosmetic only (autumn pumpkins, winter trees, spring flowers, festive fences). Avoid daily forced tasks and artificial notification pressure. No time-exclusive purchases until account integrity and calendar tests pass. All event times UTC with local display. Admin publishes versioned content, can preview/test, cannot accidentally mass-delete farms.

---

## 15. Technical architecture

### 15.1 Proposed technology choices (R)

Desktop-first browser application, installable PWA optional. TypeScript throughout. Phaser 3 for 2D WebGL/Canvas rendering, React for DOM HUD/dialogs, Vite for client, Node.js + Fastify HTTP API, PostgreSQL database, typed schema validation (Zod or equivalent), SQL migrations via Drizzle or equivalent. Use current compatible stable versions pinned in lockfile after checking documentation; no guessed future version pins. Native free PostgreSQL on Windows is the default; optional containerized PostgreSQL through an already installed eligible free runtime (e.g., Podman or Docker Desktop only if its license terms permit the user’s use). No mandatory Docker Desktop subscription. Optional Redis only if profiling shows need. No Unity/Unreal or true 3D runtime. Authentication via established secure provider or standard session/OIDC library, not custom password crypto. Use a secure locally hosted session/auth library for real multi-account tests; no required paid identity, email/SMS, payment or AI service. An invitation code and administrator-mediated recovery can support an initial controlled beta without paid transactional email. Do not expose a development bypass publicly. Public hosting is optional and governed by §19.1.

```mermaid
flowchart TB
  A[React HUD and dialogs] <-->|typed view state| B[Phaser world and input]
  A --> C[Client command queue and cache]
  B --> C
  C <-->|HTTPS JSON| D[Fastify API]
  D --> E[Domain services: farm/economy/social]
  E --> F[(PostgreSQL)]
  E --> G[Transactional outbox]
  G --> H[Background worker: feed and aggregate tasks]
  I[Versioned catalog and original asset atlas] --> A
  I --> D
```

One server-authoritative domain layer, one database. Modular monolith first; avoid premature microservices, WebSockets, distributed ticking, or separate service per resource. Core crop readiness computed from timestamps on demand. Background worker handles noncritical asynchronous feed projections/cleanup, not core crop time. Polling or lightweight invalidation for neighbor inbox; no continuous simulation of other players. Do not store authoritative balances in Redux/localStorage.

### 15.2 Client architecture

- `FarmScene`: rendering, layers, camera, hit testing, actor visual movement, hover highlights; does not mutate authoritative state directly.
- `SpatialIndex`: map of fine cells to object IDs, crop anchors, occupancy masks, visible chunks; rebuild from snapshot and apply authoritative deltas.
- `TimeSync`: server offset estimate and monotonic elapsed presentation timer; resync on focus/reconnect, cap implausible changes; server is truth.
- `CommandQueue`: pending intents, idempotency keys, predicted overlays and serialized writes per farm; rollback on rejection, reconcile on revision gap.
- `FarmStore`: normalized authoritative entities plus pending overlays, versioned catalog; React selectors for HUD and dialogs.
- `AssetManager`: atlas loading, fallback development marker, context-loss recovery, manifest validation. Release missing assets fail build.
- `UI`: React modal focus management, tooltip, market, tools, neighbors, inbox, progression. Phaser input disabled when modal intercepts events.

Optimistic rendering may show queued work/temporary highlights and estimated currency, but only server response commits balance and entities. Do not predict random rewards. Pending overlay is separate from base state, so rejected action restores consistent view. On revision mismatch fetch snapshot, re-evaluate queued intents; do not blindly replay destructive actions. On network loss retry same `actionId` only after reconnection. Use stable object IDs and server revision ordering.

### 15.3 Actor movement

Farmer visual movement uses A* or bounded grid pathfinding over walkable fine cells; allow stepping on designated paths and open land, not through buildings. Choose adjacent valid work point. Full-field farms can leave no walkable route; never deadlock farming: if path unavailable, execute valid action with short in-place animation (R). Avatar position is cosmetic and does not control server eligibility; users cannot exploit movement to bypass economics. Queue animation asynchronously; actual operation result is authoritative. Respect reduced motion and allow quick completion of animations without skipping server validation.

## 16. Data model and persistence

### 16.1 Schema blueprint

Use UUID primary keys, `timestamptz`, integer quantities, constraints, foreign keys and transactional updates. All account-owned records tenant scoped. Migrations checked in. Define enum/check constraints and avoid unvalidated JSON for economy-critical fields. JSONB permitted for versioned catalog metadata and response snapshots. IDs are immutable.

| Table | Important fields / constraints |
|---|---|
| users | id, auth_subject unique, normalized_handle unique, display_name, created_at, disabled_at, privacy |
| player_state | user_id PK, coins bigint ≥0, cash bigint ≥0, xp bigint ≥0, level, fuel_units ≥0, fuel_updated_at, fuel_remainder_seconds, revision |
| farms | id, owner_id, farm_type, dimension_plots, name, revision, created_at; unique(owner_id, farm_type) |
| catalog_versions | id, version, effective_at, checksum, published_at |
| item_definitions | definition_id, revision, category, name, level_req, currency, price, sell_price, purchase_xp, footprint, asset_key, rotation_options, enabled, availability; composite PK |
| crop_definitions | definition_id/revision FK, grow_seconds, seed_xp, harvest_coins, mastery_thresholds, wither_profile |
| producer_definitions | definition_id/revision FK, interval_seconds, yield_coins, product_label, housing_tags |
| plots | id, farm_id, x, y, lifecycle, crop_id/revision nullable, planted_at, ready_at, warning_at, wither_at, fertilized, version; unique(farm_id,x,y), anchor alignment |
| owned_objects | id, owner_id, definition_id/revision, location enum WORLD/STORAGE/GIFT_BOX/HOUSING, farm_id nullable, x/y nullable, rotation, parent_object_id nullable, ready_at nullable, status, version; location consistency checks |
| occupied_cells | farm_id, x, y, occupant_type, occupant_id; PK(farm_id,x,y) for blocking occupancy |
| inventory_stacks | owner_id, item_id/revision, namespace, quantity ≥0; unique composite |
| construction_projects | object_id PK, stage, requirements_version, completed_at |
| construction_materials | project_id, material_id, required, contributed; contributed ≤ required |
| vehicle_ownership | object_id PK, vehicle_type, upgrade_level |
| mastery_progress | owner_id, crop_id, harvest_count, highest_tier; composite PK |
| achievements | owner_id, achievement_id, counter, highest_tier, updated_at |
| awarded_milestones | owner_id, track_type, track_id, tier, awarded_at; unique(owner,track_type,track_id,tier) |
| player_stats | owner_id PK, lifetime_plows, harvests, animal_collects, tree_collects, eligible_earned, eligible_spent, help_count, other aggregates |
| economy_ledger | id, user_id, action_id, line_no, resource, delta, balance_after, reason, entity_id, created_at; unique(user,action,line_no) |
| action_receipts | actor_id, action_id, payload_hash, outcome, response_json, created_at; composite PK |
| neighbors | low_id, high_id, requested_by, status, timestamps; low_id < high_id, unique pair |
| blocks | blocker_id, blocked_id, created_at; unique pair, no self |
| help_usage | helper_id, target_farm_id, utc_day, target_plot_id, action_id, created_at; unique target/day/helper |
| gifts | id, sender_id, recipient_id, item_id/revision, quantity, state, created_at, expires_at, accepted_at |
| material_requests | id, requester_id, project_id, material_id, expires_at, state |
| feed_events | id, actor_id, event_type, visibility, payload, reward_spec, remaining_claims, expires_at, source_event_id |
| feed_claims | event_id, claimant_id, claim_action_id, claimed_at; PK(event_id,claimant_id) |
| collections | owner_id, collectible_id, quantity ≥0; composite PK |
| coop_jobs | id, host_id, template_revision, state, start_at, deadline_at, target_count, completed_at |
| coop_members | job_id, user_id, progress, reward_claimed_at; unique(job,user) |
| coop_contributions | job_id, harvest_event_id, member_id; unique(job,harvest_event_id) |
| crafting_jobs | id, owner_id, building_id, recipe_revision, slot_no, start_at, ready_at, state; unique active slot |
| daily_claims | user_id, claim_type, utc_day; unique composite |
| outbox | id, event_type, aggregate_id, payload, created_at, processed_at, attempts |
| tutorial_progress | user_id PK, step, completed_at |
| audit_log | id, actor_id, action, target_id, reason, timestamp; administrative actions |

`plots` and world objects are distinct entities. Occupancy is materialized to prevent overlaps under concurrency; use FK-like application validation because occupant references two tables, or use a unified world entity table if it simplifies strict FKs. Updating plot/object and occupied cells occurs in one transaction. For an ordinary 4×4 crop insert 16 occupied cells; each cell has one blocking occupant. Paths occupy cells but are traversable for actor pathfinding. Fine-grid border is not buildable in baseline; persisted valid anchors `[0,dimension_plots*4)` and footprint fully inside. Object location transitions clear incompatible fields (e.g. stored item no x/y, housed item parent set). Do not store a second mutable copy in inventory.

### 16.2 Mutation transaction protocol

1. Authenticate actor and validate command schema/body size. Resolve server clock and catalog profile.
2. Open transaction, insert or lock `action_receipts` for `(actor_id, action_id)` with hash of canonical request; if previously committed return identical response; if hash differs return conflict. Durable uniqueness prevents replay across tabs and restarts.
3. Acquire locks in deterministic order: affected player rows sorted by ID, farm rows sorted by ID, relevant object/plot/relationship rows. Multi-user actions lock both accounts. Use row locks plus unique occupancy constraint; retry transient deadlock/serialization failures with bounded backoff. Validate state under lock.
4. Check actor permission, price, unlock, timer, footprint, capacity, quotas. Compute all changes and random outcomes on server. If deterministic failure, record rejection and commit receipt with no state changes. If transient DB failure roll back and do not finalize receipt.
5. Apply balances, objects, occupancy, counters and milestones, ledger lines and outbox; increment affected revisions. Persist response including server time and delta. Commit once. Publish nonessential side effects after commit via outbox.
6. Return server-authoritative response. Never award reward in a client callback or twice through worker retry.

To avoid storing huge receipts indefinitely, archive safely with durable deduplication keys; never allow an old ID to become replayable while account exists. Expected revision is a stale-state hint, not sole permission. Owner commands may reject conflicting revision and return current snapshot hint; independent commands can succeed if precise preconditions still valid. Clients must reconcile deltas with revisions. Do not use client-supplied price, XP, yield, time, owner ID as truth.

### 16.3 Catalog versioning

Store data in typed files such as `crops.json`, `animals.json`, `trees.json`, `decorations.json`, `buildings.json`, `vehicles.json`, `levels.json`, `expansions.json`, `mastery.json`, `ribbons.json`, `gifts.json`, `events.json`, `recipes.json`. Build-time validation checks required fields, unique stable IDs, monotonic thresholds, positive durations, valid footprints, unlocks, asset keys, source tags and referenced definitions. Import catalog through migrations/seeding; server publishes read-only public subset and hash. Existing planted crops retain price/reward/growth revision; placed items retain production definition revision unless explicitly migrated. Do not alter historical farm state implicitly on catalog reload.

---

## 17. Repository and development environment

```text
classic-farm/
  apps/
    web/src/{game,ui,state,api,assets,auth}/
    api/src/{routes,domain,db,security,workers}/
  packages/
    contracts/       # shared request/response schemas, IDs, error codes
    simulation/      # pure crop states, projection, economy calculations
    catalog/         # versioned data and validation
    test-fixtures/   # deterministic seed data and scenario farms
  assets/{source,export,catalog}/
  migrations/
  scripts/{seed,simulate,pack-assets,verify-catalog}/
  tests/{unit,integration,e2e,visual,load}/
  docs/{implementation-status.md,fidelity-log.md,asset-register.csv,architecture.md,dependency-register.md,cost-register.md}
  CLAUDE.md
  scripts/art/  # Blender bpy generators, atlas packing, validation
  docker-compose.yml
  .env.example
  pnpm-workspace.yaml
  package.json
  README.md
```

Root commands required: `pnpm install`, `pnpm db:check` (native PostgreSQL by default; optional `docker compose up -d db` if an eligible free container runtime is configured), `pnpm db:migrate`, `pnpm db:seed`, `pnpm dev`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:integration`, `pnpm test:e2e`, `pnpm test:visual`, `pnpm catalog:validate`, `pnpm sim:economy`, `pnpm build`. Document actual prerequisites and versions. Windows-friendly scripts, no Bash-only dev commands without alternative. `.env.example` lists variables without secrets. Seed two normal accounts and eight opt-in fixture neighbors in test/dev only. Local auth bypass only in explicit development environment with startup refusal in production. Run full CI-equivalent checks locally first. GitHub Actions is optional: enable only within verified included quotas and hard cost controls, or run a local/self-hosted runner for a trusted private repository. Never expose a self-hosted machine to untrusted pull-request code. Ensure no production DB access in test jobs. Add a Windows setup guide with free prerequisites, native database initialization, test database, optional container alternative, PowerShell commands and a one-command local development launch.

## 18. API contracts

REST JSON `/api/v1`, authenticated except session bootstrap, health and public catalog. Use stable versioned schemas and standard HTTP codes. GET snapshots include authoritative `serverNow`, revisions and catalog version. Large farms can use compressed responses and incremental `sinceRevision` delta; if unavailable request full snapshot. Unauthorized farm IDs return appropriate 403/404 without leaking private data.

| Method / route | Purpose |
|---|---|
| GET /session | current identity, settings, feature flags |
| GET /catalog | active market definitions and revisions |
| GET /me/state | balances, XP, fuel, farm IDs, tutorial |
| GET /farms/:id | authorized farm snapshot |
| POST /farms/:id/actions | plow, plant, harvest, place, move, rotate, sell, store, retrieve, collect, vehicle, expand, construction |
| GET /inventory | gift box, storage, consumables, material stacks |
| GET /progress | mastery, ribbons, stats |
| GET /neighbors | accepted/pending neighbors and help availability |
| GET /players?handle= | rate-limited handle search |
| POST /neighbors/actions | invite, accept, decline, remove, block |
| POST /farms/:id/help | authorized neighbor help |
| GET /gifts | received/sent pending gifts |
| POST /gifts/actions | send, accept, decline, request materials |
| GET /feed | visible events, paginated |
| POST /feed/:id/claim | claim bonus or adoption |
| POST /feed/share | explicit share of eligible event |
| POST /daily/claim | eligible daily grant |
| POST /coop/actions | create, invite, join, start, claim (L) |
| POST /crafting/actions | start/collect (L) |
| POST /collections/actions | redeem set (L) |

Example command (client sends intention, not economics):

```json
{
  "actionId": "b9b30fa1-4b40-4c28-a47e-588c45ac3844",
  "expectedFarmRevision": 41,
  "type": "PLANT",
  "payload": {"plotId": "plot-id", "seedId": "strawberry"}
}
```

Example response:

```json
{
  "actionId": "b9b30fa1-4b40-4c28-a47e-588c45ac3844",
  "ok": true,
  "serverNow": "2026-12-05T17:00:00Z",
  "farmRevision": 42,
  "playerRevision": 18,
  "balances": {"coins": "165", "cash": "5", "xp": "4", "level": 1},
  "delta": {
    "upsertPlots": [{"id":"plot-id","x":8,"y":8,"lifecycle":"PLANTED","cropId":"strawberry","readyAt":"2026-12-05T21:00:00Z","witherAt":"2026-12-06T02:00:00Z"}],
    "removePlotIds": [], "upsertObjects": [], "removeObjectIds": []
  },
  "rewards": {"coinsDelta":"-10","xpDelta":"1","milestones":[]}
}
```

Illustrative timestamps/balances only; actual response follows transaction state. `coinsDelta` signed string. A plot's full API record includes crop revision and planted timestamp. Use discriminated union for command types and delta payloads. Batch response includes ordered outcomes with `APPLIED/SKIPPED` and error per target. Error shape: `{ok:false, code:"INSUFFICIENT_COINS", message:"Not enough coins.", retryable:false, serverNow, farmRevision}`; codes include `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `BAD_INPUT`, `OUT_OF_BOUNDS`, `OCCUPIED`, `INVALID_STATE`, `NOT_READY`, `WITHERED`, `INSUFFICIENT_COINS`, `INSUFFICIENT_CASH`, `INSUFFICIENT_FUEL`, `LEVEL_LOCKED`, `NEIGHBOR_REQUIREMENT`, `CAPACITY_FULL`, `DAILY_LIMIT`, `ALREADY_CLAIMED`, `IDEMPOTENCY_CONFLICT`, `STALE_STATE`, `RATE_LIMITED`, `TEMPORARY_FAILURE`. For transient failures use 503 and same-id retry; do not retry semantic failure automatically. API exposes no arbitrary balance-set endpoint.

## 19. Security, privacy and operations

- HTTPS in production; secure HttpOnly session cookies, SameSite and CSRF protection for mutations, or carefully managed short-lived token scheme. Use standard auth provider, verify sessions server-side. Rate limit account search, invitations, gifts, claims, login and mutation commands. Restrict CORS and CSP. Validate inputs and sanitize user-visible display names; use parameterized SQL. No executable player HTML.
- Object-level authorization on every farm/item/action, not merely UI restriction. Never accept client owner ID, price, timestamp or RNG. Validate action IDs, payload shape, maximum batch size and content revision. Protect against cross-account edits, replay, concurrent claims, fabricated level and fuel.
- Admin roles least privilege; audited content releases, support adjustments and moderation. No arbitrary script execution or public debug routes. Require reason and ledger for any manual currency grant. Keep secrets outside repo. Logs redact tokens, email and sensitive fields.
- Users can block and report abusive handles or unsolicited invitations. No unrestricted public chat in foundation. Provide account deletion process and data export subject to applicable requirements. Collect minimum personal data. No forced external posting or notifications; opt-in reminders optional. If public audience includes children, obtain appropriate privacy/legal review before launch. No real-money random rewards.
- Nightly backups plus point-in-time recovery where available; periodically test restoration to staging. Monitor API latency/error rates, failed transactions, deadlocks, queue depth, DB storage, economy anomalies and auth failures. Structured logs include trace ID and action ID; no personal content dumps.
- Feature flags isolate classic-depth modules. Use rolling deployment with backwards-compatible migrations and rollback plan. Database is canonical; cache can be dropped/rebuilt. Economy recovery uses compensating ledger entries, never unaudited destructive edits.

### 19.1 Zero-cost deployment and operations

**Required local profile ($0 additional service cost):** Vite dev client and Fastify API on localhost; native PostgreSQL with durable local data directory, local assets served by Vite/API, server sessions, and two separate browser profiles. Production build serves the compiled client and API from one Fastify origin. For private home-network testing, explicitly enable LAN binding only on a trusted network; use firewall controls and never expose the DB or dev bypass. No public hosting, custom domain, credit card, paid email or always-on service needed. Local machine must be running for access, but crop timestamps remain correct after shutdown/restart. Document free `pg_dump` backups and `pg_restore` recovery; test restore into a separate database. Do not confuse a local playable multiplayer application with a public deployment.

**Optional small public beta ($0 if eligible free plans remain available):** deploy a single Fastify service serving the compiled client on Render's free web service and use a Supabase free hosted PostgreSQL database. Keep domain model, migrations and transaction logic unchanged. Use the provider URL, TLS, securely configured sessions, parameterized queries, rate limits, and environment-managed secrets. Confirm database connection/pool configuration and limits, auth, regional compatibility, and eligibility before deployment. Use the durable external database, never the host's ephemeral filesystem. No Render free PostgreSQL instance as permanent storage (verify expiration/retention). No paid background worker: process bounded outbox jobs on request or inside the existing API when awake; crop timers do not require continuous uptime. Never send artificial keepalive traffic to evade provider policies. If deployment cannot be done without paid enrollment, stay local. Static frontend hosting alone cannot provide authoritative multiplayer persistence.

Free hosting constraints verified against provider documentation on 2026-12-05: Render free web services spin down after 15 minutes without inbound traffic and may restart; Supabase free database allowance is 500 MB per project and low-activity projects can be paused after about a week. GitHub private-repository hosted CI is quota-limited. These limits are not a promise of future eligibility, free availability or production SLA. Verify at deployment. Enable no paid upgrades or overages; monitor usage and stop optional cloud operations before quota exhaustion. A budget of $0 does not promise an always-online, large public game. Keep a local fallback, backup/export, and user-visible maintenance/error state. No requirement to publish the repo or source code merely to obtain free CI. For initial public beta, test quota usage and report measured database bytes per player, API request volume, storage, and bandwidth. Require approval before public launch or any new billable dependency.

### 19.2 Free-tool reference register (tooling, not historical FarmVille evidence)

- Phaser license: https://phaser.io/download/license ; verify the selected Phaser 3 release's actual repository license.
- Blender license and output: https://www.blender.org/about/license/ ; documentation https://docs.blender.org/api/current/ .
- Kenney asset license guidance: https://kenney.nl/support ; OpenGameArt asset license guidance: https://opengameart.org/content/faq .
- Local PostgreSQL: https://www.postgresql.org/download/windows/ ; Node.js: https://nodejs.org/ ; Git: https://git-scm.com/ .
- Render free tier: https://render.com/docs/free ; Supabase pricing https://supabase.com/pricing and pausing https://supabase.com/docs/guides/platform/free-project-pausing .
- GitHub Actions billing: https://docs.github.com/en/actions/concepts/billing-and-usage ; Claude access and plan limits: https://claude.com/pricing .
- Reference links checked for relevant licensing/hosting constraints where available; verify exact installed versions, dependency licenses, current service terms and actual account quotas before use. No providers are preconfigured or required to be connected.

## 20. Performance and accessibility

Targets below are R acceptance budgets, benchmark on documented hardware and browser. Desktop Chrome/Edge/Firefox current supported release; Safari/iOS and Android touch smoke tests. 1280×720 desktop with integrated GPU and 4 GB RAM minimum test profile; midrange mobile test device. Test realistic 24×24 and 28×28 farms, densely packed small objects and large buildings.

| Metric | Target |
|---|---|
| Interactive desktop rendering | ≥55 FPS median while panning representative 24×24 farm |
| Mobile rendering | ≥30 FPS median on documented test device |
| Visual input feedback | <100 ms local selection/preview |
| Single command API latency | p95 <250 ms under 100 concurrent simulated users on documented staging |
| Farm snapshot | p95 <500 ms, compressed; no full asset downloads per visit |
| Initial interactive view | target <5 s on tested broadband, show loading progress |
| Client memory | target <300 MB desktop JS heap for stress farm; monitor texture memory separately |
| Stability | no unbounded memory growth after 20 neighbor visits and 30 min play |

Use atlas batching, viewport culling, dirty state updates, object pooling for effects, chunk spatial index, minimal React rerenders and only visible animation updates. Do not create DOM node per fine cell. Maintain derived timer update at 1 Hz for active tooltip and state boundaries, not React render for every crop every frame. Database indexes on farm entity lookup, occupancy, neighbors, gifts, receipts, ledger, feed and readiness where useful; use query plan measurement. Stress full 28×28 crop area with 784 plots and separately fine-cell-dense decorations, up to ~12,544 buildable fine cells. Load test actual server commands, not mock response times. Document achieved results vs goals.

Keyboard: Tab navigates controls, Enter activates, Escape cancels, plus/minus zoom, arrow/WASD pan optional, accessible modal focus trapping, screen-reader labels for balances and actions. Provide selected-object inspector and keyboard-navigable crop/producer list for non-pointer actions (R adaptation). Readiness communicated via icon/text, not color alone. Reduced motion, scalable text, volume controls. No flashing effects. Support browser zoom and viewport resizing without lost placement.

---
## 21. Test plan and acceptance matrix

Every test uses injected server time, isolated fixture accounts, deterministic catalog and seeded randomness. Never wait real hours in tests. Use actual database integration tests for transactional behavior and Playwright for browser workflows. Test IDs referenced in implementation status. Visual baselines must contain final original art at release, not placeholders. Tests should verify results rather than implementation-specific internal details.

| ID | Scenario | Required result |
|---|---|---|
| T01 | New account created twice via retry | One account farm, 200 coins, 5 cash, six plots |
| T02 | Project grid to screen and back for every cell | Correct inverse transform within numeric tolerance |
| T03 | Place 4×4 plot adjacent to existing plot | Success; no occupied-cell overlap |
| T04 | Place tree within occupied crop footprint | Rejected, no debit or entity |
| T05 | Plant unplowed or occupied crop | Rejected, no balance or XP change |
| T06 | Plow then plant strawberry | −25 coins, +2 XP; persisted times |
| T07 | Harvest 1 ms before ready | NOT_READY, no change |
| T08 | Harvest exactly ready timestamp | +35 coins, fallow, one harvest event |
| T09 | Harvest exactly wither timestamp | WITHERED, no coins |
| T10 | Reload after server clock advanced 10 h | Correct ripe/withered state without jobs |
| T11 | Change browser clock by a week | No premature harvest, recharge or claim |
| T12 | Two concurrent harvests on same plot | One credit only |
| T13 | Retry same action ID after lost response | Identical receipt, no duplicate mutation |
| T14 | Reuse action ID with different payload | IDEMPOTENCY_CONFLICT |
| T15 | Concurrent purchases with funds for one | Only one succeeds, balances nonnegative |
| T16 | 100 strawberry plots complete cycle | −2,500 cost, +3,500 return, +200 XP (excluding bonuses) |
| T17 | 20 of 100 strawberries wither | Base profit 300, exactly 80 harvests |
| T18 | Collect tree after 10 days ready | One yield, timer restarts, no accumulated extra yield |
| T19 | Move tree/animal during cooldown | Timer and entity ID unchanged |
| T20 | Move object onto collision then cancel | Original state unchanged |
| T21 | Rotate asymmetric building at border | Correct footprint, reject invalid rotation |
| T22 | Buy then cancel placement | No currency or XP change |
| T23 | Store/retrieve unique object | No duplication, preserved timer, no extra XP |
| T24 | Sell storage with excess inventory | Rejected without losing items |
| T25 | Level threshold crossed by several levels | Correct unlocks, each configured reward once |
| T26 | Buy first expansion with 7 neighbors | Rejected coin route; 8 permits if funds sufficient |
| T27 | Expand via cash | No neighbor requirement, correct cash charge |
| T28 | Expansion preserves every placed entity | Same IDs, coordinates, timers and balances except fee |
| T29 | Tractor 2×2 with 3 eligible plots | Exactly 3 plots processed, 3 fuel consumed |
| T30 | Vehicle insufficient fuel or coins mid-batch | Deterministic eligible prefix, no negative resources |
| T31 | Combine with insufficient same-plot net funds | No partial harvest/plow of failed plot |
| T32 | Fuel recharge over long offline interval | Capped, no overflow or repeated initial tank grant |
| T33 | Reach crop mastery tier in vehicle batch | Milestone and reward once, correct count |
| T34 | Sell and rebuy decoration after ribbon | No duplicate milestone grant |
| T35 | Visit neighbor, attempt owner mutation | Denied server-side even with forged request |
| T36 | Concurrent helpers on one crop | One fertilization flag and legitimate reward only |
| T37 | Repeat help beyond daily quota | Denied, no credit |
| T38 | Send, accept, retry gift | Exactly one item in recipient inventory |
| T39 | Two claimants race one rare animal | Only one success, supply never negative |
| T40 | Blocked former neighbor opens farm | No access to private farm or gift/help actions |
| T41 | Concurrent material contributions complete project | Exact consumption, complete/XP once |
| T42 | Housing full or wrong species | Reject, world entity remains unchanged |
| T43 | Collect housing with mixed ready states | Only ready occupants credited, identity preserved |
| T44 | Craft collect before/after timer | Reject early, grant exactly once when ready |
| T45 | Co-op harvest event delivered twice | One contribution, one reward per member |
| T46 | Event ends with crops still growing | No disappearance or timer/return mutation |
| T47 | Network loss during action and reload | State recovered from receipt and authoritative snapshot |
| T48 | Dense farm pan/zoom, neighbor visits | No clipping, depth regressions or unbounded memory growth |
| T49 | Keyboard/touch placement and modal dismissal | Functional, no accidental action on pan |
| T50 | Reconcile ledger vs balance over random operations | All deltas reconcile, no impossible state |
| T51 | Backup restoration to isolated environment | Farm, inventory, ledger and receipt data recover |
| T52 | Catalog price change after crop planted | Existing crop retains committed revision and payout |

Add property-based tests for projection, footprints, state boundaries, wallet invariants, inventory conservation and monotonic progression. Run random legal/illegal action sequences against real transaction layer. Test multi-user lock ordering with parallel gift/help/claim. Run axe/accessibility checks for DOM UI; manually test canvas inspector keyboard access. Do not accept passing mock tests as proof of server authority.

### Visual review checklist

- V01: green flat ground and clear brown furrows dominate the full-farm view.
- V02: plot and tree/animal scales are consistent; fine-cell placement permits dense clusters.
- V03: consistent isometric direction on every fence, building and crop; no 3D camera drift.
- V04: crop maturation readable without tooltip at medium zoom; withered crop distinct.
- V05: trees/animals retain recognizable silhouettes, ready indicator unobtrusive.
- V06: tall sprites sort correctly and hit test picks intended visible item.
- V07: top balances, bottom tools, neighbor strip and compact market recall classic layout without reusing original art.
- V08: screenshot-quality reference farm matches composition, not exact copyrighted pixels.
- V09: no placeholder icons, stretched art, harsh atlas seams or visible texture filtering bleed.
- V10: mobile adaptations preserve farm-centric experience and do not turn game into menu simulator.

## 22. Development sequence (dependency ordered)

Treat each milestone as a production-quality vertical slice. The sequence is implementation order, not time or cost estimate. Do not build broad features in parallel if foundation is untested. IDs are used for reporting and commits.

| Milestone | Build scope | Exit gate |
|---|---|---|
| M0 Foundations | Repo, local CI-equivalent checks, free dependency/cost registers, auth/dev fixtures, migrations, catalog validation, time provider, action receipt/ledger primitives | Windows local setup documented, tests green, transaction invariants tested, no paid dependencies |
| M1 Renderer | Isometric ground, fine grid, camera, picking, occupancy, depth, asset loader, HUD skeleton | Reference farm rendered with correct coordinates, §4.5.1 original-art proof, visual tests V01–V06 |
| M2 Playable farming | Account init, six starter plots, market seeds, plow/plant/wait/harvest/wither, tutorial, state persistence | T01–T17 pass; user can return after offline interval |
| M3 Owned estate | Trees/animals, market placement, movement, rotation, sell, storage, decorations, XP/levels | T18–T25 pass; 12+ crop types and coherent original art |
| M4 Progression | Expansions, neighbor gates, fuel, vehicles, mastery, ribbons, economy simulation | T26–T34 pass; no blockers reaching level 10 in sim; gates tested with fixtures |
| M5 Social | Real accounts, invite/accept, neighbor strip/visits, help, gifts, feed, adoption, abuse controls | T35–T40 pass on two separate browser sessions; no cross-account write leak |
| M6 Classic depth | Housing, construction, collections, bushels, crafting, co-op, seasonal catalogs | T41–T46 pass; data-driven extended catalog and original assets |
| M7 Release hardening | Performance, accessibility, CI load tests, backups, security review, art consistency, legal/branding review | T47–T52 + V01–V10, benchmark report and known deviations documented |

M2 can be a limited local prototype; it is not the complete classic experience. M5 is minimum public classic foundation. M6 is the full requested classic-depth scope. If M4 expansion gates depend on M5 relationships, implement minimal real relationship service or test fixtures in M4 and retest with actual neighbors in M5. Do not silently omit any milestone. Launch real-money monetization, additional worlds and later-era complexity only after separate approval.

### Suggested first development task

Implement M0 and a minimal M1 vertical slice: start repository, local database and dev account, render a 12×12 farm with a real 4×4 fine-cell grid mapping, move camera, hover and pick plots, and load initial plot snapshot from API. Use simple original temporary art only during this milestone and simultaneously establish the §4.5.1 procedural visual proof before expanding content. Then prove one server-authoritative plow action and refresh persistence before expanding art content. Provide screenshots, test output and exact run commands. Do not attempt the entire game in one untested code generation pass.

## 23. Definition of done

A milestone is done only if:

- The requested feature runs through the actual client, API and DB where applicable.
- All relevant tests pass with actual outputs captured, no hidden disabled tests.
- The UI is connected to authoritative actions, handles rejection and reload, and has usable feedback.
- Catalog content is versioned, validated and covered by original art or clearly marked temporary dev asset (not permitted at release).
- The feature has documentation, source/provenance tag, and known deviations listed.
- No regressions in prior milestones, no exposed secrets, no destructive migration without review.
- Free-tool gate: every mandatory dependency and asset has license/provenance recorded, build/test works locally without third-party paid credentials, no metered external service calls, actual $0 additional software/service spend. Verify local restart/persistence and reproducible asset export. For optional public beta verify free plan eligibility, quotas, recovery and no billable upgrade.

Full release requires an end-to-end playthrough: account → harvest starter crops → plant → wait/reload via test clock → harvest → buy tree and cow → place fence/path → earn XP → buy tractor → help actual neighbor → receive/accept gift → expand → earn mastery/ribbon → use one advanced crafting/housing system. Public deployment additionally requires real auth, rate limiting, backups, independent branding and review of asset rights. Acceptance is not a promise of exact numerical, visual or feature parity with all original FarmVille versions.

## 24. Fidelity review and unresolved questions

Use this section as a checklist, not a reason to delay implementation of known mechanics. Each item needs a dated source or explicit acceptance of the reconstruction before claiming high-fidelity parity.

| Topic | Known limitation / decision |
|---|---|
| Exact snapshot date | 2009–2010 composite chosen; original changed repeatedly; no single frozen build supplied |
| Graphics | Original exact asset files, pivots, dimensions, color values, animation frames and audio unavailable; recreate genre/look with independently produced assets |
| Initial conditions | Six plots, starting balances and broad states supported by 2010 guide; exact starter crop identities and coordinates are reconstruction |
| Withering | Historical sources disagree on stagger duration; explicit configurable 2–2.5× reconstruction selected |
| Full seed prices/levels | Starter rows supported to varying degrees; verify provisional rows, add dated catalog evidence before calling exact |
| Full XP curve | Levels 1–20 from contemporary guide, levels 21–70 formula reconstruction |
| Expansion gates/costs | First expansion supported; others partly reconstructed and need verification |
| Fuel, vehicle upgrade prices | Base batch size supported; fuel recharge, tank and much pricing reconstructed |
| Buildings/footprints | Placement geometry based on classic scale; specific item footprints and prices mostly reconstructed |
| Storage, housing, breeding | Later-era mechanics broadly supported; capacities, timer semantics, rare probabilities and construction counts need verification |
| Ribbons and mastery | Tiers supported; thresholds and rewards mostly reconstruction |
| Social quotas and adoption | Broad mechanics supported; exact quotas and eligibility reconstructed; replace Facebook feed with in-game equivalents |
| Crafting/co-op | Later classic systems included, recipe and medal numbers reconstructed |
| Monetization | Premium economy retained; real payments disabled by default; no original payment infrastructure |
| Original source code | Not available, not used; new implementation and stack chosen independently |

Only change core feel after explicit review. No unsolicited modernization. For fidelity evidence capture a citation, date/era, claim, conflicting evidence, decision and acceptance test in fidelity log. Keep separate profiles if evidence shows different historical versions, not a mix of incompatible timer rules.

## 25. Historical research and references

These public resources support the gameplay and architecture context. They are not asset licenses. Community guides can contain errors or reflect later patches; confirm against multiple dated references for precise parity. The implementation rules in this document are original proposed specifications, not copied original source code or exhaustive historical data.

- **S1** — [MobyGames: FarmVille (2009)](https://www.mobygames.com/game/47268/farmville/). Release date, browser game, seed market, experience and crop/animal/tree progression.
- **S2** — [Gamezebo: FarmVille Walkthrough (2010)](https://www.gamezebo.com/walkthroughs/farmville-walkthrough/). Starting balances, six starter plots, original UI/tutorial and fine-grid dimensions. Search excerpt accessible; full page could not be reopened during this research.
- **S3** — [FarmVille Wiki: 14×14 expansion](https://farmville.fandom.com/wiki/14x14) and [12×12](https://farmville.fandom.com/wiki/12x12). Original Home Farm dimensions, 16 fine cells per crop, first expansion price and neighbor gate. Later farm rows not included in baseline.
- **S4** — [Steelowl: FarmVille harvest profit margins (July 2, 2009)](https://steelowl.wordpress.com/2009/07/02/farmville-harvest-profit-margins/) and [Seed Table](https://farmville.fandom.com/wiki/Seed_Table). Early crop economics, plow cost, day duration convention. Wiki table's numeric fields did not fully render in retrieved text; use dated guide for individual rows.
- **S5** — [Adam Nash: FarmVille Economics — Risk Adjusted Crop Profitability (September 21, 2009)](https://adamnash.blog/2009/09/21/farmville-economics-risk-adjusted-crop-profitability/). Contemporary growth cadence, reinvestment, XP and staggered withering description.
- **S6** — [FarmVille Wiki: Wither](https://farmville.fandom.com/wiki/Wither). Later wiki timing description (2.5× growing time) and recovery; search excerpt only; conflicts with S5's longer staggered interval.
- **S7** — [FarmVille Wiki: Tree](https://farmville.fandom.com/wiki/Tree), [Cow](https://farmville.fandom.com/wiki/Cow), [Chicken](https://farmville.fandom.com/wiki/Chicken). Recurring yield, production intervals and no crop-style withering.
- **S8** — [FarmVille Wiki: Level](https://farmville.fandom.com/wiki/Level), [Crop Mastery](https://farmville.fandom.com/wiki/Crop_Mastery), [Mastery Sign](https://farmville.fandom.com/wiki/Mastery_Sign). Unlocks, crop mastery tiers and visual rewards.
- **S9** — [FarmVille Wiki: Tractor](https://farmville.fandom.com/wiki/Tractor), [Vehicle](https://farmville.fandom.com/wiki/Vehicle), [Fuel](https://farmville.fandom.com/wiki/Fuel). Area tools, fuel and combine.
- **S10** — [FarmVille Wiki: Market](https://farmville.fandom.com/wiki/Market) and S2. Original market categories and interaction organization.
- **S11** — [FarmVille Wiki: Neighbor](https://farmville.fandom.com/wiki/Neighbor). Friend linking, crop help, visit interactions.
- **S12** — [Satori Canton: Architecting FarmVille](https://www.satoricanton.com/story/farmville-flash-architect) and [InfoQ: Scaling Out FarmVille (2010)](https://www.infoq.com/news/2010/03/FarmVille/). Tile-based architecture, item state, read-only neighbor views, server confirmation and optimistic interaction. New stack in this spec is a proposed implementation, not the original stack.
- **S13** — [Contemporary FarmVille guides archive (December 17, 2009)](https://scdlsolvedassignments.wordpress.com/tag/farmville-xp/). Starter crop values, animal/tree prices and production, early XP thresholds and visit-level reward. Reposted community material; use corroboration for high-confidence exactness.
- **S14** — [Unigamesity: FarmVille Land Expansion List and Requirements (2009)](https://www.unigamesity.com/farmville-land-expansion-list-and-requirements/). Historical land tiers and some requirements; full page unavailable during research, so subsequent expansion table remains provisional.
- **S15** — [FarmVille Wiki: Collection](https://farmville.fandom.com/wiki/Collection), [Crafting building](https://farmville.fandom.com/wiki/Crafting_building), [Orchard](https://farmville.fandom.com/wiki/Orchard). Later classic-era systems.
- **S16** — [Zynga: Our Story](https://www.zynga.com/about/our-story/) and [Stanford GSB: Zynga and the Launch of FarmVille](https://www.gsb.stanford.edu/faculty-research/case-studies/zynga-launch-farmville). Company/game historical context and early social-game success.

---

## Appendix A — Example catalog shape

```json
{
  "id": "strawberry",
  "revision": 1,
  "category": "seed",
  "displayName": "Strawberry",
  "minLevel": 1,
  "currency": "coins",
  "price": 10,
  "seedXp": 1,
  "harvestCoins": 35,
  "growSeconds": 14400,
  "witherPolicy": {"warningMultiplier": 2, "minMultiplier": 2, "maxMultiplier": 2.5},
  "footprint": {"w": 4, "h": 4},
  "mastery": {"thresholds": [500, 1500, 3000], "unlockLevel": 10},
  "assets": {
    "icon": "crop.strawberry.icon",
    "seeded": "crop.strawberry.seeded",
    "early": "crop.strawberry.early",
    "mid": "crop.strawberry.mid",
    "late": "crop.strawberry.late",
    "ripe": "crop.strawberry.ripe",
    "withered": "crop.strawberry.withered"
  },
  "provenance": {
    "priceAndGrowth": "H:S4,S5,S13",
    "witherPolicy": "R:spec-7.2",
    "masteryThresholds": "R:spec-12.1"
  }
}
```

## Appendix B — Agent handoff prompt

> Use Claude Code as the implementing agent. The zero-additional-cost policy in §0.3 is binding across every milestone. Use the local Windows-first toolchain and procedural original Blender assets; never purchase or require a paid resource or skip a feature because paid services are unavailable. Treat public hosting as optional and quota-limited. Act as the lead game engineer, technical game designer, 2D isometric art pipeline engineer, database architect and QA lead. Treat this Markdown file as the master requirements specification. Build the specified classic farming social simulator with minimal changes to the original reference gameplay experience, while using independently created code and assets and distinct branding. Inspect the repository and identify existing work before changing it. Follow milestones M0–M7 in order, implementing and testing vertical slices. Begin with M0 and the first playable renderer/persistence slice. Use the exact baseline values and behaviors unless a verified historical correction or explicit user decision is recorded. Preserve the difference between historical H values and reconstruction R values. Maintain implementation status, fidelity log and asset register. Run actual tests and show failures rather than claiming unsupported completion. Do not add unrelated mechanics, skip backend persistence, or replace the requested 2D isometric visuals with generic 3D or a dashboard. Deliver a running, testable application and documented setup. At each milestone report completed requirements, evidence, tests, remaining gaps and the next dependency. Stop only at a genuine blocker requiring input or when the authorized scope is complete.

**End of master specification.**
