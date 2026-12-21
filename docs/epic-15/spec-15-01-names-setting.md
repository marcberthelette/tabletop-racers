---
type: spec
status: Specified
epic: "15"
updated: 2026-12-21
---
# Spec 15-01: other racers' names setting

**Status:** Specified — 2026-12-19
**Epic:** [[epic-15]]
**Pass:** later (changes the shipped live race and Settings)
**Deliverable:** frontend: the Settings row and the name labels in the live race

## Outcome
A player chooses how the other racers' names show in a live race: Small, Big or Off. Today every name shows at one size, which is Big.

## Out of scope
- The names in the lobby room list stay as they are.
- The player's own name is never drawn in the race, as now.
- Nothing is sent to the server differently.
- Solo races and ghosts have no names and get no setting.

## Contract
- **Provides:** the `names` setting, to [[spec-15-09-spectator-screens]].
- **Needs:** the settings entry `tabletop-racers:settings` (first built by [[spec-03-02-settings]]; today `{ v: 1, size, controls, nextTile, ghost, look }`, the `Settings` type in `src/storage.js`), with a new field `names`, one of `small`, `big`, `off`. The name labels of [[spec-14-04-live-race]] are `setNames` and `TAG` in `src/render/scene.js`.
- **Needs from the server:** nothing.

## Business rules
- The default is `big`. A missing or unknown value reads as `big`, like the other settings.
- `big` draws the label at its current size (`TAG.size`). `small` draws it at 60% of that. `off` draws no label.
- The choice applies at once in a live race, including while the pause panel is open.
- It changes only the labels of other members.
- It is saved in the same entry through `src/storage.js`, written on each tap, like On-screen controls.

## Decided by the agent
- Small is 60% of the Big label.
- The row, "Other racers' names", sits between "Next tile" and "On-screen controls", as a joined switch of three (Small, Big, Off).
- On a short phone the rows scroll inside the panel, as now.
- The row shows on every Settings screen, including from a solo pause menu; solo races have no names, so nothing changes in them.
- The whole label, text and outline, scales to 60% and keeps its place above the car.
- `names` is added to the "unchanged" comparison in `createSettings.set`; the Saved test starts from an existing entry.
- The saved value applies when a race or a new scene starts, as well as on a tap.
- The switch behaves as the others do: `aria-pressed`, Tab and Enter, and the 300 ms tap guard.
- An older cached tab that saves settings drops the field, which then reads as Big.
- [[settings]] in `docs/current/` describes the new row.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Small names at 60% of Big, with the row between Next tile and On-screen controls? | Yes, keep both. |

## Acceptance scenarios
- **Default is Big.** Given a player with no saved setting, when another racer is in a live race, then their name shows at the Big size.
- **Small.** Given Small is chosen, when another racer is in the race, then their name shows at 60% of the Big size.
- **Off.** Given Off is chosen, when racers are in the race, then no name is drawn over any other car and the pause panel still opens.
- **Saved.** Given Off is chosen and the game is reloaded, then Settings shows Off.
- **Unknown value.** Given the saved value is "huge", then Settings shows Big.

## Definition of done
- [ ] Each scenario passes as a test, written first.
- [ ] `make check` passes.
