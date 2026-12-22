# Haystack Raids: raids on computer farms (build plan step 3)

Raids from the signed-off raid test (owner, 2026-12-14: "This works") now run inside the real game, drawn with the
farm's own art. No servers or accounts: every farm you raid is a **computer farm**, labelled as one (no fake
players, farm/CLAUDE.md). Friend raids with farm codes are step 4.

## How a raid goes

1. **Raid** on the toolbar opens the next computer farm to scout. The bar shows its name, its difficulty (stars)
   and the most it can pay. Rings show how far each defense reaches; hidden traps stay hidden.
2. **Find another farm** skips it for 10 coins x your level.
3. Pick an animal in the tray and tap the grass **outside** the fence (the dashed line) to send one, or hold a
   finger down to keep sending. A tap inside the fence flashes the no-drop zone red, or shows a defense's range.
4. The first animal starts the raid for good: 90 seconds to find the 3 needles. Animals walk to the nearest
   stack, use gates, peck or shove through fences when no gate is near (goats hop them), and eat. A needle is found
   when its share of the stack is eaten. Pigs sniff which stacks still hide one (Warm / Cold), and stop in mud.
5. The raid ends when time runs out, all 3 needles are found, every animal is out, or you press **End raid**.

## Defenses (the 6 from the raid test)

| Defense | What it does | Picture |
|---|---|---|
| Net-gun farmer | Nets animals; at 0 health they are carried to the farm's pen | the farmer, bigger at higher levels |
| Tomato catapult | Lobs tomatoes that splash, can't hit close by | new: wood, iron bands, red and gold |
| Sprinkler cannon | Sweeping water jet that pushes animals back | new: blue tank, bigger tank, brass |
| Angry goose | Chases and pecks anything near its spot | new goose |
| Bull | Charges in a straight line, knocking animals back | new bull |
| Beehive trap / hay bale trap | Hidden; go off once when an animal comes close | new beehive / the hay roll |

Strength shows in the looks, never in numbers (owner, 2026-12-11). Numbers are in `src/domain/raid/rules.ts`.

## After the raid

| What | Rule |
|---|---|
| Coins and hay | A third of the farm's loot for each needle found. Loot grows with the farm's tier. Hay goes into your stacks. |
| Ribbons | 1 per needle you found (the computer farm keeps the rest, which matters for friend raids). |
| XP | 5 + 5 x tier for each needle. |
| Netted animals | Lost: the farm keeps them. The pen holds 3, 5 or 8, so a raid never loses more than that. |
| Bonked or sleepy animals | Come home. Knock-outs are cartoon (stars, "Splat!"), food-comas doze off. |
| Hungry raiders | Every animal that comes home eats hay from your own stacks (chicken 2, pig 5, goat 6, cow 9, horse 12). Less hay makes your needles easier to find. |
| Rest | Animals rest 15 minutes before the next raid. The Raid button shows the time left. |

Only fed animals can raid (owner, 2026-12-11).

## Which farms you meet

`tierFor(level)`: tier 0 at level 1 (only a beehive, 4 gates), tier 1 at levels 2 to 4 (one farmer), up to tier 7
at level 20+ (two of almost everything, no gates). Each farm is made from a number, so it is the same farm after a
reload; starting a raid or skipping moves on to the next number.

## Dev's calls (not asked yet)

- Cows and horses join raids: the cow is a slow, tough fence-breaker, the horse is fast. Numbers are guesses.
- Knocked-out and dozing animals come home; only netted ones are lost. In the test every one of them was lost,
  but a real chicken costs 300 coins, so that made every raid a loss.
- Coins won: 800 + 700 x tier for all 3 needles. With the robot's losses this pays a little more than it costs at
  every tier ([../economy/raids.md](../economy/raids.md)).
- 15 minute rest between raids, so raids add to the farm instead of replacing it.
- Your own defenses (buying them for your farm) come with friend raids in step 4, when someone can raid you.

## Code

- Rules: `src/domain/raid/` (`rules.ts` numbers, `rival.ts` computer farms and paths, `sim.ts` the raid, step
  by step and seeded so a raid replays exactly).
- Commands: `NEXT_RIVAL`, `START_RAID`, `RAID_RESULT` in `src/application/commands.ts`. The result is checked
  against the raid that was started (animals sent, pen size, 0 to 3 needles). Save field `raid` (optional, so
  saves stay format 8).
- Screen: `src/render/RaidScene.ts` (Phaser; the farm scene sleeps underneath), `src/ui/raid.ts` (controller),
  `src/ui/RaidScreen.tsx` (bar, tray, result).
- Art: `scripts/blender/lowpoly/raids2.py` (goose, catapult x3, sprinkler x3, beehive) and the bull in
  `animals2.py`, added with `add_sprites.py`. Classic art falls back to similar pictures.
- Goals: "Raid a computer farm" (level 1), "Find 3 needles on raids" (2), "Find all 3 needles in one raid" (6).

## Checks

- Unit: `tests/unit/raids.test.ts` (same farm every time, 3 needles, reachable stacks, harder tiers, drop zone,
  exact replay, 90 seconds, pen limit, first farm winnable, commands and their refusals, hay meal, rest).
- Robot: `npm run sim:economy` also writes [../economy/raids.md](../economy/raids.md).
- Browser: `tests/e2e/run-e2e-raid.mjs` (desktop and touch phone: scout, skip, no drop inside the fence, drop,
  raid starts and rests, result saved, netted animals leave the barn, rest blocks a new raid, reload keeps it).
  Screenshots: `docs/qa/raids/*-raid-*.jpg`.
