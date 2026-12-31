---
type: spec
status: Complete
epic: "39"
updated: 2026-12-31
---
# Spec 39-05: no flat decoration

**Status:** Complete — 2026-12-31
**Reviewed:** 2026-12-31 · Model: Sonnet · Effort: medium · Size: small
**Epic:** [[epic-39]]
**Pass:** later: changes something shipped
**Deliverable:** frontend: the removal of the flat table decoration
**Guarded:** no

## Outcome
Nothing on the table looks like an object but can be driven over: the flat spoons and juice glasses are gone.

## Out of scope
Putting solid objects where they lay on existing tracks.

## Contract
Stands alone; built last. Removes `src/game/props.js`, the world's `props`, and `prop-spoon.svg` and `prop-juice.svg` in all themes.

## Business rules
- No track's ID, times or driving changes.
- Track pictures and the race show no flat spoon or glass.

## Decided by the agent
- Built-in tracks get no objects in their place.
- `trackSeed` and the tests of the removed decoration go with it; `showTrack`'s `props` flag, which also turns on the gates, is renamed and kept.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | The flat spoons and juice glasses on empty squares can be driven over: what happens? | Remove them |
| 2 | The built-in tracks are left without decoration or objects (epic review): add new ones with objects? | No: a separate issue (#548) will redo all the original tracks |

## Acceptance scenarios
- **Gone.** Given any track with no spots, when raced or pictured, then no flat decoration is drawn.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `docs/current/` says what changed
- [x] `make check` passes

## Status notes
- `make quality` and the Android browser tests were run while building; the iPhone browser tests run only in CI, which gates the merge.
