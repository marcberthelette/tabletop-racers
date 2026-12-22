---
type: spec
status: Specified
epic: "19"
updated: 2026-12-22
---
# Spec 19-10: several suggestions, and backing one

**Status:** Specified — 2026-12-22
**Epic:** [[epic-19]]
**Pass:** later: changes something shipped
**Deliverable:** backend: the lobby's rules and socket messages for map suggestions

## Outcome
Each player in a room can have one suggestion behind a map: their own, or someone else's that they back. Everyone can see the suggestions and how many players are behind each.

## Out of scope
The screens ([[spec-19-05-multiplayer-section]]), picking the map by vote, multiplayer room options.

## Contract
Provides, to [[spec-19-05-multiplayer-section]] (changes [[spec-15-05-map-suggestions-backend]]):
- Client to server: `suggest { track, laps }` as today; `back { id }`, from a member who is not the host, puts that member behind a pending suggestion.
- Server to every member: `suggestions { items }`, each item `{ id, name, track, laps, count, yours }`: `name` is who first suggested it, `count` how many players are behind it, `yours` whether this member is. Sent on every change and to a member who joins while any is pending; `items` is empty when none is.
- Host: `accept { id }` and `decline { id }` answer any pending item.
- `suggested { result }`: `"pending"` to the member who suggested or backed; `"accepted"` or `"declined"` to every member behind the item answered. `"replaced"` is never sent.
- Unchanged, so today's game keeps working: the `suggestion` message to the host carries the newest pending item (all null when none), and `PROTOCOL` stays 1.

Takes: the lobby rules of [[spec-14-01-lobby-rules]] and the socket of [[spec-14-02-lobby-server]].

## Business rules
- A player is behind at most one item; suggesting or backing moves them.
- A suggestion of the same track and laps as a pending item backs that item.
- An item with nobody behind it goes. It stays while anyone is behind it, its first suggester gone or not.
- The host decides: a count picks nothing by itself.
- Accept sets the room's map as the host's `track` does and removes that item; the others stay. Decline removes the item.
- Every item ends when the race starts or the lobby closes. A member who leaves or becomes the host is no longer behind any.
- A member's `suggest` or `back` is taken at most once every 2 seconds, the two together.
- Anything invalid is ignored, as today.

## Decided by the agent
- `suggestions` is sent whenever an item, a count or a `yours` changes, a host change included; the old `suggestion` when the newest item changes and to a new host.
- On accept: `suggested`, `suggestions`, `suggestion`, then `state`. On race start the empty list and the null `suggestion`, with no `suggested`; on lobby close only `closed`.
- Only a taken call starts the 2-second clock: a repeat `suggest` counts; an unknown `id` or a repeat `back` does not.
- The browser test that expects "Replaced by another suggestion" is rewritten too.
- "Newest" in the old `suggestion` message is the item created last, not backed last.
- `id` comes from the lobby's counter, stays while the count changes and is never reused; `name` stays after that member leaves or becomes host.
- "Same track" is the same code and laps. `back` works only in the room.
- Backing or suggesting the item one is already behind changes nothing; `suggest` still answers `pending`, `back` is ignored; a call dropped by the 2-second limit gets no reply.
- A suggestion cannot be withdrawn without moving to another; the host's own `track` leaves every item pending.
- The tests of replacement are rewritten; the 256-byte limit in [[multiplayer]] is for what phones send.
- Items are listed by count, then oldest first.
- Spectators may suggest and back, as they may suggest today.
- A member who moves away from an item gets no message about the old one.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | What results does a player get? | `pending` to the one who moved, `accepted` or `declined` to all behind, never `replaced` |

## Acceptance scenarios
- **Several.** Given two guests with different maps, then every member sees two items with a count of 1.
- **Back.** Given an item, when another guest backs it, then its count is 2 and their own item goes if nobody else is behind it.
- **Same map.** Given a pending map at 3 laps, when another suggests it at 3 laps, then there is one item with a count of 2.
- **Answer.** Given an item with two behind it, when the host accepts, then the room takes the map and both get "accepted".
- **Old game.** Given a host on today's game, then they still see the newest suggestion and can accept it.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] [[multiplayer]] in `docs/current/` describes the messages
- [ ] `make check` passes
