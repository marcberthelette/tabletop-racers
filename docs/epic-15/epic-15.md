---
type: epic
status: Specified
epic: "15"
updated: 2026-12-21
---
# Epic 15: lobby after the release

**Status:** Specified — 2026-12-19
**Kind:** Feature

## Goal
After the multiplayer release, the lobby and the live race read better and play more clearly. Players choose how other racers' names show; every car in a lobby looks different; the map is picked on its own window, where a guest can suggest one for the host to accept; and Settings and Account stay in reach from the room.

## Pass
A later pass. It changes what players see in the shipped live race and lobby ([[epic-14]]) and in Settings ([[settings]]). [[spec-15-02-looks-in-lobby]], [[spec-15-05-map-suggestions-backend]] and [[spec-15-08-spectators-backend]] change the live socket contract, and [[spec-15-03-looks-in-race]] sends a player's look to others, so their pull requests are `guarded`.

## Specs, in build order
1. [[spec-15-01-names-setting]]: the Settings row for other racers' names (Small, Big, Off), applied in the live race. Frontend.
2. [[spec-15-02-looks-in-lobby]]: the lobby rules and socket give every member a look no one else in the lobby has. Backend, guarded.
3. [[spec-15-03-looks-in-race]]: the phone sends its look on create and join; each car in the race is drawn in its lobby look. Frontend.
4. [[spec-15-05-map-suggestions-backend]]: a guest suggests a map; the server shows it to the host only; the host accepts or declines. Backend, guarded.
5. [[spec-15-04-map-window]]: the room's Map button opens a window; the host sets the map and laps there. Frontend.
6. [[spec-15-06-suggestion-screens]]: the host's badge and Accept or Decline; the guest's result line. Frontend.
7. [[spec-15-07-room-buttons-leave]]: Settings and Account buttons in the room; the leave question shows over the room. Frontend.
8. [[spec-15-08-spectators-backend]]: a member can spectate: no ready needed, the host can start without them, and they receive every car's position. Backend, guarded.
9. [[spec-15-09-spectator-screens]]: the Spectate button, the "Spectating" row, and the spectator's race view: no buttons, the whole track in view. Frontend.

Order: specs 4 and 7 both change the room, so 7 comes after 4. Spec [[spec-15-05-map-suggestions-backend]] is built before [[spec-15-04-map-window]], whose Suggest button needs it, and [[spec-15-06-suggestion-screens]] needs both. Spec 3 needs 2. Spec 8 comes before spec 9, and spec 9 after spec 7, since both change the room.

## Answered by the owner (2026-12-19)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic? | Yes: a new epic, 15. |
| 2 | Default size of other racers' names? | Yes: Big, the size in the game today. |
| 3 | Is a look changed by a clash in a lobby saved to the account? | Yes, read as: no. Each join starts from the player's account colours; a clash changes the car for that lobby only and the account is never changed. |
| 4 | How does the host learn of a map suggestion? | Yes: a badge on the Map button plus the suggestion in the Map window, no pop-up. Validated during design with the [mockup](https://claude.ai/artifact/8ciDVfauh1EpGLekk6fEfu). Later, the owner chose the game's default design for the map window (not the mockup's layout); see [[spec-15-04-map-window]]. |

## Added by the owner (2026-12-19)
Spectators: a member can tap Spectate instead of racing. A spectator needs no ready tap, so the host can start without them. During the race a spectator has no buttons and sees the whole track. Specs 8 and 9.

Later the owner added: a family member can join from a phone or a browser as a spectator with only the code. The TV remote is not designed for now. A spectator has no idle timeout (changed by the owner on 2026-12-21: a dead connection, silent for 2 minutes, is removed; see [[spec-15-08-spectators-backend]]) and cannot host; a lobby with no racers closes at once, and its spectators are sent out.

## Out of scope
- Collision between cars, computer opponents, chat, and a list of lobbies (as in [[epic-14]]).
- A car picture in the room's member list.
- A saved look changed by a lobby.
- More than one suggestion waiting at once, and suggestions during the countdown or a race.
- Options other than laps (1 to 5).
- Rejoining after a drop.
