---
type: spec
status: Specified
epic: "15"
updated: 2026-12-21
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
- **Needs:** the Settings screen ([[settings]]), the Account screen ([[server]]) and their Back paths (today they lead only to the menu, pause or finish screens, so this spec adds the way back to the room); the room from [[spec-14-03-lobby-screens]]; the Map button from [[spec-15-04-map-window]] (this spec is built after it).
- **Provides:** the room's title-row buttons, to [[spec-15-09-spectator-screens]].

## Business rules
- The room's title row has the Account and Settings buttons in the same place and order as the menu's title row.
- Settings or Account opened from the room returns to the room on Back, with the same members and state. The lobby's socket stays open the whole time.
- Esc in Settings or Account returns to the room, as Back does.
- A change of look in Account during a lobby applies at the next join.
- Leave shows "Leave the lobby?" as a dialog over the room, with the room dimmed behind it. Stay closes the dialog and keeps the lobby. Leave closes the lobby and returns to the menu.
- Esc in the dialog is Stay.
- A race start or the lobby's end closes Settings, Account, any pop-up over them and the leave question, and shows the race or the notice at once.
- Account opened from the room does not show the Leaderboard (🏆) icon.
- A new name after Log in, New, Log out or Opt out in the room shows at the next join, as a new look does.
- The dialog's buttons are at least 44 pixels high.

## Decided by the agent
- Esc in the leave dialog means Stay (as Esc means Back elsewhere).
- Changing the look in Account during a lobby takes effect at the next join, not at once.
- A "room" origin brings Back, Esc and switching between Settings and Account (and Car and its pop-ups) back to the room.
- The "?" (What's new) stays as it is; its Reload button counts as leaving, as a reload does today.
- Lobby updates do not take focus while another screen covers the room, so the keyboard stays open during PIN entry.
- The room is `inert` behind the leave question, and taps are ignored for 300 ms when it opens, so a double tap on Leave cannot also confirm it.
- The room's title row, and the icons' screen-reader names and name tip, match the menu's.
- [[multiplayer]], [[settings]] and [[server]] in `docs/current/` are updated.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | The race starts while Settings, Account or the leave question is open. What happens? | They close and the race shows. |
| 2 | Does Account opened from the room keep the Leaderboard icon? | No, it is hidden there. |
| 3 | A new name after logging in from the room shows when? | At the next join. |

## Acceptance scenarios
- **Settings from the room.** Given Ana is in a lobby, when she taps Settings and then Back, then the room shows with the same members and she is still in the lobby.
- **Account from the room.** Given Ana is in a lobby, when she taps Account and then Back, then the room shows with the same members.
- **Leave, then Stay.** Given Ana taps Leave, when she taps Stay, then the dialog closes, the room is still showing, and she is still in the lobby.
- **Leave, then Leave.** Given Ana taps Leave, when she taps Leave in the dialog, then she returns to the menu and the others see her leave.
- **Esc is Stay.** Given the leave dialog is open, when Esc is pressed, then it closes and the room stays.
- **The race wins.** Given Ana has Settings open from the room, when the race starts, then Settings closes and the race shows.
- **No board from the room.** Given Ana opens Account from the room, then no Leaderboard icon shows.
- **The name waits.** Given Ana logs in from the room, then the member list keeps her old name until she joins again.

## Definition of done
- [ ] Each scenario passes as a test, written first (`e2e/lobby.spec.js`).
- [ ] `make check` passes.
