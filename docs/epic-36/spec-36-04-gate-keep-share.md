---
type: spec
status: Specified
epic: "36"
updated: 2026-12-30
---
# Spec 36-04: gates kept, shared and published from the phone

**Status:** Specified — 2026-12-30
**Epic:** [[epic-36]]
**Pass:** later: changes something shipped
**Deliverable:** frontend: storage, links and the calls to the server
**Guarded:** no

## Outcome
A track's gates stay with it when it is saved, shared by a link or published, and best times set before gates are still there.

## Out of scope
The builder screen ([[spec-36-07-gate-builder]]).

## Contract
Needs: [[spec-36-01-gate-format]] (`routeOf`, `onlyRemovesGates`, the layers) and [[spec-36-03-gate-server]].
Provides to [[spec-36-07-gate-builder]] and the race: the track from storage carries `gate` flags; `layersOf(code)` answers the kept `G1` and surfaces; saving a track whose gate set differs from the one its times were set with clears them, as waypoints do today. No storage key or entry version changes; a saved entry's `layers` may hold `G1`.

## Business rules
- Best times, ghosts and boards from before this epic are kept: a record holding only `W1` counts as the default gates.
- A saved or linked track with `W1` has the default gates; a save writes no `W1`.
- A link with custom gates is `#t=<code>.<layers>`; an older game says it needs a newer version.
- The published gates replace the phone's when they first arrive; after that only an answer that removes more is taken.
- When a change of gates clears times the player reads "Its checkpoints changed: your best times were cleared".
- A downloaded ghost that does not pass the current gates is neither shown nor kept.

## Decided by the agent
- An unfinished track keeps `gate` flags on its tiles; its `skip` flags are dropped.
- An old ghost that cut past a default gate is no longer shown; its time stays.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 4 | Old choices of removed tiles? | Dropped |
| 5 | Old best times and boards? | Kept |

## Acceptance scenarios
- **Kept times.** Given a best time on a track with removed tiles, when the game updates, then the time is still shown.
- **Save and load.** Given custom gates, when saved and reloaded, then they are the same.
- **Link.** Given custom gates, when the link is opened on another phone, then it has them.
- **Changed.** Given times set with other gates, when the track is saved, then the times are cleared and the player is told.
- **Published.** Given an answer that removes a gate, then the saved copy has it removed and keeps its times.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `make check` passes
