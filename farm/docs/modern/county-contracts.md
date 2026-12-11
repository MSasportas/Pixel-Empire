# Modern twist 2: County Contracts

Owner idea and decisions, 2026-12-10 (design doc: "County Contracts design", Claude Doc in the project).
Timed orders that reward planning what to plant and when.

## How it plays

- At **level 15** a free **County Board** appears in Storage under "Rewards to place". It can be moved, not sold or stored.
- Once it is on the farm it posts three orders, one per slot:

| Slot | Time to finish | Crops it asks for | Size (share of the farm's plots) | Extra reward | Wait before the next one |
|---|---|---|---|---|---|
| Rush order | 8 hours | 4 hours or less (berries) | 35% | 15 XP | 2 hours |
| Daily order | 24 hours | 8 to 12 hours | 45% (one or two crops) | 30 XP | 4 hours |
| Big order | 7 days | 12 hours to 3.5 days, plus a slow crop when unlocked; adds animal or tree produce if you own some, and 2 goods if you have a bakery or winery | 90% (two crops) | 150 XP, 500 coins, 3 boards, 3 nails, 3 bricks | 24 hours |

- **Only crops planted after an order posts count.** That is the planning part: you choose to plant for the order.
- Orders count **harvests and collections**. Harvests still sell or go to the restaurant exactly as before; the order pays a bonus on top. Goods are delivered from Items with the Deliver goods button.
- A filled order waits for you to tap **Claim bonus**, even past its deadline.
- A missed order just goes away. **No penalty, no deposit, no skip button** (owner decisions).
- Every order is picked from a hash of the farm and a counter, so reloading or changing the clock never rerolls one. Nothing runs while the game is closed: the board catches up from timestamps when it opens.

## The bonus

Each line pays a share of its market value (Rush 25%, Daily 20%, Big 35%). Crop lines also make up the gap to the
player's best crop of 12 hours or more: if that crop earns more per hour than the ordered one, the order pays the
difference for the ordered crop's grow time. So an order for a cheap old crop (wheat, eggplant) never leaves the
player worse off than planting their best crop.

Tuned with the economy robots (`docs/economy/report.md`). A plain market-value bonus made chasing orders lose coins.
With the gap rule, the robot that plants for every order it can make ends +68% on coins at day 40, +53% at day 60
and +24% at day 90 against the same robot without the board. The lead is biggest in the first weeks after the
board unlocks; the target was +15 to 25%.

## Where things are

- Numbers: `src/catalog/catalog.ts` (`balance.contracts`). Rules: `src/domain/contracts.ts`, and the `CONTRACT_CLAIM`, `CONTRACT_DELIVER` and `BOARD_REFRESH` commands plus `settle` in `src/application/commands.ts`.
- Screens: `src/ui/Contracts.tsx` (board window, order chip), seed market "Order!" tags in `src/ui/Market.tsx`, board tooltip.
- Save format 6 adds `contracts` (older saves upgrade with no board until level 15).
- New ribbon: County Contractor (5 / 25 / 100 / 500 orders).
- Tests: `tests/unit/contracts.test.ts`, `tests/e2e/run-e2e-contracts.mjs` (desktop and phone).

## Not built (needs Matt)

- **Competing with players at your level (the weekly County Fair).** Matt wants contracts to compete against others at the same level. `farm/CLAUDE.md` rules out any backend, cloud database or accounts, and says never to use client-only state for competitive rankings, so this needs Matt to approve an online service first (free tiers exist) or another design.
