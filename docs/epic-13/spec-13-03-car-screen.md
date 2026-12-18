---
type: spec
status: Complete
epic: "13"
updated: 2026-12-18
---
# Spec 13-03: car screen

**Status:** Complete — 2026-12-18
**Epic:** [[epic-13]]
**Deliverable:** the Car screen opened from Settings: `src/ui/car.js` and `src/ui/car-svg.js`, with a large car, swatches for the two colours and four pictured patterns.
**Pass:** first: it builds a screen that is not shipped; it only sets the look of [[spec-13-01-car-look]], which must be built first.

## Outcome
A player opens a **Car** screen from Settings, sees their car large, and picks the primary colour, the secondary colour and the pattern of [[spec-13-01-car-look]]. The choice shows at once on the large car and is kept on the phone, so the next race, the menu and the player's own ghost show it.

## Out of scope
- The 48 looks, how they are drawn and stored: [[spec-13-01-car-look]].
- Keeping the look on the server with the account: [[spec-13-02-look-on-account]], which sends the look when this screen's choice changes.
- Unlocks, more colours, more patterns, other car shapes.

## Contract
**Provides:** the player's choice of look, shown at once and kept on the phone; [[spec-13-02-look-on-account]] sends it when it changes.

**Needs:** [[spec-13-01-car-look]] for the lists and the storage, and [[spec-03-02-settings]] for the screen it opens from. Written after the build, from the code as shipped.

## Business rules
- **Three rows:** Primary (red, green, blue, violet), Secondary (black, white, yellow) and Pattern (none, single, double, cross); one choice marked in each.
- **Distinct by more than colour:** the selected colour has a ring and a tick, never a colour change alone; a pattern's button shows the pattern.
- **None:** with pattern none the secondary row shows as unused; the secondary choice is kept, and choosing a pattern again shows it.
- **Back** returns to Settings; Esc is Back.
- **A choice is kept at once:** each tap writes the look to the phone ([[spec-13-01-car-look]]); there is no Save.
- **The rules never read it:** the screen changes the look only, never driving, size or times.

## Decided by the agent
- The Car screen is a panel like Settings (the world's 640-pixel panel over the dimmed screen), opened by a "Car" row with a small preview at the end of Settings' rows; it has a large car at the left and, on the right, three rows: Primary (4 swatches), Secondary (3 swatches), Pattern (4 pictured buttons). On a short phone (640 by 320) the rows scroll beside the car. The preview shows the car alone on the table colour, nose up, still.
- Swatch and pattern buttons are at least 44 by 44 pixels, with a name for a screen reader.
- The preview is a small SVG built from `makeCar`'s parts (`src/ui/car-svg.js`), so the engine stays in `src/render/`; the screen's own preview redraws at once; a race, the menu or the builder's test drive shows a changed look from the next scene shown.
- An e2e check holds that the Car screen scrolls and its buttons stay at least 44 pixels on a 640 by 320 phone.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic? | A new epic, car looks ([[epic-13]]). |
| 2 | Where is the look kept? | At the account level; someone not logged in can still change it, and it stays on the phone ([[spec-13-02-look-on-account]]). |
| 3 | Are all 48 free? | Yes, nothing is unlocked. |

Review round 1 (2026-12-18): nothing open, as part of spec 13-01 before the split of 2026-12-18; the rules and decisions here are those of that spec, moved.

## Acceptance scenarios
- **Open and back.** Given Settings, when Car is tapped, then the Car screen shows the car large with the three rows and the current choices marked; Back (or Esc) returns to Settings.
- **Primary.** Given the Car screen, when green is tapped, then the large car's body is green and green is marked.
- **Secondary and pattern.** Given blue and double chosen, when black is tapped, then the stripes turn black.
- **None.** Given pattern none, then the body shows no stripe and the secondary row is marked unused; choosing a pattern again shows it in the kept secondary.
- **In the race.** Given violet, yellow and cross chosen on the screen, when a race starts, then the car is violet with a yellow cross, and still so after a reload.
- **Small phone.** Given a 640 by 320 phone, then the rows scroll and every button is at least 44 by 44 pixels.

## Definition of done
- [x] each scenario passes as a test, written first (Playwright on Android and iPhone)
- [x] `docs/current/settings.md` describes the Car screen
- [x] `make check` passes
