# CLAUDE.md — Modern farming game, classic FarmVille foundation

## Authority and goal

Read `classic_farming_game_master_spec_free_claude.md` for the detailed reference-era mechanics, art direction, interface, catalogs and balance. This `CLAUDE.md` is the controlling implementation scope and **overrides every conflicting requirement** in that file. The master specification is a historical/design reference where it discusses deferred systems, not a requirement to implement those systems now. Do not use the earlier CLAUDE.md.

Build a modern, independently developed farming game. Classic 2009–2010 FarmVille is the starting design reference, not the final product or a permanent constraint. Establish a recognizable foundation with faithful isometric art direction, farming interaction, economy, progression, spatial management and core loop. Use modern engineering, responsive UI, accessibility, high-resolution original sprites, smooth motion and polished feedback from the start, while preserving the classic visual character and gameplay rhythm. After the foundation is approved, evolve the game into its own identity through owner-directed enhancements. Do not invent substantive new mechanics without owner direction; do not treat historical feature parity as a prerequisite for every enhancement. All assets, code, UI illustrations, audio and branding must be original or appropriately licensed; do not extract proprietary assets or use FarmVille branding as the project's identity.

## Product evolution rules

- Product objective: a modern farming game built on a classic FarmVille-style foundation, not a historical preservation project or pixel-perfect clone.
- Preserve in the initial foundation: fixed isometric 2D perspective, colorful illustrated cartoon style, crop lifecycle, real elapsed-time growth, reinvestment, farm expansion, progression, repeatable animal/tree income and free placement/customization.
- Modernize from day one: responsive layout, legible UI, keyboard/touch support, smooth camera and transitions, high-DPI assets, clear contextual feedback, reliable local saving, fast loading and accessible controls. Maintain a farm-first composition and familiar actions, not a literal reconstruction of the old Flash interface.
- Later enhancements are part of the intended product. Treat economy changes, additional production systems, social features, automation, new progression and other mechanics as owner-directed design work, not automatically forbidden deviations. Do not invent an enhancement backlog or add mechanics without authorization.
- Keep classic baseline values as data, not hardcoded rules. Version catalogs, balance settings, save formats and feature modules so future changes can be made incrementally. Document current design decisions and migration behavior.
- When the owner requests a feature, implement it against the current game design. If it conflicts with a historical reference, the owner's current requirements take precedence. Preserve the baseline as a Git tag, not as a constraint on subsequent releases.

## Non-negotiable technical requirements

- Claude Code on Windows; GitHub repository for source, GitHub Pages for optional static deployment. Local development and existing Claude access are the only prerequisites apart from free tools. Do not publish or deploy until authorized. GitHub Free Pages requires a public repository; explain this before publication. Do not expose secrets or personal data.
- TypeScript, Phaser 3, Vite, and React for DOM UI (or plain TypeScript DOM if justified before scaffolding). Node/npm are development/build tools only. Pin compatible dependencies and record licenses. Use a static production build, relative or repository-aware asset paths, and no server routes or secrets in the client bundle.
- **No backend, Fastify server, PostgreSQL, Supabase, cloud database, account/authentication service, paid API, or live multiplayer dependency.** No Docker requirement. No runtime LLM. No payment or monetization integration. Additional software/services budget: $0.
- Use browser-native IndexedDB for farm saves. Keep persistent state behind a `SaveRepository` interface so a future cloud implementation can be added without rewriting gameplay. This is local browser storage, not an external database or hosted service. Do not store player saves in GitHub commits.
- Keep game rules in framework-independent TypeScript modules. Use Phaser for rendering, picking, camera and animation, DOM for interface. A domain command validates and applies changes; rendering reads committed state. No business rules embedded in sprite click handlers.
- Use an injected `Clock` interface; production uses local wall-clock UTC epoch milliseconds. All time calculations derive from stored timestamps. No per-crop timers running when the browser is closed. Client clock manipulation and local save editing cannot be securely prevented in this architecture; do not claim server-grade security. Never use client-only state for paid purchases, competitive rankings, or shared rewards.
- Preserve classic content and gameplay without requiring real friends. Genuine multiplayer, accounts, sync, social feeds, cooperative jobs and cross-player gifts are explicitly deferred. Do not create fake online players or imply network connectivity. Preserve the classic bottom neighbor-strip visual concept with Home and clearly labeled local demonstration farms if implemented; visits are read-only unless a separately approved local feature defines interactions. Do not make them prerequisites for baseline acceptance.
- Retain coin and simulated premium-currency mechanics; no real purchases. Use coin costs and level gates for expansions without mandatory real-neighbor counts. Preserve documented historical coin prices where known; replace only unavailable social gates. Record this departure in the fidelity log. Items originally dependent on neighbors/material requests may use documented local unlocks or local rewards so progression is not blocked. Do not silently change unrelated economy values.

## Design requirements retained from the master specification

Sections 2–12 remain the primary gameplay/art reference, except references to servers, accounts, connections and real-neighbor requirements are superseded by this file. Preserve the crop timing and balance tables, starter plots, progression, occupancy grid, asset manifest, visual acceptance scene, interface behavior and historical/reconstructed provenance. Sections 13–14 are reference material for deferred real social and optional later-classic content; local housing, crafting and collection mechanics may be developed in the later baseline milestone without external dependencies. Sections 15–19, 21–23 and Appendix B are superseded wherever they prescribe backend infrastructure, server-authoritative security, real accounts, multiplayer as a release gate or the old milestone order. Retain relevant performance, accessibility, art and domain validation requirements, and historical source notes.

Prioritize a recognizable classic foundation with modern presentation:
- Flat green, dense, isometric 2D illustrated farm; no 3D free camera, photorealism, generic pixel art or neon aesthetic in the baseline. Use crisp high-DPI sprites, cohesive color and contemporary polish without losing the classic illustrated character.
- 2:1 projection; four-by-four fine-cell crop footprint, fine placement grid for objects, consistent pivots, camera pan/zoom, correct depth sorting and hit testing.
- Preserve the familiar hierarchy of balances, XP, farming tools, market and farm-dominant canvas. Modernize typography, spacing, responsive placement, tooltips, dialogs and input feedback. Mouse and touch support should both be usable; exact historical toolbar positions are not mandatory.
- Manual plow → plant → real-time grow → harvest → reinvest → expand. Withering, persistent crops, repeatable tree/animal income, visible level unlocks, market pricing, decoration freedom, vehicles/fuel, ribbons and mastery. Do not add forced story, energy, farming minigames, ads, combat, automatic harvest-all at the start or other unapproved changes to the initial foundation; future owner-directed changes are allowed.
- The user wants a recognizable, high-quality classic foundation for a modern game, not a quick generic farming prototype. Temporary art is allowed solely during technical development and is not baseline-complete art.

## Free asset pipeline and mandatory visual gate

Use local Blender and Python scripting (`bpy`), optionally original SVG/2D illustrations authored with free tooling, Krita/GIMP/Inkscape, and locally produced or appropriately licensed audio. No paid AI image generator, 3D model service, asset pack, texture subscription, paid plugin or remote renderer. Verify license terms before adoption; prefer original work. Use procedural generation to accelerate asset production, not as an excuse for primitive-looking graphics.

Before scaling production, build one in-engine reference scene with flat grass, two large brown furrowed fields, crops in multiple stages, a tree row, cows and sheep, white fences, a barn, avatar, and functioning modern HUD with classic interaction hierarchy. Use the supplied original screenshot (if available in the repository) and dated gameplay references for broad style, density and layout comparison only. Render all custom assets at a consistent orthographic projection, lighting, color treatment and resolution. Store source scripts, asset manifest, anchor metadata and provenance; build atlases reproducibly. Inspect screenshots at actual in-game zoom, not only large asset previews. Capture full-farm, medium-zoom, crop detail and market views. Compare the art against §4 visual criteria; evaluate UI separately for modern usability and responsiveness. Ask the owner to approve the art direction before generating the full catalog; do not claim historical pixel-perfect fidelity. This is the only intentional product approval gate before continuing the baseline, apart from authorization for external publication or expense.

## Local state contract

Suggested folder structure:

```text
src/domain/         # pure farming, economy, placement, progression, production rules
src/catalog/        # versioned item definitions and balance tables
src/application/    # commands, events, state selectors, transactions
src/persistence/    # IndexedDB adapter, migrations, export/import
src/render/         # Phaser scenes, projection, camera, sprites, hit testing
src/ui/             # HUD, market, settings, dialogs, tool state
assets/source/      # original Blender scripts/scenes, drawings and audio
public/assets/      # optimized runtime atlases and metadata
scripts/art/        # reproducible asset production
tests/              # unit, integration and Playwright tests
docs/               # status, fidelity, decisions, dependencies, licenses
.github/workflows/  # static build/test, optional Pages deployment
```

Use one versioned save envelope per farm/profile, with `schemaVersion`, `catalogVersion`, `revision`, `savedAt`, stable farm ID, dimensions, currency balances, XP, level, plots, placed entities, inventory, unlocks, achievements, mastery, vehicle/fuel, tutorial progress, settings and any local crafting jobs. Use stable entity IDs and UTC timestamps. Save the committed snapshot atomically in an IndexedDB read/write transaction before treating an economy-changing action as durable. Retain the last known-good snapshot in the same transaction when practical. Reject stale revisions and serialize writes across tabs; provide a read-only secondary tab or explicit conflict reload rather than overwriting newer saves. No separate database installation.

Validate save and catalog schemas, preserve unknown-but-supported versioned data through migrations, and fail safely for unsupported versions. Autosave every successful mutation, not merely on tab close. Show save errors; do not pretend a failed transaction succeeded. Provide explicit JSON export/import, validation, replacement confirmation, and reset confirmation; preserve backup before import. Request persistent browser storage when supported, but document browser eviction, clearing site data and device/origin isolation. Development localhost saves are separate from GitHub Pages saves; export/import bridges them. No requirement for secure anti-cheat. No automatic cross-device sync.

Implement actions as pure validation plus atomic state transition (examples `PLOW`, `PLANT`, `HARVEST`, `COLLECT`, `PLACE`, `MOVE`, `SELL`, `EXPAND`, `VEHICLE_ACTION`). Reject blocked footprints, invalid state, duplicate harvests, insufficient funds and stale revisions. Preserve deterministic entity order, committed crop payouts/durations, and exactly-once rewards within a local save. Recompute growth/withering/fuel/production on load and visibility change. Animations never award resources independently of commands. Keep a test clock and seeded randomness in tests only; no public debug UI.

## Dependency-ordered baseline milestones (replace old M0–M7)

| Milestone | Scope | Exit gate |
|---|---|---|
| B0 Repository | Inspect repo; scaffold Vite/TypeScript/Phaser and UI; dependency/license registers; static build and local run; inject clock and local save adapter | Clean install, lint/typecheck/test/build pass; reload/save smoke test; no paid/external runtime dependencies |
| B1 Visual proof | Isometric grid/projection, camera, picking, depth, art pipeline, reference farm and HUD | In-game reference screenshots; visual review against historical style; owner approval before mass asset generation |
| B2 Farming | Historical starting configuration; seed market; plow, plant, grow, harvest, wither; XP and coins; tutorial | Entire loop playable; deterministic timer tests, save/reload, offline progression, no duplicated harvest |
| B3 Estate | Trees, animals, buildings, decor, paths/fences, storage, move/rotate/sell, level and market unlocks | All retained categories function and use cohesive original art; layout collision and inventory tests pass |
| B4 Classic progression | Expansion without real-friend gates; vehicles/fuel; mastery/ribbons; economy simulation | Full coin-funded progression, tested vehicle costs, repeatable production and mastery rewards; no social deadlocks |
| B5 Local classic depth | Locally supported housing, collections, construction, crafting and other retained classic-era systems; no live social services | Timers, materials, capacities and rewards persist; any deferred features listed explicitly; owner can decide later which to enhance |
| B6 Baseline release | Regression, visual review, performance, accessibility, save migration, export/import; static build; optional authorized Pages deployment | Playable static site from production bundle; no missing sprites; no broken nested paths; test results, screenshots and known deviations recorded; tag baseline in Git |

Baseline completion is not a claim of full historical multiplayer parity. No fake network services or placeholder features should be presented as complete. Use the accepted foundation as a launch point for owner-directed enhancements. The owner may reprioritize milestones or authorize enhancements earlier; the historical reference must not override that direction. Create a separate branch or milestone for each enhancement as appropriate. Retain `baseline-v1` tag and regression fixtures. Keep module boundaries and versioned save migration to support future enhancements without damaging existing farms.

## Testing and delivery

Run Vitest for projection/inverse, fine-cell occupancy, crop readiness/wither boundaries, balance invariants, tree/animal cooldown, XP thresholds, expansion, vehicles, fuel, mastery, crafting, migration and import validation. Test IndexedDB persistence with actual browser Playwright workflows, including reload, clock advance via injected test provider, multiple tabs, duplicate clicks and import/export; no requirement to test a server or SQL transactions. Verify dense 24×24 farm pan/zoom and click accuracy, coherent assets, market UI and desktop/mobile behavior. Test production build under the repo's `/repository-name/` base path. No secrets or private saves committed. Do not claim completed tests not actually executed.

Maintain `docs/implementation-status.md`, `docs/fidelity-log.md`, `docs/asset-register.csv`, `docs/dependency-register.md`, and `docs/cost-register.md`. Record executed checks, screenshot paths, unresolved art fidelity and history gaps, assumptions, next milestone and resume commands. Use compact checkpoints for Claude usage limits. Commit completed slices locally; push and publish only as authorized. Follow the user's existing repo conventions if present.

## First Claude Code task

Inspect current repository and available free tools. Read the reference master once and treat this file as the scope override. Start B0 and then B1. Build a runnable static browser project, a local save adapter, the correct projection and a representative farm scene. Do not install or scaffold backend or database services. Present actual in-game screenshots for the visual approval gate. Continue in milestone order after approval unless the owner reprioritizes. Preserve the approved baseline and then develop the modern game according to the owner’s enhancement requests.

## Free hosting references

- GitHub Pages static hosting: https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages
- GitHub Pages limits and non-commercial hosting restrictions: https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits
- MDN IndexedDB: https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB
- MDN storage quotas/eviction: https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria

This is a free, static development foundation for a modern farming game. If the user later wants real multiplayer, shared accounts, cloud synchronization, authoritative competitive state or commercial operation, revisit architecture and hosting separately; do not automatically introduce them now.
