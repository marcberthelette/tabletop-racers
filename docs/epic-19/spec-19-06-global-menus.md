---
type: spec
status: Complete
epic: "19"
updated: 2026-12-23
---
# Spec 19-06: Account and Settings

**Status:** Complete — 2026-12-23
**Epic:** [[epic-19]]
**Pass:** later: changes something shipped
**Deliverable:** frontend: the global menus and the screens under them

## Outcome
Account, Settings, Car, Log in, New account and What's new are full screens that fit a small phone.

## Out of scope
New settings, portrait layouts, a new visual style.

## Contract
Needs: the frame of [[spec-19-01-track-picker]]. [[spec-19-02-race-screen]] takes Opponents and level out of Settings and the Leaderboard icon off Account. Mockup: `docs/ui-revamp/v5-sheet-global.png`. Takes over nothing new from the server.

## Business rules
- Sync is an on/off switch (on is today's Sync, off is Pause); Opt out is its own button and still asks first.
- Settings keeps Button size, On-screen controls, Other racers' names and Next tile, and its button preview is visible.
- What's new opens from Settings. Account opens from everywhere it does by then: the main menu, Settings, the Race screen, the builder's Publish, the lobby room and after the 8th race.
- `public/privacy.html` and its test say "Sync off" where they say "Pause".
- Create account keeps the line "Times set on this phone will be sent to this account" beside the PIN note.
- Car keeps today's colours and patterns; the mockup's are examples.

## Decided by the agent
- Where the mockup and this text differ, the text wins.
- A race start or a lobby's end closes these screens; Log in and Create account scroll so the fields stay reachable above the phone keyboard; a call left running finishes and Account shows the result.
- Delete my times and Log out, like Opt out, check after the confirm that the player is still logged in; the privacy test looks for "Sync off stops sending".
- Settings opened from pause shows only Back; from the lobby room it keeps today's icons. Account and Settings switch between each other, and Back returns to the screen that first opened them.
- The switch is labelled "Sync my best times"; guests see no switch, Delete my times, Log out or Opt out.
- The 8th-race question, Account's status lines and What's new's build time, newer-version line and tooltip stay as today.
- The button preview keeps its real size at all four steps; the rows scroll if needed.
- Log in and Create account are full screens; the PIN is 6 digits, cleared on every exit; the 300 ms tap guard and one call at a time stay.
- Opt out checks after the confirm that the player is still logged in.
- Next tile is three choices, Off, Dim and Tint, at one strength of 30% (the 13-stop slider goes, as in the approved mockup). A saved value below zero reads as Dim, above zero as Tint.
- A guest's racer name shows as "<name> (guest)", the name other players see in a lobby.
- "New" is renamed "Create account".
- Changelog entries keep today's text; rewriting them for players is not part of this.
- The Next tile row is reached by scrolling at 568x320: the preview keeps its real size.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Does Account open from everywhere it does? | Yes |
| 2 | Reword "Pause" on the privacy page? | Yes, "Sync off", in this spec |
| 3 | Drop the line about this phone's times on Create account? | No, keep it |
| 4 | Are the Car mockup's colours and patterns examples? | Yes |
| 5 | What does a guest's racer name show? | Their name, marked "(guest)" |

## Acceptance scenarios
- **Sync switch.** Given Sync on, when switched off, then the state is Pause and nothing is deleted.
- **Opt out.** Given a member, when Opt out is confirmed, then it behaves as today.
- **Account fits.** Given 568x320, then Account shows without scrolling.
- **Preview.** Given 568x320, then Settings shows the button preview.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] The screens of this spec are in the layout test of [[spec-19-01-track-picker]] and pass it at all three sizes
- [x] `docs/current/` says how these screens work now
- [x] `public/privacy.html` says "Sync off"
- [x] `make check` passes
- [x] The owner has approved a mockup of each screen (2026-12-22)