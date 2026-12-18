---
type: spec
status: Complete
epic: "03"
updated: 2026-12-18
---
# Spec 03-03: a clear Race button

**Status:** Complete — 2026-12-13
**Epic:** [[epic-03]]
**Deliverable:** the look of the menu's Race button and the builder's: the toy car's red, size and label, in `src/style.css` and `index.html`.
**Pass:** later

## Outcome
On the menu, the way to start racing is obvious at a glance: one big coloured button that says what it will start. The builder's Race button looks the same.

## Out of scope
A restyle of the rest of the menu or of other screens, tapping a track to start it straight away, a track preview, changes to the finish or pause screens.

## Contract
**Provides:** `RACE_BUTTON` (the toy car's red, in `src/game/cars.js`) and the label rule: "1 lap" or "N laps" for a lap track, the track's name alone for A to B.

**Needs:** [[spec-02-03-race]] for the menu and [[spec-02-04-builder]] for its Race button. Written after the build, from the code as shipped.

## Business rules
- **One main action** (owner answer #5): the menu has one big coloured "▶ Race" button at its bottom right, inside the safe area. It is the largest button on the menu and the only one in colour.
- **It names the choice:** under "▶ Race", a second line says what it starts: the track's name, then " · 3 laps" (or 1 lap, 2 laps…) for a lap track. It updates as soon as the track or laps change.
- **Long names** (owner answer #15): the second line stays one line. A name too long to fit is cut with "…", and " · N laps" always shows in full.
- **Unfinished track:** with an unfinished saved track chosen, the button is disabled and its second line reads "Unfinished track".
- **Secondary actions:** Edit, Copy, Delete track and New track stay on the menu and work as before, drawn smaller and plainer than Race, so they read as secondary.
- **The builder's Race** uses the same colour and "▶ Race" label; it stays disabled until the track is valid, as today.
- Tapping anywhere on the button starts the race, on `pointerdown`, as today.

## Decided by the agent
- The colour is the toy car's red, darkened if needed so the white text has at least 4.5 to 1 contrast; disabled, it is grey at half opacity.
- The menu's Race button is at least 64 pixels tall and 200 wide; the builder's keeps its place but takes the colour and label.
- Secondary buttons are 44 pixels tall with smaller text; New track sits with Edit, Copy and Delete track in one row.
- A lap track shows "1 lap" for one and "N laps" otherwise; an A to B track shows only its name.
- The track and laps choices keep their current look: chosen is white, the rest outlined.
- The track name is put in as text (`textContent`), never as HTML.
- Race acts only while the menu shows and the choice is valid; two fingers or a second `pointerdown` before the screen switches start one race.
- Taps are ignored for 300 ms after the menu appears, so a double tap on Menu never lands on Race; this spec brings the guard itself rather than waiting for [[spec-03-02-settings]].
- The race reads the chosen track and laps at the moment of the tap, never the button's text.
- The builder's Race keeps checking that it is enabled when tapped; a tap or Enter on it while disabled does nothing.
- Screen readers hear "Race, Short loop, 3 laps"; the ▶ is hidden from them.
- Existing browser tests find Race by a name starting with "Race"; none is weakened.
- The menu's Race is fixed at the bottom right inside the safe area; the track list scrolls in its own column and stays clear of it.
- The laps row stays above the secondary row; the menu message shows under the secondary row, as today.
- The car's red (`0xe63946` in `src/game/cars.js`) gives white text about 4 to 1 (two hand estimates, 4.0 and 4.2, unconfirmed; the unit test holds the number), so it is darkened; the value lives in one place and both Race buttons use it.
- The menu's "· unfinished" note on track names stays.
- A-020 in `docs/decisions/agent.md` records one coloured Race and how long names are cut.
- Enter on the menu (A-019) gets the same 300 ms guard, ignores held-key repeats and does nothing while Race is disabled.
- One shared tap-guard helper: whichever of this spec and [[spec-03-02-settings]] lands first adds it, the other reuses it.
- The name sits in its own span, isolated for text direction (`dir="auto"`) and kept on one line, so no right-to-left character, newline or hand-edited long name can move or hide " · N laps".
- If the chosen saved track is deleted or can no longer be read, the choice falls back to "Short loop" and the second line updates at once.
- Disabled, screen readers hear "Race, Unfinished track".
- Smaller secondary buttons and New track joining the Edit, Copy and Delete row count as "secondary" in owner answer #5.

## Answered by the owner (2026-12-13)
| # | Question | Answer |
| --- | --- | --- |
| 5 | Play button | One big coloured "▶ Race" at bottom right naming the choice ("Short loop · 3 laps"); Edit, Copy, Delete and New become secondary; the builder's Race matches |
| 15 | How does a long track name fit on the button's second line? (review round 1) | One line; the name is cut with "…" and " · N laps" always shows |

## Acceptance scenarios
- **Obvious.** Given the menu on both emulated phones, when it opens, then the Race button is the largest button on screen, sits at the bottom right inside the safe area, and reads "▶ Race" and "Short loop · 3 laps" (browser test).
- **Follows the choice.** Given the menu, when "A to B" is chosen, then the second line reads "A to B"; when "Long loop" and 1 lap are chosen, it reads "Long loop · 1 lap" (browser test).
- **Long name.** Given a saved lap track with a 30-character name, when it is chosen, then the second line is one line, ends in " · 3 laps" and the name is cut with "…" (browser test).
- **No double tap through.** Given the finish screen, when Menu is tapped twice quickly, then the menu shows and no race starts (browser test).
- **Unfinished.** Given an unfinished saved track is chosen, when the menu shows it, then Race is disabled and reads "Unfinished track" (browser test).
- **Starts the race.** Given the menu, when Race is tapped, then the countdown starts on the chosen track and laps (browser test, as today).
- **Readable.** Given the Race colour, when its contrast with white is measured, then it is at least 4.5 to 1 (unit test).
- **Builder matches.** Given a valid track in the builder, when it shows, then its Race button has the same colour and "▶ Race" label (browser test).

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] [[racing]] and [[builder]] in `docs/current/` describe the new Race button
- [x] `make check` passes

## Status notes
- 2026-12-18: the owner played the game on real devices and confirmed the manual checks of this spec are done: the Race button reads well; the contrast ratio itself is held by the unit test.
