---
type: spec
status: Specified
epic: "07"
updated: 2026-12-13
---
# Spec 07-02: pause, finish and settings as panels

**Status:** Specified — 2026-12-13
**Epic:** [[epic-07]]
**Pass:** later

## Outcome
Pausing, finishing and opening Settings show the same world-themed card as the menu, smaller, over the race lightly dimmed; on the finish card the time is the biggest thing.

## Out of scope
New buttons or results, a lap-by-lap table, track pictures, the builder (spec 07-03), changes to what any button does.

## Business rules
- **The same panel** as [[spec-07-01-menu-panel]]: the world's card, sized to its content, centred, with the race dimmed about 30% behind it (owner answers #1, #2, #6).
- **Pause:** the title "Paused", then Resume as the main action in the accent colour, and Restart, Settings and Menu as secondary buttons.
- **Finish:** "Finished", the time large, "New best!" as a badge when it is one, then the best lap (lap races) and the best so far; Race again as the main action and Menu as secondary.
- **Settings:** its rows and the preview of the driving buttons in the same card; the preview stays where the buttons sit in a race. Back is the main action.
- **Everything works as today:** same buttons, same keyboard, focus and tap-guard rules, same pause behaviour.
- **The owner looks first** (owner answer #4): `guarded`, open until the owner has seen it on a phone.

## Decided by the agent
- The cards reuse 07-01's panel properties; no new world data.
- The finish time is 44 pixels bold; the badge is the accent colour with white text, at least 4.5 to 1.
- Main actions use the same style as the menu's Race button, smaller (48 pixels high); secondary buttons are outlined in the panel's border colour.
- The same 150 ms fade and rise, none under "reduce motion".
- The HUD (timer, laps) stays visible above the dim while paused.

## Answered by the owner (2026-12-13)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Panel look | A cream card: dark text, rounded corners, soft shadow |
| 2 | How much shows behind | Lightly dimmed, about 30% |
| 4 | Owner looks first | Yes: `guarded`, waits for the owner's look on a phone |
| 6 | Other worlds | The panel matches the world, from the world's data |

## Acceptance scenarios
- **Pause card.** Given a paused race on both emulated phones, when the pause menu shows, then it is a card smaller than the screen, the race shows around it, and Resume is the accent-coloured main action (browser test).
- **Finish card.** Given a finished race with a new best, when the finish screen shows, then the time is the largest text in the card and "New best!" is a badge (browser test).
- **Settings card.** Given Settings from the menu and from the pause menu, when it shows, then its rows are in the card and the button preview is at the bottom of the screen (browser test).
- **Works as before.** Given the pause, finish and settings screens, when every button and key is used, then each does what it did before (existing browser tests pass).
- **Owner's look.** Given the pull request, when the owner has seen it on a phone, then they approve it before it merges (owner check).

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] The owner has seen it on a phone and approved it
- [ ] [[racing]] and [[settings]] in `docs/current/` describe the cards
- [ ] `make check` passes
