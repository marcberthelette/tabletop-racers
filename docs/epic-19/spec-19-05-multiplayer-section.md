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
Any change to the lobby's messages or rules, several pending suggestions.

## Contract
Needs: the frame and `openPicker` of [[spec-19-01-track-picker]]. The socket messages of [[multiplayer]] are unchanged.

## Business rules
- A guest sees their own suggestion below the track, with today's waiting, accepted, declined or replaced line.
- The room's picker offers Built in and Mine.
- Account stays in the room's header, beside Settings.
- The word is "Host": "Picked by <host name>".
- The room has no Options button.
- Left column: the track, its laps and who picked it; below, the pending suggestion with its laps, Accept and Decline for the host. The server holds one pending suggestion at a time, so there is at most one.
- Change track (host) or Suggest (others) opens the picker.
- A players button in the header shows the count and how many are ready, and opens the list.
- The lobby code stays in the header. Ready or Start, Spectate and Leave are in the action bar.
- No Leaderboard anywhere in Multiplayer.

## Decided by the agent
- The player list is a panel over the room, scrolling.
- Laps are chosen with a stepper after a track is picked.
- The entry and Join screens use the frame; the code field is large and centred.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Keep the mockup's Options button? | No for now; multiplayer will need options later |
| 3 | What does a guest see? | Only their own suggestion and its outcome |
| 4 | Which picker tabs? | Built in and Mine |
| 5 | Keep Account in the room? | Yes |
| 6 | "Leader" or "Host"? | Host |

## Acceptance scenarios
- **Suggestion.** Given a guest suggests a track at 5 laps, then the host sees it with "5 laps", and Accept makes it the room's.
- **Fits.** Given 8 members on 568x320, then Start or Ready and Leave are wholly on screen.
- **Ready count.** Given 3 of 4 ready, then the header button says so.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] The screens of this spec are in the layout test of [[spec-19-01-track-picker]] and pass it at all three sizes
- [ ] `docs/current/` says how these screens work now
- [ ] `make check` passes
- [x] The owner has approved a mockup of the entry, join and player list screens (2026-12-22)