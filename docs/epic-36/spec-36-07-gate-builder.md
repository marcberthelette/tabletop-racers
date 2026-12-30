---
type: spec
status: Specified
epic: "36"
updated: 2026-12-30
---
# Spec 36-07: the Checkpoints screen

**Status:** Specified — 2026-12-30
**Epic:** [[epic-36]]
**Pass:** later: changes something shipped
**Deliverable:** frontend: the builder
**Guarded:** no

## Outcome
A player places and removes gates between pieces in the builder, where each is numbered in race order.

## Out of scope
Numbers in a race, gates in track pictures, and gates on other builder screens.

## Contract
Needs: [[spec-36-01-gate-format]], saving and publishing of [[spec-36-04-gate-keep-share]], removal of [[spec-36-03-gate-server]], the files of [[spec-36-05-gate-art]].
Replaces the waypoint screen: every button and heading that says Waypoints says **Checkpoints**. Provides nothing. Being the last user of the waypoint code named in [[spec-36-01-gate-format]], it deletes that code.

## Business rules
- The screen shows the grid with a gate on each gated seam, numbered 1, 2, 3 in race order (side ways after the main way), and an empty mark on every other seam of the road.
- A tap on a mark adds a gate; a tap on a gate removes it; numbers follow at once. Each is one Undo step.
- The last gate of the main way cannot be removed: "A track needs one checkpoint".
- Until the player changes one, the track has the default gates; the first change keeps the others as shown.
- A gate stays with the piece it leads into when pieces are edited.
- A change of gates is a change not saved. On an unpublished track Save asks "Your best times for this track will be cleared" when times were set with other gates.
- On your published, unchanged layout gates can only be removed: Save asks "Remove these checkpoints for everyone? This cannot be undone" and needs Sync on; the phone changes only after the server says yes, keeping the times. Another author's published layout cannot be changed.
- The screen is dimmed while the track cannot be raced, and all of it fits at 568 by 320.

## Decided by the agent
- A mark's tap area is at least 24 pixels and does not overlap its neighbour's on a Large table.
- "Only its author can change these checkpoints", "A removed checkpoint cannot be added back" and "Turn Sync on to change checkpoints" replace the waypoint wording.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 2 | Where do numbers show? | Only in the builder |
| 6 | Published tracks? | Remove only |

## Acceptance scenarios
- **Shown.** Given a new loop, when Checkpoints opens, then the default gates show, numbered in race order.
- **Add and remove.** Given the screen, when a seam is tapped and then a gate, then one appears, one goes and numbers follow; Undo reverses each.
- **Last one.** Given one gate, when it is tapped, then it stays and the reason shows.
- **Published.** Given your published track, when a seam without a gate is tapped, then nothing is added and the reason shows.
- **Moved piece.** Given a custom gate, when its piece is moved and the loop closed again, then the gate is at that piece's entry.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `make check` passes
