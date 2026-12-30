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
**Guarded:** yes: architecture (deletes the waypoint code in `src/game/`, which the server runs)

## Outcome
A player places and removes gates between pieces in the builder, where each is numbered in race order.

## Out of scope
Numbers in a race, gates in track pictures, and gates on other builder screens.

## Contract
Needs: `gatesOf`, `gateLine`, `routeOf` and `onlyRemovesGates` of [[spec-36-01-gate-format]]; `tracks.timesLayers`, `tracks.published` and `sync.removeWaypoints` of [[spec-36-04-gate-keep-share]]; the removal call of [[spec-36-03-gate-server]]; the files of [[spec-36-05-gate-art]]; and [[spec-36-02-gate-race]] and [[spec-36-06-gate-drawing]], which leave the waypoint code without other callers.
Replaces the waypoint screen: every button and heading that says Waypoints says **Checkpoints**. Provides nothing. Being the last user of the waypoint code named in [[spec-36-01-gate-format]], it deletes that code.

## Business rules
- The screen shows the grid with a gate on each gated seam, numbered 1, 2, 3 in race order (side ways after the main way), and an empty mark on every other seam where [[spec-36-01-gate-format]] allows a gate.
- A tap on a mark adds a gate; a tap on a gate removes it; numbers follow at once. Each is one Undo step.
- A gate whose removal would leave a route with none stays: "Every way round needs a checkpoint".
- Until the player changes one, the track has the default gates; the first change keeps the others as shown.
- A gate stays with the piece it leads into when pieces are edited.
- A change of gates is a change not saved. On an unpublished track Save asks "Your best times for this track will be cleared" when times were set with other gates.
- On your published, unchanged layout gates can only be removed: Save asks "Remove these checkpoints for everyone? This cannot be undone" and needs Sync on; the phone changes only after the server says yes, keeping the times. Another author's published layout cannot be changed.
- The screen is dimmed while the track cannot be raced, and all of it fits at 568 by 320.

## Decided by the agent
- A tap takes the nearest mark or gate within half a cell: cells on a Large table are too small for separate 24-pixel targets, and Undo covers a slip.
- Editing compares the gates in effect, so removing one and adding it back is no change.
- A new piece gets no gate once the player has changed one; Generate starts from the default gates.
- When the race direction turns round, a gate moves to its piece's new entry; on a cross the two marks follow first and second pass.
- A removal on a published track not yet saved can be tapped back. If edits would add a gate to a published layout, Save restores the published set and says why.
- The number is a small badge drawn by the interface; gates here use the world's `other` colour.
- "Only its author can change these checkpoints", "Checkpoints cannot be added to a published track" and "Turn Sync on to change checkpoints" replace the waypoint wording, as do the texts of `src/ui/saving.js`, `index.html` and `public/privacy.html`. The "always a waypoint" messages go.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 2 | Where do numbers show? | Only in the builder |
| 12 | May gates be removed until a route has none? | No (design review) |
| 6 | Published tracks? | Remove only |

## Acceptance scenarios
- **Shown.** Given a new loop, when Checkpoints opens, then the default gates show, numbered in race order.
- **Add and remove.** Given the screen, when a seam is tapped and then a gate, then one appears, one goes and numbers follow; Undo reverses each.
- **Last one.** Given one gate, or a split whose ways hold the only gates, when a needed gate is tapped, then it stays and the reason shows.
- **Small cells.** Given a Large table at 568 by 320, when a tap lands beside a mark, then the nearest one is taken.
- **Published.** Given your published track, when a seam without a gate is tapped, then nothing is added and the reason shows.
- **Moved piece.** Given a custom gate, when its piece is moved and the loop closed again, then the gate is at that piece's entry.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `docs/current/builder.md` and `tracks.md` describe checkpoints, and no waypoint code is left
- [ ] `make check` passes
