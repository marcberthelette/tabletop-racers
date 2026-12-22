---
type: spec
status: Specified
epic: "19"
updated: 2026-12-22
---
# Spec 19-07: Race's pause and finish screens

**Status:** Specified — 2026-12-22
**Epic:** [[epic-19]]
**Pass:** later: changes something shipped
**Deliverable:** frontend: the two screens over a race

## Outcome
Race again and Menu are always visible after a race, and Resume is the obvious button on pause.

## Out of scope
Changes to driving, the start lights or the live race's results.

## Contract
Needs: the frame of [[spec-19-01-track-picker]] and `openRace` of [[spec-19-02-race-screen]].

## Business rules
- Finish: the result on the left, the board on the right; the actions are fixed and only the board scrolls. The timer is hidden.
- Menu on either screen returns to the screen the race started from, Race or the builder; after a live race it goes to the main menu, and "Back to lobby" returns to the room.

## Decided by the agent
- Best lap and best so far are hidden when they equal the time.
- Pause: Resume is large and first.

## Acceptance scenarios
- **Full board.** Given a board with entries on 568x320, when a race ends, then Race again and Menu are wholly on screen.
- **No timer.** Given the finish screen, then the race timer is hidden.
- **Back to Race.** Given a race from the Race screen, when Menu is confirmed, then the Race screen shows.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] The screens of this spec are in the layout test of [[spec-19-01-track-picker]] and pass it at all three sizes
- [ ] `docs/current/` says how these screens work now
- [ ] `make check` passes
- [x] The owner has approved a mockup of each screen (2026-12-22)