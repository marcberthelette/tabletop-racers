---
type: spec
status: Built
epic: "26"
updated: 2026-12-24
---
# Spec 26-02: offered pieces

**Status:** Built — 2026-12-24: the iPhone tests, part of `make check`, are owed to CI
**Epic:** [[epic-26]]
**Pass:** first: builds something not shipped yet
**Deliverable:** frontend: the rules of step by step building, a pure module with no screen
**Guarded:** no

## Outcome
For any grid, the game can say where the road from the start line ends and which pieces can go there without trapping the player.

## Out of scope
Anything on the screen ([[spec-26-03-step-by-step]]), A to B tracks, and choosing a piece for the player.

## Contract
Provides: [[spec-26-03-step-by-step]] builds on this. A pure module, `src/game/guide.js`, using the `Track`, `Tile` and `Port` types the game has:

- `placeStart(track, x, y)`: on an empty grid, the track with the narrow start/finish on that cell, or `null` when the cell has no room.
- `turnStart(track)`: for a grid holding only the start/finish, the track with it turned to the next way with room.
- `guide(track)`, one of:
  - `{ state: "empty" }`: no pieces.
  - `{ state: "other" }`: the pieces are not one unbroken road from one start/finish.
  - `{ state: "closed" }`: the road is a whole loop.
  - `{ state: "open", end, next, choices }`: `end` is the open `Port` at the road's end, `next` the one or two cells it faces, and `choices` a list of `{ tile, track }`, the piece as it would land and the grid with it, in a stable order, possibly empty.

It changes no saved or sent format.

## Business rules
- The road end is found by following the road from the start/finish in its driving direction to its first open end.
- A piece is offered only if one of its ends joins the road end (same width, facing cells), it lies inside the grid on empty cells, and after it the loop can still be closed with offered pieces.
- So from every offered piece there is a way, using offered pieces, back to the start.
- The loop is closed when the road end joins the back of the start/finish. The track then passes the lap check.
- The input track is never changed.

## Decided by the agent
- `placeStart` faces the start east, else south, west or north: the first way with a cell in front and behind.
- A narrow or a wide start/finish already on the grid is followed; no start/finish of either width is ever offered.
- A left and a right turn are two choices; at most 9 in all.
- Pieces the walk forward from the start does not reach, or two start/finishes, make the grid `other`.
- A piece whose loop the search cannot prove closable is not offered.
- `guide` answers within 100 ms, held by a unit test on the worst grids.
- `end` is the road's last port, pointing out of the road; `next` is given even when those cells are taken or off the grid.
- Offered tiles take the stored form: a wide straight is turned 0 or 90, `flip` only when true, no `skip`.
- The search depends only on the grid, never a clock, so a choice once proven closable still has a next choice.
- A way has room when both road ends face cells inside the grid; a wide start/finish that turns moves only as far as needed to stay on the grid.
- The search gives up after 1500 steps for one piece, and tries the pieces that come nearest the start first.
- On a grid too small for any loop `choices` is empty. A grid with A to B pieces is `other`.

## Acceptance scenarios
- **Place the start.** Given an empty grid, when `placeStart` on a middle cell, then a start/finish faces east there.
- **No room.** Given an empty grid, when `placeStart` on a corner cell, then `null`.
- **Turn it.** Given only the start/finish, when `turnStart`, then it faces the next way with room.
- **Choices.** Given a narrow road end in open space, then the straight, and a left and a right of each turning and widening piece, are offered.
- **Edge.** Given a road end facing the grid's edge cell, then no piece that leads off the grid is offered.
- **No trap.** Given a piece that would cut the road end off from the start, then it is not offered.
- **Any route closes.** For many seeded runs that pick offered pieces at random, there is always a next piece until the loop closes, and the closed track passes the lap check.
- **Reading a grid.** Given no pieces, a whole loop, or a road with a stray piece, then the state is `empty`, `closed` or `other`.
- **Wide end.** Given a wide road end in open space, then wide pieces and narrowing pieces are offered.

## Definition of done
- [x] Each scenario passes as a unit test, written first
- [ ] `make check` passes
