---
type: spec
status: Specified
epic: "13"
updated: 2026-12-18
---
# Spec 13-01: car look

**Status:** Specified — 2026-12-18
**Epic:** [[epic-13]]
**Pass:** later: it changes the car, which is shipped as a red toy with a white stripe ([[look]]); the changes are optional and that look stays the default.

## Outcome
A player opens a **Car** screen from Settings, sees their car large, and picks:
- a **primary colour** (the body): red, green, blue or violet;
- a **secondary colour** (the pattern's): black, white or yellow;
- a **pattern**: none, single, double or cross.

The choice shows at once on the large car, and then on the car in every race, in the menu and on the player's own ghost (the best-time ghost, dimmed as now). It is kept on the phone and still there after a reload, guest or not. Today's car is **red, white, single**, and a phone that never opens the screen keeps it.

## Out of scope
- Keeping the look on the server with the account: [[spec-13-02-look-on-account]].
- Other players seeing it: a board ghost stays the flat light blue ([[racing]]).
- Unlocks, more colours, more patterns, other car shapes.
- Wheels and windscreen change nothing.

## Business rules
- **48 looks, all free:** 4 primary × 3 secondary × 4 patterns, each from the start (owner answer #3).
- **Default:** red, white, single; a missing or unreadable stored look is the default.
- **Patterns** (seen from above, nose up, on the body; the windscreens are drawn over them):
  - none: the body alone; the secondary choice is kept but has no effect and its row shows as unused;
  - single: one stripe along the middle, as today;
  - double: two thinner stripes, either side of the middle;
  - cross: the single stripe plus one band across the middle.
- **Colours are named, not numbered, in storage:** the stored look is `{ primary, secondary, pattern }` as the words above, so a shade can be retuned without moving saved looks. The shades are in `src/game/cars.js`.
- **Rules untouched:** the look is drawing only; driving, grip, size, the fall, times and checks never read it.
- **The car's shape and size do not change**, so every body colour, stripe and pattern fits the same box.
- **Distinct by more than colour:** the selected colour has a ring and a tick, never a colour change alone; a pattern's button shows the pattern.
- **Back** returns to Settings; Esc is Back.
- **A bad stored value** (an unknown word, a missing part) falls back to the default for that part only.

## Decided by the agent
- The Car screen is a panel like Settings (the world's 640-pixel panel over the dimmed screen), opened by a "Car" row with a small preview at the end of Settings' rows; it has a large car at the left and, on the right, three rows: Primary (4 swatches), Secondary (3 swatches), Pattern (4 pictured buttons). On a short phone (640 by 320) the rows scroll beside the car. The preview shows the car alone on the table colour, nose up, still.
- Shades (set by me, change after trying): red `#e63946` (today's), green `#2a9d44`, blue `#2f7de1`, violet `#7b3fc4`; black `#1a1a1a`, white `#ffffff`, yellow `#ffd60a`. The windscreen stays `#1d3557`; blue is lighter than it so the glass still reads.
- Pattern shapes in tiles (the car is 0.18 by 0.32): single 0.04 × 0.30 as today; double two of 0.03 × 0.30 at ±0.04 across; cross the single stripe plus a band 0.16 × 0.03 at 0.02 along, between the two windscreens.
- Swatch and pattern buttons are at least 44 by 44 pixels, with a name for a screen reader.
- The look is a `look` entry of the settings entry (`src/storage.js`), with no format bump: an entry without one reads as the default. The settings entry's `v` stays.
- `src/game/cars.js` gains `makeCar(look)` (pure: the toy car with the body, stripes and pattern parts for that look, the rest as `TOY_CAR`), so the unit test holds the parts and the renderer only draws them. `CARS`/`TOY_CAR` stay, as the default look.
- The scene gets the car built from the look when a race, the menu or the builder's test drive opens; changing the look takes effect from the next scene shown (the Car screen's own preview redraws at once).
- The race button's colour (`RACE_BUTTON`) stays red, whatever the car: it is the game's colour, not the car's.
- The player's own ghost is drawn with the look the player has when that race starts, at 40% opacity as now; it holds positions only, so it carries no look of its own.
- The stored look is read with a closed list per part (only the known words match, so a stray key such as `__proto__` reads as the default), as `size` and `controls` are read today; the settings entry's "same" check also compares `look`, so a look-only change is written.
- The look is in no server call and no leaderboard payload (spec 13-02 adds the account part); a unit test holds that the rules never read it.
- Contrast of black on violet and yellow on white is left as set above, to retune after trying; an e2e check holds that the Car screen scrolls and its buttons stay at least 44 pixels on a 640 by 320 phone.
- The tyre marks, shadow and fall animation are unchanged.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic? | A new epic, car looks ([[epic-13]]). |
| 2 | Where is the look kept? | At the account level; someone not logged in can still change it, and it stays on the phone ([[spec-13-02-look-on-account]]). |
| 3 | Are all 48 free? | Yes, nothing is unlocked. |
| 4 | Who sees it? | Only the player: their car and their own ghost, dimmed; board ghosts unchanged. |

Review round 1 (2026-12-18): nothing open.

## Acceptance scenarios
- **Default.** Given a phone that never opened the Car screen, when a race starts, then the car is red with a white single stripe, as before.
- **Open and back.** Given Settings, when Car is tapped, then the Car screen shows the car large with the three rows and the current choices marked; Back (or Esc) returns to Settings.
- **Primary.** Given the Car screen, when green is tapped, then the large car's body is green and green is marked.
- **Secondary and pattern.** Given blue and double chosen, when black is tapped, then the stripes turn black.
- **None.** Given pattern none, then the body shows no stripe and the secondary row is marked unused; choosing a pattern again shows it in the kept secondary.
- **All 48.** Given every combination, then each builds a car with the right body colour and pattern parts (unit test on `makeCar`).
- **In the race.** Given violet, yellow and cross chosen, when a race starts, then the car is violet with a yellow cross.
- **Own ghost.** Given a best time and a violet car, when a race starts with the ghost on, then the ghost is the violet car at 40% opacity.
- **Board ghost.** Given a leaderboard ghost chosen, then it is still the flat light blue.
- **Kept.** Given a look chosen, when the page is reloaded, then the same look shows in the menu and in a race.
- **Bad value.** Given a stored look with an unknown colour word, then that part reads as the default and nothing breaks.
- **No effect on play.** Given any look, then the car's speed, grip, size, fall and times are the same (unit test: the look is not read by the rules).

## Definition of done
- [ ] each scenario passes as a test, written first (unit tests on `makeCar` and the stored look; Playwright on Android and iPhone for the screen and the race)
- [ ] `docs/current/look.md` and `docs/current/settings.md` describe the look and the Car screen
- [ ] `make check` passes
