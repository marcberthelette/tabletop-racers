---
type: spec
status: Specified
epic: "19"
updated: 2026-12-22
---
# Spec 19-04: the Track Builder section

**Status:** Specified — 2026-12-22
**Epic:** [[epic-19]]
**Pass:** later: changes something shipped
**Deliverable:** frontend: the builder screen and its track actions

## Outcome
The builder fits a small phone, opens any built-in or saved track itself, and is where Edit, Share and Publish happen.

## Out of scope
New tiles, A to B, undo.

## Contract
Needs: `openPicker` with `["builtIn", "mine"]` and the frame of [[spec-19-01-track-picker]].

## Business rules
- The builder has no header or action bar, so the grid gets the full height: palette left, grid, buttons right (`docs/ui-revamp/v5-sheet-builder.png`). It is the one exception to the frame.
- An Open button picks a track: a saved one opens as itself, a built-in one as an unsaved copy, as today. Unsaved changes ask first.
- Share and Publish show under today's conditions for a saved track. The leaderboard's own Publish stays.
- Race, Save and the way back are visible without scrolling on 568x320, saved or not.
- Race stays a test drive.

## Decided by the agent
- Delete track, New track and Publish sit under a "More" button if the side column cannot hold them.
- The builder opens on the last track edited in this visit, else an empty grid.
- Problem messages wrap instead of being cut.

## Acceptance scenarios
- **Open.** Given a saved track, when it is picked with Open, then its tiles are on the grid.
- **Fits.** Given a saved track on 568x320, then every button is wholly on screen.
- **Publish.** Given Sync on and a finished saved track with a best time, when Publish is tapped, then it is published as today.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] The screens of this spec are in the layout test of [[spec-19-01-track-picker]] and pass it at all three sizes
- [ ] `docs/current/` says how these screens work now
- [ ] `make check` passes
- [ ] The owner has approved a mockup of each screen before the issue is `ready`