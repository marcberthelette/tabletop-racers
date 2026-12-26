---
type: spec
status: Specified
epic: "32"
updated: 2026-12-26
---
# Spec 32-10: junction format

**Status:** Specified — 2026-12-26
**Epic:** [[epic-32]]
**Pass:** first: builds something not shipped yet
**Deliverable:** the rules for the junction: split roads in the check and the code
**Guarded:** yes: architecture (a new track code version that the server and shared links read)

## Outcome
A track whose road splits in two and joins again can be checked, edited by the rules, written as a code, read back and published.

## Out of scope
Racing it ([[spec-32-11-junction-race]]), drawing ([[spec-32-12-junction-drawing]]), placing it ([[spec-32-13-junction-builder]]).

## Contract
Needs: [[spec-32-06-cross-format]] (code `T5`), [[spec-32-03-jump-server]] (accepting by code version).
Provides, additive:
- **Tile** `{ x, y, type: "junction", rotation, flip? }`, one cell, three narrow ports unturned: **stem** south, **straight arm** north, **side arm** east (`flip`: west). The side road is a quarter circle from the stem.
- **`checkTrack`**: entered by the stem it is a **split**; by an arm, a **join**, left by the stem. `path` and `links` are the **main way**: at a split it takes the straight arm, so it stays one connected line. A new `sides: [{ split, join, path, links }]` (empty without junctions) holds each side way: `split` and `join` are indices in `path`, its own `path` the pieces between them by the side arm.
- **`waysOf(check)`**: `path` then every side's `path`, in order. The layers `W1` and `S1` have a place per entry of this list after the first, so tracks without junctions are unchanged. `canFlip("junction")` is true. Each side also gives the split's side exit port and the join's side entry port.
- **`kerbs(tile)`** and `onRoad` cover the straight road and the curve.
- **Track code `T6`**, written when the track has a junction: as `T5`, plus `L`–`Q` = junction as split, join entered by its straight arm, join entered by its side arm, each unflipped then flipped. At a split the straight way is written first, through the join, then the side way until it meets the join's other arm. `MAX_CODE` stays 102.
- **Problems**, on the piece's cell: "These two roads do not join again", "A split cannot be inside another split", "The start line cannot be between a split and its join", "Both ways need at least one piece".

## Business rules
- Every split has one join, another junction, reached by both ways into its two arms.
- Between a split and its join there is no other junction and no start/finish, start or finish.
- Each way has at least one piece. A way may pass a cross or a jump.
- A track may hold any number of splits one after another.
- Items are never on a junction.
- Every valid track has one code; older codes never change; reading never throws.

## Decided by the agent
- The junction is one straight road with a side road, flippable, not a symmetric Y, so that Flip changes it.
- Narrow road only.
- A junction is always a waypoint; pieces on either way can be removed as waypoints.
- The walk stops with a problem as soon as a split is expected and an arm is met, or a join is expected and a stem is met, so it always ends; a start/finish on a side way is refused this way.
- `centre` and `lane` choose the straight or the curve from the entry and exit ports together.
- Code order: split, straight way, join, side way, then on from the join's stem; the side way's arrival at the join writes nothing.
- The reader refuses a nested split or a side way that never reaches the other arm, without throwing.
- The "no waypoint left" test of `W1` counts main-way places only.
- `kerbs` gives only the outer outline of the joined roads.
- Boost pads and random boosts work on side ways, never on a junction.
- The "newer version" pattern moves to `T[07-9]`.

## Acceptance scenarios
- **Split and join.** Given a lap with two junctions and two ways, then it is valid, `sides` holds the second way, and its `T6` code reads back the same.
- **Direction.** Given the same pieces raced the other way round, then the other junction is the split.
- **Never joins.** Given a side way that leads back to the start instead of the join, then "These two roads do not join again".
- **Nested.** Given a split inside a way, then it is refused.
- **Publish.** Given a `T6` code, when published, then it is listed.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `make check` passes
