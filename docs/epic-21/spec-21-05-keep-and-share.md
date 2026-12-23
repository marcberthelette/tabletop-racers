---
type: spec
status: Specified
epic: "21"
updated: 2026-12-23
---
# Spec 21-05: keep, share and race saved waypoints

**Status:** Specified — 2026-12-23
**Epic:** [[epic-21]]
**Pass:** first: builds something not shipped yet
**Deliverable:** frontend: storage, links, sync, race setup and the lobby client

## Outcome
A track's waypoints follow it: saved on the phone, raced, shared by link, published, used in a lobby and taken from the server.

## Out of scope
The builder's waypoint editing and removal call ([[spec-21-06-builder-waypoints]]). Drawing waypoints outside the builder. Sending unpublished tracks to the server.

## Contract
Needs: [[spec-21-01-layer-format]], [[spec-21-02-race-waypoints]], [[spec-21-03-server-waypoints]] and [[spec-21-04-lobby-waypoints]] (both mocked until built), and `adopt` of [[spec-20-03-show-names]].
Provides to [[spec-21-06-builder-waypoints]]:
- A saved entry may hold `layers` (format 2); `tracks.list()` returns its track with `skip` set, and `tracks.save` writes them from the track.
- A share link is `#t=<code>`, or `#t=<code>.<layers>` when waypoints are removed.
- `tracks.published(code, layers)`: takes the server's waypoints for every saved entry of that code, and answers whether best times were cleared.

## Business rules
- Every race of a track uses its waypoints: from Race, the builder's test, a board's ghost, a link and a lobby.
- Best times and ghosts stay under the track code. When saved waypoints change other than by only removing, the times and ghosts of that code are removed.
- A published track's waypoints replace the phone's whenever an answer for it arrives (publish, ask, board, list, my tracks).
- A downloaded ghost that does not pass the track's current waypoints (`checkRun`) is neither shown nor kept.
- A publish sends `layers`.
- A link to a layout the phone already has changes nothing, as today. A link with layers that do not read says "This link does not work", or for `newer` the existing newer-game message.
- Built-in tracks always have every waypoint.

## Decided by the agent
- When the server's waypoints clear a time, the player reads "Its waypoints changed: your best times were cleared".
- A tab still running an older game drops `layers` when it rewrites an entry; accepted, since every tile becomes a waypoint again.
- An online track not saved on the phone is raced with the `layers` of its list row.
- The builder's track picture and the picker do not show waypoints.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 6 | Best times when an unpublished track's waypoints change? | Cleared, after a confirmation |

## Acceptance scenarios
- **Kept.** Given a saved track with a corner removed, when the game reloads, then it still is, and a race skips it.
- **Link.** Given that track, when its link is opened on a phone without it, then the added track has the same waypoints.
- **Cleared.** Given a best time, when a removed waypoint is added back, then the time and ghost are gone.
- **Taken.** Given a saved copy, when the board answers one more removed waypoint, then the copy takes it and keeps its times.
- **Conflict.** Given a copy with a waypoint the publisher kept removed, when the board answers, then the publisher's are used, the times are cleared and the player is told.
- **Lobby.** Given a host with such a track, when two emulated phones race it, then both skip the same tile.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `docs/current/tracks.md` and `docs/current/multiplayer.md` describe waypoints
- [ ] `make check` passes
