---
type: spec
status: Built
epic: "36"
updated: 2026-12-30
---
# Spec 36-07: the Checkpoints screen

**Status:** Built — the browser tests on WebKit and CI are still owed — 2026-12-30
**Epic:** [[epic-36]]
**Pass:** later: changes something shipped
**Deliverable:** frontend: the builder
**Guarded:** yes: architecture (deletes the waypoint code in `src/game/`, which the server runs)
**Reviewed:** 2026-12-30 · Model: Sonnet · Effort: medium · Size: big

## Outcome
A player places and removes gates between pieces in the builder, where each is numbered in race order.

## Out of scope
Numbers in a race, gates in track pictures, and gates on other builder screens.

## Contract
Needs: `gatesOf`, `gateLine`, `everyRouteGated`, `routeOf` and `onlyRemovesGates` of [[spec-36-01-gate-format]]; `tracks.timesLayers`, `tracks.published` and `sync.removeWaypoints` of [[spec-36-04-gate-keep-share]]; the removal call of [[spec-36-03-gate-server]]; the files of [[spec-36-05-gate-art]] through `artSvg` of [[spec-35-02-car-from-files]]; the world's `gate.other` colour and the gate's shape of [[spec-36-06-gate-drawing]]; and [[spec-36-02-gate-race]], [[spec-36-03-gate-server]], [[spec-36-04-gate-keep-share]] (rooms and tournaments included) and [[spec-36-06-gate-drawing]], which together leave the waypoint code without other callers.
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
- "Only its author can change these checkpoints", "Checkpoints cannot be added to a published track" and "Turn Sync on to change checkpoints" replace the waypoint wording, as do the texts of `src/ui/saving.js`, `src/ui/editors.js`, `src/main.js`, `index.html` and `public/privacy.html`. The "always a waypoint" messages go.
- The finish banner is not drawn here; the line piece shows it.
- On the Checkpoints screen the title stands under the back arrow: the word is too long for its row.
- Gates are one SVG layer over the grid. A tap is measured from the middle of each seam; a tie goes to the lower place.
- When piece edits leave a route with no gate the default set shows again, with no message.
- Messages: "Its checkpoints changed" after a refusal, "Checkpoints removed" after an accepted removal, "your checkpoints are not kept" when the track exists already.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 2 | Where do numbers show? | Only in the builder |
| 12 | May gates be removed until a route has none? | No (design review) |
| 6 | Published tracks? | Remove only |
| 16 | What must be done before the waypoint code goes? | Specs 36-02, 36-03, 36-04 and 36-06 (epic review) |

## Acceptance scenarios
- **Shown.** Given a new loop, when Checkpoints opens, then the default gates show, numbered in race order.
- **Add and remove.** Given the screen, when a seam is tapped and then a gate, then one appears, one goes and numbers follow; Undo reverses each.
- **Last one.** Given one gate, or a split whose ways hold the only gates, when a needed gate is tapped, then it stays and the reason shows.
- **Small cells.** Given a Large table at 568 by 320, when a tap lands beside a mark, then the nearest one is taken.
- **Published.** Given your published track, when a seam without a gate is tapped, then nothing is added and the reason shows.
- **Moved piece.** Given a custom gate, when its piece is moved and the loop closed again, then the gate is at that piece's entry.
- **First change.** Given the default gates, when one is removed, then the others stay where they were.
- **Save clears.** Given times set with other gates, when Save is confirmed, then the gates are saved and the times cleared; Cancel changes nothing.
- **Remove for everyone.** Given your published track with Sync on, when a removal is confirmed, then the server has it and times stay; refused or with Sync off, the phone keeps its gates and says why.
- **Another author.** Given their published layout, when a gate is tapped, then nothing changes and the reason shows.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `docs/current/builder.md` and `tracks.md` describe checkpoints
- [x] No `skip`, `isWaypoint`, `nextWaypoint`, `previousWaypoint`, `waypointsOf`, `onlyRemoves`, `toggleWaypoint` or writing of `W1` is left
- [ ] `make check` passes
