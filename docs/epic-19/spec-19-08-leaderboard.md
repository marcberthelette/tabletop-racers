---
type: spec
status: Complete
epic: "19"
updated: 2026-12-22
---
# Spec 19-08: the Leaderboard screen

**Status:** Complete — 2026-12-22
**Epic:** [[epic-19]]
**Pass:** later: changes something shipped
**Deliverable:** frontend: the leaderboard screen

## Outcome
The leaderboard fills the screen, with the track's drawing beside the list and a button on each row to race that ghost. Mockup: `docs/ui-revamp/v5-sheet-race.png`.

## Out of scope
Friends, other sort orders, any server change.

## Contract
Provides, to [[spec-19-02-race-screen]]: `openLeaderboard({ code, mode, laps, name, resume })`, where `resume` is true from the pause menu.
Needs: the frame and `trackSvg` of [[spec-19-01-track-picker]] and `openRace` of [[spec-19-02-race-screen]]. From [[spec-19-02-race-screen]] also: `dropRecord(code)` forgets its kept track record; `pickedGhost()` returns the picked ghost (`{ time, samples, at, name, code, laps }` or null), `clearGhost()` removes it, also from a paused race, and `resumeWithGhost(ghost)` sets it and goes on with the paused race. Takes the existing `GET /api/v1/boards/<fingerprint>/<laps>`, `GET /api/v1/ghosts/<entry>` and the publish call behind Publish, all unchanged.

## Business rules
- Opens from the Race screen and Race's pause menu only, for the track and laps being looked at or raced.
- Each row with a ghost has one button that does what "Race its ghost" does today: it says "Race ghost", or "Resume" when the board is opened from the pause menu.
- Each row shows rank, racer name, time and tries.
- A ghost that arrives after Back, or after the board is reopened, starts and resumes nothing.
- Publish and the states for an unpublished, unfinished or unavailable board stay as today.
- The own row is marked, with the rank below the 10 when lower.

## Decided by the agent
- Clear ghost shows only when the picked ghost is for this track and laps; tapped during a load, it cancels the load.
- The tapped button ignores taps while its ghost loads, too.
- A Publish from the board drops the Race screen's kept record.
- Loading, failure, "cleared", "No times yet" and publish results share one status line; "Tap a time to race its ghost" goes.
- On a narrow screen the name is cut first.
- The e2e test "a custom track has no board" is rewritten.
- While one ghost loads, the other buttons ignore taps; a failed download says "Not available right now" and the buttons work again.
- The picked row gets no extra mark; Clear ghost keeps today's effect.
- The own row below the top 10 ends the scrolling list, after a gap.
- With no board (unpublished or unavailable) the drawing stays, and the message and Publish take the list's place.
- The "Finish the track to see its board" state is removed: nothing reaches it now.
- The header reads "Leaderboard" with the track and laps at the right; long names are cut; names are set as text.
- The board, pause and publish e2e tests are updated for the per-row buttons.
- Only the list scrolls; the drawing and the author line stay.
- Rows are no longer selected before racing. Clear ghost sits in the header when a ghost is picked.
- A row's button acts on the click, not the first touch, so a finger can scroll the list from it.
- The rows share one set of columns, so names and times line up; the drawing takes about a quarter of the width.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Drop the tries column, as the mockup does? | No, keep tries |
| 2 | What does a row's button say from pause? | "Resume" |
| 3 | Fix today's late-ghost bug here? | Yes |

## Acceptance scenarios
- **Back while loading.** Given a ghost still loading, when Back is tapped, then no race starts or resumes.
- **One tap.** Given a board with entries, when "Race ghost" is tapped on a row, then the race starts with that ghost.
- **From pause.** Given a paused race, when the board is opened and a ghost picked, then the same race goes on as today.
- **Fits.** Given a full board on 568x320, then only the list scrolls.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] This screen is in the layout test of [[spec-19-01-track-picker]] and passes it at all three sizes
- [x] `docs/current/` says how this screen works now
- [x] `make check` passes
