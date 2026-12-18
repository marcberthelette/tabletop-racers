---
type: spec
status: Complete
epic: "13"
updated: 2026-12-18
---
# Spec 13-01: car look

**Status:** Complete — 2026-12-18
**Epic:** [[epic-13]]
**Deliverable:** the car's look: `PRIMARIES`, `SECONDARIES`, `PATTERNS`, `makeCar(look)` and `strictLook` in `src/game/cars.js`, the `look` entry in `src/storage.js`, and the car drawn from it in `src/render/`.
**Pass:** later: it changes the car, which is shipped as a red toy with a white stripe ([[look]]); the changes are optional and that look stays the default.

## Outcome
The car is drawn from a **look** kept on the phone, so the same car shows in every race, in the menu and on the player's own ghost (the best-time ghost, dimmed as now). A look is:
- a **primary colour** (the body): red, green, blue or violet;
- a **secondary colour** (the pattern's): black, white or yellow;
- a **pattern**: none, single, double or cross.

The look is kept on the phone and is still there after a reload, guest or not. Today's car is **red, white, single**, and a phone with no stored look keeps it. Nothing in the game lets the player change the look yet: the Car screen is [[spec-13-03-car-screen]], built next.

## Out of scope
- The Car screen, where a player picks the look: [[spec-13-03-car-screen]].
- Keeping the look on the server with the account: [[spec-13-02-look-on-account]].
- Other players seeing it: a board ghost stays the flat light blue ([[racing]]).
- Unlocks, more colours, more patterns, other car shapes.
- Wheels and windscreen change nothing.

## Contract
**Provides:** the look as three words, `{ primary, secondary, pattern }` (four primaries, three secondaries, four patterns, `DEFAULT_LOOK`), `makeCar(look)`, `strictLook(value)`, and a `look` entry on the phone. [[spec-13-02-look-on-account]] sends it to the server and [[spec-13-03-car-screen]] picks it.

**Needs:** [[spec-02-05-breakfast-table]] for the car as data and [[spec-04-01-ghost]] for the player's own ghost. Written after the build, from the code as shipped.

## Business rules
- **48 looks, all free:** 4 primary × 3 secondary × 4 patterns, each from the start (owner answer #3).
- **Default:** red, white, single; a missing or unreadable stored look is the default.
- **Patterns** (seen from above, nose up, on the body; the windscreens are drawn over them):
  - none: the body alone; the secondary choice is kept but has no effect;
  - single: one stripe along the middle, as today;
  - double: two thinner stripes, either side of the middle;
  - cross: the single stripe plus one band across the middle.
- **The look has no screen yet:** with no way to change it in the game, the stored look is set by the tests; a phone's player keeps the default until [[spec-13-03-car-screen]].
- **Colours are named, not numbered, in storage:** the stored look is `{ primary, secondary, pattern }` as the words above, so a shade can be retuned without moving saved looks. The shades are in `src/game/cars.js`.
- **Rules untouched:** the look is drawing only; driving, grip, size, the fall, times and checks never read it.
- **The car's shape and size do not change**, so every body colour, stripe and pattern fits the same box.
- **A bad stored value** (an unknown word, a missing part) falls back to the default for that part only.

## Decided by the agent
- Shades (set by me, change after trying): red `#e63946` (today's), green `#2a9d44`, blue `#2f7de1`, violet `#7b3fc4`; black `#1a1a1a`, white `#ffffff`, yellow `#ffd60a`. The windscreen stays `#1d3557`; blue is lighter than it so the glass still reads.
- Pattern shapes in tiles (the car is 0.18 by 0.32): single 0.04 × 0.30 as today; double two of 0.03 × 0.30 at ±0.04 across; cross the single stripe plus a band 0.16 × 0.03 at 0.02 along, between the two windscreens.
- The look is a `look` entry of the settings entry (`src/storage.js`), with no format bump: an entry without one reads as the default. The settings entry's `v` stays.
- `src/game/cars.js` gains `makeCar(look)` (pure: the toy car with the body, stripes and pattern parts for that look, the rest as `TOY_CAR`), so the unit test holds the parts and the renderer only draws them. `CARS`/`TOY_CAR` stay, as the default look.
- The scene gets the car built from the look when a race, the menu or the builder's test drive opens; a look changed later takes effect from the next scene shown.
- The race button's colour (`RACE_BUTTON`) stays red, whatever the car: it is the game's colour, not the car's.
- The player's own ghost is drawn with the look the player has when that race starts, at 40% opacity as now; it holds positions only, so it carries no look of its own.
- The stored look is read with a closed list per part (only the known words match, so a stray key such as `__proto__` reads as the default), as `size` and `controls` are read today; the settings entry's "same" check also compares `look`, so a look-only change is written.
- The look is in no server call and no leaderboard payload ([[spec-13-02-look-on-account]] adds the account part); a unit test holds that the rules never read it.
- Contrast of black on violet and yellow on white is left as set above, to retune after trying; the screen's own checks are in [[spec-13-03-car-screen]].
- The tyre marks, shadow and fall animation are unchanged.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic? | A new epic, car looks ([[epic-13]]). |
| 2 | Where is the look kept? | At the account level; someone not logged in can still change it, and it stays on the phone ([[spec-13-02-look-on-account]]). |
| 3 | Are all 48 free? | Yes, nothing is unlocked. |
| 4 | Who sees it? | Only the player: their car and their own ghost, dimmed; board ghosts unchanged. |

Review round 1 (2026-12-18): nothing open. Split on 2026-12-18 (the Car screen moved to [[spec-13-03-car-screen]]); no rule or decision changed.

## Acceptance scenarios
- **Default.** Given a phone with no stored look, when a race starts, then the car is red with a white single stripe, as before.
- **All 48.** Given every combination, then each builds a car with the right body colour and pattern parts (unit test on `makeCar`).
- **In the race.** Given a stored look of violet, yellow and cross, when a race starts, then the car is violet with a yellow cross.
- **Own ghost.** Given a best time and a stored violet look, when a race starts with the ghost on, then the ghost is the violet car at 40% opacity.
- **Board ghost.** Given a leaderboard ghost chosen, then it is still the flat light blue.
- **Kept.** Given a stored look, when the page is reloaded, then the same look shows in the menu and in a race.
- **Bad value.** Given a stored look with an unknown colour word, then that part reads as the default and nothing breaks.
- **No effect on play.** Given any look, then the car's speed, grip, size, fall and times are the same (unit test: the look is not read by the rules).

## Definition of done
- [x] each scenario passes as a test, written first (unit tests on `makeCar` and the stored look; Playwright on Android and iPhone for the race, the menu and the ghost, with the look set in storage)
- [x] `docs/current/look.md` describes the look
- [x] `make check` passes
