---
type: spec
status: Complete
epic: "21"
updated: 2026-12-24
---
# Spec 21-08: edit waypoints in the builder

**Status:** Complete — 2026-12-24
**Epic:** [[epic-21]]
**Pass:** first: builds something not shipped yet
**Deliverable:** frontend: the builder

## Outcome
A player chooses which tiles of their track are waypoints, and the author of a published track removes more.

## Out of scope
Forks, obstacles and other layers. Adding waypoints back to a published track. Built-in tracks.

## Contract
Needs: [[spec-21-02-race-waypoints]], [[spec-21-05-keep-and-share]] (`tracks.timesLayers`, `tracks.save`), [[spec-21-06-server-waypoints-on-phone]] (`tracks.published`, `sync.ask`), `PUT /tracks/{fingerprint}/layers` of [[spec-21-03-server-waypoints]] (mocked until built), `writeLayers` and `onlyRemoves` of [[spec-21-01-layer-format]], `pub` of [[spec-20-03-show-names]], and `owners` and the `ask` call of [[spec-20-04-author-actions]].
A removal the server accepted, and a 409's waypoints, are saved with `tracks.published(code, layers)`, never `tracks.save`, which would clear the times. The call is `sync.removeWaypoints(code, layers)` in `src/sync.js`, added here.

Provides: nothing.

## Business rules
- A **Waypoints** button in the builder switches the grid between editing tiles and editing waypoints. In waypoint mode every tile shows whether it is one, and a tap changes it. It is offered only when the track can be raced.
- The start/finish, start and finish tiles are locked, and a lap track keeps one more.
- A new tile is a waypoint; a turned or moved tile keeps its choice; Generate starts with all of them.
- A change of waypoints is a change not saved, like a change of tiles.
- **Unpublished track:** Save asks first when the layout's best times were set with other waypoints (`tracks.timesLayers`): "Your best times for this track will be cleared".
- **Published, mine:** only removals. Save asks "Remove these waypoints for everyone? This cannot be undone", then sends them; the phone changes only after the server says yes. It needs Sync on ("Turn Sync on to change waypoints"); a failure says "Not saved: try again later". Best times are kept.
- **Published, not mine:** "Only its author can change these waypoints". A change of tiles makes it the player's own track, waypoints editable, as for names.
- A published track whose author the phone does not know yet asks first, as Rename does.

## Decided by the agent
- The marker is a small flag in the middle of the tile, dimmed and struck through when removed.
- Tapping a locked or forbidden tile says why in the line under the grid.
- Changed tiles with a new set of waypoints are a new layout: the usual save and new-version rules apply and nothing extra is asked.
- A published removal is made by Save, not by Publish, and is not a new version.
- A 409 `adds waypoint` takes the server's waypoints and says "Its waypoints changed".
- On a published, otherwise unchanged layout, placing a removed tile again does not add its waypoint: Save restores the published set and says it cannot be added.
- A published track with no `pub` on the phone is edited as unpublished; the server's waypoints replace the edit when an answer arrives.
- A waypoint change that would save a duplicate of a built-in or another track cannot be saved; the "already exists" card says the waypoints are not kept.
- A waypoint-only Save of an unpublished track uses the save card titled "Save changes", then the best-times warning when there are times.
- Going back to an old layout that has best times, with other waypoints, clears them after the same warning.
- An unfinished track keeps each tile's `skip`; a tile that becomes locked is a waypoint again.
- Confirmations act once. A late answer for a track no longer open is recorded and leaves the grid alone.
- 403 says "Only its author can change these waypoints"; 404 `no track` and 429 say "Not saved: try again later".
- 400 `bad layers` and 507 say "Not saved: try again later"; 401 and 404 `no player` log out.
- A removal not yet saved on a published track can be tapped back.
- The unsaved-changes and Generate "untouched" checks count `skip`; `saveCase` stays as it is.
- When the author is unknown, the phone asks as waypoint mode is first tapped; with Sync off it shows the Sync message.
- If the server says yes but the phone cannot save, it says so; the next answer repairs the copy.
- `public/privacy.html` says that removing waypoints sends them to the server.
- `tracks.published` answers only whether times were cleared, so a failed phone save is found by reading the entry back.
- The ownership call is `sync.ask(code)`, answering `yours`, `name` and `layers`, or a reason.
- `sync.removeWaypoints` answers `{ ok: true, layers }` or `{ ok: false, reason, layers? }`, with the reasons of 21-03.
- "Published" in the builder means the saved layout's code equals its `pub`.
- After a removal, a 409 or a late answer, the grid and its saved copy are both updated.
- A 403 also records "not yours" in `owners`.
- A first Publish has no extra warning.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 5 | Can waypoints change after publishing? | The author can remove, never add, with a warning that it cannot be undone |
| 6 | Best times when an unpublished track's waypoints change? | Cleared, after a confirmation |
| 8 | How does the game know which waypoints a layout's times were set with? | They are saved with each layout's times |

## Acceptance scenarios
- **Remove.** Given a saved valid track, when a corner is tapped in waypoint mode and saved, then a race can skip it.
- **Locked.** Given waypoint mode, when the start tile is tapped, then it stays a waypoint.
- **Warn.** Given best times, when a waypoint change is saved and confirmed, then they are cleared; cancelled, nothing changes.
- **Old layout.** Given times set on a layout with a corner removed, when a track is edited back into it with every waypoint and saved, then the warning shows.
- **Published.** Given my published track, when I remove a corner and confirm, then the call is sent and my times stay.
- **No adding.** Given its removed corner, when tapped, then it stays removed.
- **Not mine.** Given another's published track, when a tile is tapped in waypoint mode, then nothing changes and the reason shows.

## Definition of done
- ~~Each scenario passes as a test, written first~~ → accepted: the owner accepted on 2026-12-24 that the browser tests were written after the code; every scenario passes
- [x] `docs/current/builder.md` describes waypoint editing
- [x] `make check` passes
