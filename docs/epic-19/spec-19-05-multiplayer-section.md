---
type: spec
status: Specified
epic: "19"
updated: 2026-12-22
---
# Spec 19-05: the Multiplayer section

**Status:** Specified — 2026-12-22
**Epic:** [[epic-19]]
**Pass:** later: changes something shipped
**Deliverable:** frontend: the lobby screens

## Outcome
The room shows the host's track and drawing with the players' suggestions and their laps, and Start and Leave are never cut off. Mockup: `spec-19-05-room.png`.

## Out of scope
Any server change ([[spec-19-10-suggestions-backend]]), room options.

## Contract
Needs: the frame, `trackSvg` and `openPicker` of [[spec-19-01-track-picker]]; `suggestions`, `back`, `accept` and `decline` of [[spec-19-10-suggestions-backend]]. The other socket messages of [[multiplayer]] are unchanged.

## Business rules
- A guest sees every suggestion, their own marked, with today's waiting, accepted or declined line for the one they are behind.
- The room's picker offers Built in and Mine.
- Account stays in the room's header, beside Settings.
- The word is "Host": "Picked by <host name>".
- The room has no Options button.
- Left column: the track, its laps and who picked it; below, every pending suggestion with its laps and how many are behind it. The host has Accept and Decline on each; a guest can back one.
- Change track (host) or Suggest (others) opens the picker.
- A players button in the header shows the count and how many are ready, and opens the list.
- The lobby code stays in the header. Ready or Start, Spectate and Leave are in the action bar.
- No Leaderboard anywhere in Multiplayer.

## Decided by the agent
- `closePicker()` of [[spec-19-01-track-picker]] closes an open picker on a race start or lobby end, which also close the player list and laps stepper.
- The picker gets the room's laps, with `chosen` matched from the room's code; laps are confirmed once, and the room's track can have its laps alone changed, a track this phone lacks ("Shared track") included.
- "3/4 ready" counts racers, the host as ready, spectators not; the waiting and "Update the game" lines stay.
- Change track or Suggest comes first in the action bar; Spectate stays hidden for the host.
- Accept and Decline ignore taps for 300 ms after the list changes or reorders, and answer each `id` once; Suggest and back are off for 2 seconds after sending.
- Create, Join, Ready, Start, Spectate and the picker send once per tap; other players' names are set as text.
- The player list is a panel over the room, scrolling.
- Laps are chosen with a stepper after a track is picked.
- The entry and Join screens use the frame; the code field is large and centred.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Keep the mockup's Options button? | No for now; multiplayer will need options later |
| 2 | How many suggestions? | One per player; players can back another's, and the count shows |
| 3 | What does a guest see? | Every suggestion (changed by answer 2) |
| 4 | Which picker tabs? | Built in and Mine |
| 5 | Keep Account in the room? | Yes |
| 6 | "Leader" or "Host"? | Host |

## Acceptance scenarios
- **Suggestion.** Given a guest suggests a track at 5 laps, then the host sees it with "5 laps", and Accept makes it the room's.
- **Fits.** Given 8 members on 568x320, then Start or Ready and Leave are wholly on screen.
- **Back.** Given another's suggestion, when a guest backs it, then its count rises for everyone.
- **Ready count.** Given 3 of 4 ready, then the header button says so.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] The screens of this spec are in the layout test of [[spec-19-01-track-picker]] and pass it at all three sizes
- [ ] `docs/current/` says how these screens work now
- [ ] `make check` passes
- [x] The owner has approved a mockup of the entry, join and player list screens (2026-12-22)