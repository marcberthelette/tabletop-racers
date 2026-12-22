---
type: spec
status: Specified
epic: "19"
updated: 2026-12-22
---
# Spec 19-08: the Leaderboard screen

**Status:** Specified — 2026-12-22
**Epic:** [[epic-19]]
**Pass:** later: changes something shipped
**Deliverable:** frontend: the leaderboard screen

## Outcome
The leaderboard fills the screen, with the track's drawing beside the list and a button on each row to race that ghost. Mockup: `docs/ui-revamp/v5-sheet-race.png`.

## Out of scope
Friends, other sort orders, any server change.

## Contract
Needs: the frame and `trackSvg` of [[spec-19-01-track-picker]] and `openRace` of [[spec-19-02-race-screen]]. Takes the existing `GET /api/v1/boards/<fingerprint>/<laps>`, unchanged.

## Business rules
- Opens from the Race screen and Race's pause menu only, for the track and laps being looked at or raced.
- Each row with a ghost has "Race ghost"; it does what "Race its ghost" does today.
- Publish and the states for an unpublished, unfinished or unavailable board stay as today.
- The own row is marked, with the rank below the 10 when lower.

## Decided by the agent
- Only the list scrolls; the drawing and the author line stay.
- Rows are no longer selected before racing. Clear ghost sits in the header when a ghost is picked.

## Acceptance scenarios
- **One tap.** Given a board with entries, when "Race ghost" is tapped on a row, then the race starts with that ghost.
- **From pause.** Given a paused race, when the board is opened and a ghost picked, then the same race goes on as today.
- **Fits.** Given a full board on 568x320, then only the list scrolls.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] This screen is in the layout test of [[spec-19-01-track-picker]] and passes it at all three sizes
- [ ] `docs/current/` says how this screen works now
- [ ] `make check` passes
