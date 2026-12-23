---
type: spec
status: Complete
epic: "19"
updated: 2026-12-23
---
# Spec 19-05: the Multiplayer section

**Status:** Complete — 2026-12-23
**Epic:** [[epic-19]]
**Pass:** later: changes something shipped
**Deliverable:** frontend: the lobby screens

## Outcome
The room shows the host's track and drawing with the players' suggestions and their laps, and Start and Leave are never cut off. Mockup: `spec-19-05-room.png`.

## Out of scope
Any server change ([[spec-19-10-suggestions-backend]]), room options.

## Contract
Needs: the frame, `trackSvg` and `openPicker` of [[spec-19-01-track-picker]]; `suggest`, `suggested`, `suggestions`, `back`, `accept` and `decline` of [[spec-19-10-suggestions-backend]]. The other socket messages of [[multiplayer]] are unchanged.

## Business rules
- Tapping the room's "3 laps" opens the − / + control: the host sets the laps, others suggest them.
- The button that backs another player's suggestion says "Me too"; it is hidden on the one the player is already behind.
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
- The 300 ms guard applies when rows are added, removed or moved, not on counts alone, and covers "Me too" too; the 2-second lock covers a guest's laps confirm.
- A stepper opened from the room follows the room's track; the picker opens on that track's tab, else Built in, with `chosen` null for a shared track.
- Where a mockup differs from this text, the text wins.
- The server is updated with [[spec-19-10-suggestions-backend]] before these screens are published.
- The screens ignore the old `suggestion` message. Each row shows "from <name>" and its count; the host has Accept and Decline.
- A suggestion this game cannot read shows "Shared track" with no drawing, Accept and "Me too" off, and the "Update the game" line.
- The waiting, accepted or declined line stays until the next suggestion or backing, becoming host, a race start or leaving.
- The list is kept whichever of it or `state` arrives first, stays current while results show and is cleared on leaving.
- A host change closes an open picker or stepper; "Picked by" names the current host.
- Confirming the same track and laps sends nothing; the client's 2-second lock has a small margin.
- The header back arrow and Esc ask "Leave the lobby?"; drawings use the phone's table look; the fit test also runs with 7 suggestions.
- `closePicker()` of [[spec-19-01-track-picker]] closes an open picker on a race start or lobby end, which also close the player list and laps stepper.
- The picker gets the room's laps, with `chosen` matched from the room's code; laps are confirmed once, and the room's track can have its laps alone changed, a track this phone lacks ("Shared track") included.
- "3/4 ready" counts racers, the host as ready, spectators not; the waiting and "Update the game" lines stay.
- Change track or Suggest comes first in the action bar; Spectate stays hidden for the host.
- Accept and Decline ignore taps for 300 ms after the list changes or reorders, and answer each `id` once; Suggest and back are off for 2 seconds after sending.
- Create, Join, Ready, Start, Spectate and the picker send once per tap; other players' names are set as text.
- Taps on the room's buttons are ignored for 300 ms after the picker, the player list or the laps control closes; the client's lock is 2.1 seconds.
- In the player list the host's row shows "Host" alone, and the player's own "(you)".
- A count shows as "👥 2"; the guest's own row says "Yours ✓".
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
| 7 | How are only the laps changed? | Tap the laps to open the − / + control |
| 8 | What does the backing button say? | "Me too" |

## Acceptance scenarios
- **Laps only.** Given the room's track, when the host taps the laps and picks 5, then the room has 5 laps.
- **Suggestion.** Given a guest suggests a track at 5 laps, then the host sees it with "5 laps", and Accept makes it the room's.
- **Fits.** Given 8 members on 568x320, then Start or Ready and Leave are wholly on screen.
- **Back.** Given another's suggestion, when a guest backs it, then its count rises for everyone.
- **Ready count.** Given 3 of 4 ready, then the header button says so.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] The screens of this spec are in the layout test of [[spec-19-01-track-picker]] and pass it at all three sizes
- [x] `docs/current/` says how these screens work now
- [x] `make check` passes
- [x] The owner has approved a mockup of the entry, join and player list screens (2026-12-22)