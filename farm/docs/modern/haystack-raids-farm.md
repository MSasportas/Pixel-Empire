# Haystack Raids: the farm rework (build plan step 2)

Owner design 2026-12-11 to 2026-12-14 (design doc "Haystack Raids design"). The farm is now the base for a
Clash of Clans style raid game: an animal army raids other farms to find the needles hidden in their haystacks.
This step rebuilds the farm itself; raids come next (step 3). Not live: branch `claude/project-thread-hrinpb`.

## What a farm has now

| Thing | How it works |
|---|---|
| **Fields** (4x4) | Bought once with a crop, then make that crop every minute for good, even with the game closed. Tap a field to switch it to another crop (costs that crop's price). No plow, plant, harvest or withering. One more field allowed per level (4 + level), like a town hall. The market's Fields tab, the field window and the level-up window all say how many you have and that each level adds one. |
| **Feed Silo** | Fixed building. All crops go in; the army eats from it. Five sizes. When it is full, extra crops are sold into a **coin bubble** (capped per size); tap the silo or press Collect. Collecting also gives XP (1 per 40 coins) until raids pay XP. The goal card says when the silo will be full and when its coins are ready. |
| **Hay fields** | Fill the **haystacks** first (emptiest first), then the silo. |
| **Haystacks** | Fixed. 2 at the start, more at levels 8, 16 and 25 (they arrive in Storage). Each holds 200 + 50 x level hay; the picture grows with the hay. 3 **needles** hidden across them; move them any time in the haystack window. |
| **Red Barn** | Fixed. Holds the army (space: chicken 1, pig 3, goat 4, cow 6, horse 8); six sizes. Buy and sell animals here or in the market (sell back for a quarter). |
| **Army upkeep** | Each animal eats its own crop per hour (chicken wheat, pig pumpkins, goat carrots, cow squash, horse sunflowers). When that crop runs out, only as many as the fields keep up with are fed: hungry animals can't raid. The barn shows a warning sign. |
| **Goals** | After the tutorial a goal card (bottom left, folds away) always shows one next goal with its hint and reward (coins + XP), and a Claim button when done. Goals unlock by level (`src/domain/goals.ts`); when none is open it says which level opens the next one. Added after the owner's first play (2026-12-22): "I still don't know what to do to gain levels". |
| **Levels** | Tap the level star: the window lists every way to get XP and what the next level gives (one more field, new crops, animals, haystacks, bigger barn or silo, decorations, coins). |
| **Edit farm** | Drag anything (fields snap to the field grid), Turn, Undo, Sell or store the picked item, Cancel, Save. Nothing changes until Save, which checks the whole new layout at once, so things can swap places. Overlaps show red and block Save. |

Removed with this step: the restaurant, County Contracts, trees, animal produce, the plow and seed tools, the
swipe farming, vehicles and fuel, mastery, crafting, collections, building materials, housing, the Items window
and the old achievement ribbons. Ribbons now count raid wins (step 3).

## Saves

Save format 8. Older saves (formats 1 to 7, the plant-and-harvest game) are not converted: the owner chose a
fresh start, so the game opens a new starter farm and keeps the old save as the backup copy. An old farm code
pasted in Settings is refused with a message saying old farms start over.

## Numbers

All in `src/catalog/catalog.ts` (catalog `raids-0.2.0`), as starting guesses to tune with raids. The economy
robot (`npm run sim:economy`, report in [../economy/report.md](../economy/report.md)) plays 30 days: a
twice-a-day player reaches about level 8 in a week and 13 in a month, a once-a-day player about 6 and 10. Without the field limit the robot
snowballed to level 30 and millions of coins in a month, which is why fields are capped per level.

`raids-0.2.0` (2026-12-22) sped up the first days after the owner ran out of things to do in five minutes:
wheat sells for 1 coin (was 0.25), the first silo's coin bubble holds 1,000, the first barn and silo upgrades
cost 1,000 and 1,500, and goals pay 50 to 800 coins. A new player's silo is full in about 2.5 hours and the
first 1,000-coin bubble is ready about 12 hours after starting. Coins pile up later in the month; raid
defenses and lost animals (step 3) are meant to be the coin sinks.

## Checks

- Unit tests: `tests/unit/raids-farm.test.ts` (silo, haystacks, bubble, fields, field limit, army, hunger,
  needles, haystack unlocks, fixed buildings, Edit farm layout) and the save tests (fresh start for old saves).
- Browser: `tests/e2e/run-e2e.mjs` (whole loop on desktop and a touch phone, including Edit farm drag, Undo and
  blocked Save), `run-e2e-b6.mjs` (dense 24x24-field farm, tap accuracy, accessibility), `run-e2e-backup.mjs`.
- Art: haystack (3 sizes), hay field and hay icon in `scripts/blender/lowpoly/raids.py`, added with
  `scripts/blender/add_sprites.py`. The classic art set has no haystack and falls back to a round bale.
