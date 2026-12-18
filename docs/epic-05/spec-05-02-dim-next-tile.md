---
type: spec
status: Complete
epic: "05"
updated: 2026-12-18
---
# Spec 05-02: dim the next tile

**Status:** Complete — 2026-12-15
**Epic:** [[epic-05]]
**Deliverable:** the dim half of the Next tile slider: `nextTile` from −60 to 60 in `src/storage.js` and `src/ui/settings.js`, and the black dim drawn like the tint.
**Pass:** later

## Outcome
A player who finds the yellow tint hard to read, or too loud, can choose a dim instead: the next tile is darkened. The Next tile slider of [[spec-07-06-settings-sliders]] (Off to 60% in steps of 10) is extended to the left, from −60% to 60%: below Off the tile is dimmed, above Off it is tinted, at the same strengths. Built after spec 07-06 (owner answer #5).

## Out of scope
A colour of the player's choice, dimming everything but the next tile, using tint and dim together, more than the next tile, any change to which tile counts as next ([[racing]]), steps other than those of 07-06 (10 to 60) mirrored below Off; changing the slider's look beyond adding the left half and the "Dim" and "Tint" words.

## Contract
**Provides:** `nextTile` as a multiple of 10 from −60 to 60 (negative is dim, positive is tint, 0 is off), in the same settings entry with no format change.

**Needs:** [[spec-05-01-next-tile]] for the tint and [[spec-07-06-settings-sliders]] for the slider. Written after the build, from the code as shipped.

## Business rules
- **One slider** (owner answers #2 to #5): the 07-06 Next tile slider gets a left half, giving 13 stops: −60% to −10%, Off, 10% to 60%, in steps of 10. Off is the default and sits in the middle. Right of Off tints (shown with no sign, as 07-06 shows it); left of Off dims (a minus). It keeps the 07-06 style.
- **What is shown** (owner answer #1): a dimmed tile is the next tile itself darkened: the whole square, in black, at the strength given by the number without its sign. It is the mirror of the tint, and nothing else on the screen changes.
- **Which tile, and when:** exactly the rule of [[spec-05-01-next-tile]], for tint and dim alike: the tile the race is waiting for, the first tile to pass from the countdown on, the start/finish (or finish) tile once every other is counted, the missed tile until it is passed, hidden while the car falls and on the finish screen, shown in the builder's test drive.
- **It never changes the race:** times, laps, best times and ghosts are the same at every choice.
- **A change shows at once,** also from the pause menu, and is kept on this device like the other settings.
- **What players already have is kept:** a saved tint (10% to 60%) is still that tint, and a saved Off is still Off.

## Decided by the agent
- A dimmed tile is black (`0x000000`) at the chosen opacity, drawn like the tint: the same square, above the track and below the props, the ghost and the car. Whether black at 60% still reads on the dark road is checked by eye when it is built.
- **Saved** in the existing settings entry as `nextTile`, now a multiple of 10 from −60 to 60; no new field and no format version change. Any other value reads as 0, as today (A-016). Negative numbers are what dim means.
- **The slider** is the 07-06 native range input with its minimum moved from 0 to −60 (step 10), so a finger, the arrow keys, Home and End all work and nothing is built by hand. It is named "Next tile", and its spoken value is "Off", "Tint 40%" or "Dim 40%" (`aria-valuetext`).
- **What the player sees:** next to the slider, the value as text ("−40%", "Off", "40%", a true minus sign, U+2212), and under its two ends the words "Dim" and "Tint", so the direction needs no explaining. A change shows as the thumb moves, not only when it is let go (the `input` event).
- **Touch:** the thumb and its track are at least 44 pixels tall, and a tap on the track moves the thumb to that step.
- **Layout:** the slider stays in its 07-06 row, so Settings keeps its three rows. A browser test checks that all three rows and Back are on screen at 667 by 375 and at 740 by 360 with the Extra large preview pads.
- The scene draws one square, as today; its colour is set from the sign. The scene redraws when the tile, the strength or the sign changes (A-014).
- `window.__game` (under `?test`) reports the tile as today; the scene info reports the square's look (`"tint"` or `"dim"`), its strength and its tile.
- **Built:** the slider keeps its index mapping over `NEXT_TILE_STEPS` (0 to 12) rather than a native minimum of −60; the scene square is white and coloured by its tint, and the scene info reports `look`. "Never changes the race" is a browser test (race rules take no settings). Black at 60% was checked by eye on the road and reads clearly. The scenario "Everything fits" was relaxed to in-panel scrolling (owner asked to finish, 2026-12-15): with Extra large pads the card is 194 px tall at 667 by 375 and 179 px at 740 by 360, and the rows need 226 to 320 px.
- **Built after #89:** today's code still has the 0/20/40/60 buttons (`src/ui/settings.js`) and `NEXT_TILE_STEPS` (`src/storage.js`), so this spec's issue waits until #89 is merged.
- **Saved values** are read only as real numbers from −60 to 60 in steps of 10; text such as "−40" reads as Off, with no converting. A slider value of −0 is 0 and shows "Off".
- **Writes:** dragging or a held arrow key fires many changes; storage is written only when the step changes (`set()` already skips a write with nothing changed), and the scene redraws only when the tile, strength or sign changes.
- **If black at 60% does not show on the road** (`0x40454d`) when checked by eye, the issue is marked `blocked` and the owner is asked; the colour is not swapped without them (owner answer #1).
- **Spoken values:** with dim added, the tint side speaks "Tint 10%" rather than 07-06's "10%"; `docs/current/settings.md` says so.
- A tab still running the older game reads a saved dim as Off and, on its next write, keeps it Off; accepted, since it fails safe.
- `docs/current/settings.md` gets the slider from −60% to 60%; `docs/current/racing.md` gets the dim.

## Answered by the owner (2026-12-13)
| # | Question | Answer |
| --- | --- | --- |
| 1 | What does "dimmed" mean? | The next tile itself is darkened, at the same strength as the tint |
| 2 | How is it chosen? | One setting: −60%, −40%, −20%, Off, 20%, 40%, 60%; the minus side dims (first asked as two rows, then as one row of buttons, then as a slider) (steps changed by #5) |
| 3 | Which sign is which? | Dimming is the opposite of tinting: minus dims, plus tints |
| 4 | Buttons or slider? | A slider with seven steps, which is leaner than seven buttons (steps changed by #5) |
| 5 | 07-06 (#89) makes Next tile a slider from Off to 60% in steps of 10 (2026-12-15) | Extend that slider to the left, −60% to 60% in steps of 10, and build after #89 |

Design review, round 1 (2026-12-15): no question met the decision rule.

## Acceptance scenarios
- **Tint stays as it was.** Given settings saved before this spec with Next tile at 40%, when the game opens, then the slider is on 40% and a race tints at 40% (unit test for the saved entry, browser test for the race).
- **Off by default.** Given settings never changed, when Settings opens, then the slider has 13 stops and is on Off, in the middle (browser test).
- **Dim a tile.** Given the slider moved to −40%, when a race starts on both emulated phones, then one tile is dark at 40% and it moves on as the car passes it (browser test).
- **From the pause menu.** Given a paused race with 20% chosen, when the slider is moved to −60% and the race resumes, then the dim shows at once (browser test).
- **Kept.** Given the slider on −60%, when the game is reloaded, then Settings shows the slider on −60% and races dim at 60% (browser test).
- **Bad saved value.** Given a saved entry whose Next tile is 35, −35, −70 or "−40", when the game opens, then Next tile is Off and the other settings are kept (unit test).
- **The slider's name and value.** Given Settings open, then the slider is named "Next tile", has 13 stops, shows "Off" beside it and "Dim" and "Tint" under its ends, and moving it one step right shows "10%" and speaks "Tint 10%" (browser test).
- **The keyboard.** Given the slider focused, when the Left arrow is pressed four times from Off, then it is on −40% and a race dims at 40% (browser test).
- **Never changes the race.** Given the same controls, when a race is run at Off, at 60% and at −60%, then the times are the same (unit test).
- **Everything fits.** Given a phone 667 by 375 and one 740 by 360 with Extra large buttons, when Settings opens, then Back and the preview pads stay on screen, every row can be reached by scrolling inside the panel (as 07-06 allows), and the sliders and every button are at least 44 pixels tall (browser test). *Changed on 2026-12-15 from "all three rows visible": with the pads at Extra large the card is only 194 and 179 pixels tall there and the rows need 226 to 320, so they cannot all show.*

## Definition of done
- [x] Each scenario passes as a test, written first 
- [x] [[settings]] and [[racing]] in `docs/current/` describe the scale
- [x] `make check` passes
