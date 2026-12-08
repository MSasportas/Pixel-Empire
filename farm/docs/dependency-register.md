# Dependency register

All dependencies are free and open source. Versions are pinned exactly in `package.json`
and `package-lock.json`. Only the three runtime packages ship to players; the rest are
development tools.

| Package | Version | License | Used for |
|---|---|---|---|
| phaser | 3.90.0 | MIT | Rendering the farm, camera, sprite picking, tweens (runtime) |
| react | 19.3.1 | MIT | HUD, toolbar, market, dialogs (runtime) |
| react-dom | 19.3.1 | MIT | React in the browser (runtime) |
| vite | 7.3.8 | MIT | Dev server and static production build |
| @vitejs/plugin-react | 5.2.0 | MIT | JSX/React support in Vite |
| typescript | 5.9.3 | Apache-2.0 | Type checking |
| vitest | 3.2.7 | MIT | Unit tests |
| fake-indexeddb | 6.2.9 | Apache-2.0 | IndexedDB in unit tests (not shipped) |
| playwright | 1.63.0 | Apache-2.0 | Art rasterising, browser tests, screenshots |
| eslint, @eslint/js | 10.16.0 / 10.0.1 | MIT | Linting |
| typescript-eslint | 8.74.0 | MIT | TypeScript lint rules |
| eslint-plugin-react-hooks | 7.1.1 | MIT | React hook rules |
| globals | 17.15.0 | MIT | Lint globals |
| @types/react, @types/react-dom | 19.3.3 / 19.3.0 | MIT | Types |

Transitive dependency licenses (checked 2026-12-06 from `node_modules`): MIT 164,
Apache-2.0 18, ISC 11, BSD-2-Clause 6, BSD-3-Clause 2, BlueOak-1.0.0 2, CC-BY-4.0 1
(the `caniuse-lite` browser data used by the build tooling, not shipped). All permissive.

No backend, database server, account service, paid API, analytics, ads or payment SDK.
No fonts, icons, images or sounds are downloaded from third parties.

## Art tools (not shipped, not npm)

| Tool | Version | License | Used for |
|---|---|---|---|
| Blender (as the `bpy` Python module from PyPI, or Blender 4.2+ app) | 4.5.0 | GPL-3.0 (the art it renders is not covered by the GPL) | Modelling and rendering the low-poly sprites (`scripts/blender/`) |
| Pillow | 11+ | MIT-CMU (HPND) | Downsizing, atlas packing, contact sheet (`scripts/blender/pack_atlas.py`) |
