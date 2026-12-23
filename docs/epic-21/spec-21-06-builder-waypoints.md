---
type: spec
status: Specified
epic: "21"
updated: 2026-12-23
---
# Spec 21-06: edit waypoints in the builder

**Status:** Specified — 2026-12-23
**Epic:** [[epic-21]]
**Pass:** first: builds something not shipped yet
**Deliverable:** frontend: the builder

## Outcome
A player chooses which tiles of their track are waypoints, and the author of a published track removes more.

## Out of scope
Forks, obstacles and other layers. Adding waypoints back to a published track. Built-in tracks.

## Contract
Needs: [[spec-21-05-keep-and-share]], `PUT /tracks/{fingerprint}/layers` of [[spec-21-03-server-waypoints]] (mocked until built) and `owners` of [[spec-20-04-author-actions]].
Provides: nothing.

## Business rules
- A **Waypoints** button in the builder switches the grid between editing tiles and editing waypoints. In waypoint mode every tile shows whether it is one, and a tap changes it. It is offered only when the track can be raced.
- The start/finish, start and finish tiles are locked, and a lap track keeps one more.
- A new tile is a waypoint; a turned or moved tile keeps its choice; Generate starts with all of them.
- A change of waypoints is a change not saved, like a change of tiles.
- **Unpublished track:** Save asks first when there are best times to clear: "Your best times for this track will be cleared".
- **Published, mine:** only removals. Save asks "Remove these waypoints for everyone? This cannot be undone", then sends them; the phone changes only after the server says yes. It needs Sync on ("Turn Sync on to change waypoints"); a failure says "Not saved: try again later". Best times are kept.
- **Published, not mine:** "Only its author can change these waypoints". A change of tiles makes it the player's own track, waypoints editable, as for names.
- A published track whose author the phone does not know yet asks first, as Rename does.

## Decided by the agent
- The marker is a small flag in the middle of the tile, dimmed and struck through when removed.
- Tapping a locked or forbidden tile says why in the line under the grid.
- Changed tiles with a new set of waypoints are a new layout: the usual save and new-version rules apply and nothing extra is asked.
- A published removal is made by Save, not by Publish, and is not a new version.
- A 409 `adds waypoint` takes the server's waypoints and says "Its waypoints changed".

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 5 | Can waypoints change after publishing? | The author can remove, never add, with a warning that it cannot be undone |
| 6 | Best times when an unpublished track's waypoints change? | Cleared, after a confirmation |

## Acceptance scenarios
- **Remove.** Given a saved valid track, when a corner is tapped in waypoint mode and saved, then a race can skip it.
- **Locked.** Given waypoint mode, when the start tile is tapped, then it stays a waypoint.
- **Warn.** Given best times, when a waypoint change is saved and confirmed, then they are cleared; cancelled, nothing changes.
- **Published.** Given my published track, when I remove a corner and confirm, then the call is sent and my times stay.
- **No adding.** Given its removed corner, when tapped, then it stays removed.
- **Not mine.** Given another's published track, when a tile is tapped in waypoint mode, then nothing changes and the reason shows.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `docs/current/builder.md` describes waypoint editing
- [ ] `make check` passes
