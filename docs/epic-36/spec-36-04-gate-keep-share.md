---
type: spec
status: Built
epic: "36"
updated: 2026-12-30
---
# Spec 36-04: gates kept, shared and published from the phone

**Status:** Built — `make check` runs with the rest of the epic — 2026-12-30
**Epic:** [[epic-36]]
**Pass:** later: changes something shipped
**Deliverable:** frontend: storage, links and what the phone sends to the server and the lobby
**Guarded:** no
**Reviewed:** 2026-12-30 · Model: Sonnet · Effort: medium · Size: big

## Outcome
A track's gates stay with it when it is saved, shared by a link, published or raced in a room or tournament, and best times set before gates are still there.

## Out of scope
The builder screen ([[spec-36-07-gate-builder]]).

## Contract
Needs: [[spec-36-01-gate-format]] (`routeOf`, `onlyRemovesGates`, the layers), `checkRun` of [[spec-36-02-gate-race]] and [[spec-36-03-gate-server]].
Provides to [[spec-36-07-gate-builder]] and the race: the track from storage carries `gate` and `gateAgain` flags; `tracks.layersOf`, `tracks.timesLayers`, `tracks.setTimesLayers`, `tracks.published` and `sync.removeWaypoints` keep their names and arguments, their layers holding the `G1`; `timesLayers` answers the `G1` alone or `""`, never a `W1`, and still `null` when the code has no times; saving a track whose gate set differs from the one its times were set with clears them, as waypoints do today. No storage key or entry version changes; a saved entry's `layers` may hold `G1`.

## Business rules
- Best times, ghosts and boards from before this epic are kept: a record holding only `W1` counts as the default gates.
- A saved or linked track with `W1` has the default gates; storage drops `skip` before it writes, so a save holds no `W1`.
- Gate sets are compared through `routeOf`, never as raw strings, wherever layers are compared: the kept record, server answers, the last raced track and tournament choices.
- A link with custom gates is `#t=<code>.<layers>`; an older game says it needs a newer version.
- A track the phone sends to a lobby room (create, a track picked, a suggestion) or uses in a tournament, alone or in a room, goes with its gates: `routeOf` in place of `waypointsOf`. A change of laps alone sends the room's, as today.
- The published gates replace the phone's when they first arrive; after that only an answer that removes more is taken.
- When a change of gates clears times the player reads "Its checkpoints changed: your best times were cleared".
- A ghost that does not pass the current gates is not shown, a stored one included; a downloaded one is not kept either.
- The first run through every gate replaces such a stored ghost, even when slower; the best time stays on the phone.
- A time is sent only with the ghost it was set with. When the best time has none that passes the gates, the ghost's own run is sent instead, once, when it is slower than the best and was driven on this phone, so the board may show a slower time than the phone.

## Decided by the agent
- In `src/ui/saving.js` and `src/ui/publishing.js` only the comparison and the string sent change; the screen and its wording are [[spec-36-07-gate-builder]].
- A leaderboard ghost that misses a gate keeps today's "Not available right now".
- An older game open in another tab may drop the flags of an unfinished track, or clear the times of an unsaved online track with custom gates; accepted.
- An unfinished track keeps `gate` flags on its tiles; its `skip` flags are dropped.
- A hidden ghost stays in storage until a run replaces it.
- Every downloaded ghost is checked against the gates, on tracks with default gates too; one of your own that misses a gate is not fetched again that visit unless the gates change.
- The ghost store is told whether the stored ghost fits; it runs no race check itself.
- A track whose best misses a gate can still be published; its board starts without that time.
- Until [[spec-36-07-gate-builder]] is built, custom gates are tested through storage and links. Old tests of removed tiles, `e2e/lobby-waypoints.spec.js` included, are replaced by gate tests, not weakened.
- A downloaded ghost is marked as already sent (today's `synced:` mark), so one account's run never goes up as another's. The mark holds the time sent, and making room for ghosts compares with that run.
- Publishing a track clears the mark as today, so the run goes up again then.
- A best time with no ghost that passes, and no other run, is not sent.
- When the stored ghost misses a gate the server is asked as if the phone had none, and a valid answer replaces it even when slower.
- An unsent run is judged by the saved track's gates, else those kept beside its times, else the default.
- A ghost is checked once for each set of gates and the answer remembered, never at the start of a race. A hidden ghost gives no message.

- A ghost of a track code the phone cannot read is sent and left for the server to judge.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 4 | Old choices of removed tiles? | Dropped |
| 15 | May a slower run replace an old ghost that misses a gate? | Yes; the best time stays (design review) |
| 14 | Which run goes to the board when the best time misses a gate? | The run through every gate; an old time that misses one never goes up (design review) |
| 5 | Old best times and boards? | Kept |
| 16 | Who makes the phone send gates to rooms and tournaments? | This spec (epic review) |

## Acceptance scenarios
- **Kept times.** Given a best time on a track with removed tiles, when the game updates, then the time is still shown.
- **Save and load.** Given custom gates, when saved and reloaded, then they are the same.
- **Link.** Given custom gates, when the link is opened on another phone, then it has them.
- **Changed.** Given times set with other gates, when the track is saved, then the times are cleared and the player is told.
- **Still saving.** Given a kept record that holds a `W1`, when a faster run finishes, then its time and ghost are saved.
- **Old ghost.** Given a stored ghost that misses a gate, then it is not shown, and a slower run through every gate becomes the ghost while the best time stays.
- **Cross and surfaces.** Given a track with surfaces and a gate on a cross's second pass, when saved, linked and reloaded, then both are there.
- **Published.** Given an answer that removes a gate, then the saved copy has it removed and keeps its times.
- **Sent.** Given an unsent best that misses a gate and a slower run through every gate, when times are sent, then only the slower run goes, with its ghost, and it is not sent again.
- **Same answer twice.** Given a published answer already taken, when it comes again, then nothing is written.
- **Room.** Given a saved track with custom gates, when it is sent to a room, then every phone in it races those gates.
- **Tournament.** Given a tournament that holds that track, when its race starts, then it has those gates.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `docs/current/tracks.md` and `racing.md` say how gates are kept and shared and which ghost shows
- [ ] `make check` passes
