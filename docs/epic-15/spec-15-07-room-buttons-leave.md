---
type: spec
status: Specified
epic: "15"
updated: 2026-12-19
---
# Spec 15-07: Settings and Account in the room, and a leave question that keeps the room

**Status:** Specified — 2026-12-19
**Epic:** [[epic-15]]
**Pass:** later (changes the shipped lobby room)
**Deliverable:** frontend: the room's title row and the leave question

## Outcome
A player in a lobby reaches Settings and Account from the room, in the same place as in the menu. When a player is asked "Leave the lobby?", the room stays on screen behind the question.

## Out of scope
- Changing what Settings or Account contain.
- Changing the room's member list.

## Contract
- **Needs:** the Settings screen ([[settings]]), the Account screen ([[server]]) and their Back paths; the room from [[spec-14-03-lobby-screens]]; the Map button from [[spec-15-04-map-window]] (this spec is built after it).
- **Provides:** none.

## Business rules
- The room's title row has the Account and Settings buttons in the same place and order as the menu's title row.
- Settings or Account opened from the room returns to the room on Back, with the same members and state. The lobby's socket stays open the whole time.
- Esc in Settings or Account returns to the room, as Back does.
- A change of look in Account during a lobby applies at the next join.
- Leave shows "Leave the lobby?" as a dialog over the room, with the room dimmed behind it. Stay closes the dialog and keeps the lobby. Leave closes the lobby and returns to the menu.
- Esc in the dialog is Stay.
- The dialog's buttons are at least 44 pixels high.

## Decided by the agent
- Esc in the leave dialog means Stay (as Esc means Back elsewhere).
- Changing the look in Account during a lobby takes effect at the next join, not at once.

## Acceptance scenarios
- **Settings from the room.** Given Ana is in a lobby, when she taps Settings and then Back, then the room shows with the same members and she is still in the lobby.
- **Account from the room.** Given Ana is in a lobby, when she taps Account and then Back, then the room shows with the same members.
- **Leave, then Stay.** Given Ana taps Leave, when she taps Stay, then the dialog closes, the room is still showing, and she is still in the lobby.
- **Leave, then Leave.** Given Ana taps Leave, when she taps Leave in the dialog, then she returns to the menu and the others see her leave.
- **Esc is Stay.** Given the leave dialog is open, when Esc is pressed, then it closes and the room stays.

## Definition of done
- [ ] Each scenario passes as a test, written first (`e2e/lobby.spec.js`).
- [ ] `make check` passes.
