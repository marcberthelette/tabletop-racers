---
type: spec
status: Specified
epic: "32"
updated: 2026-12-26
---
# Spec 32-13: junction in the builder

**Status:** Specified — 2026-12-26
**Epic:** [[epic-32]]
**Pass:** first: builds something not shipped yet
**Deliverable:** the builder's screen for the junction
**Guarded:** no

## Outcome
A player places, turns and flips junctions and builds a track with two ways.

## Out of scope
Step-by-step building of split roads.

## Contract
Needs: [[spec-32-10-junction-format]], [[spec-32-12-junction-drawing]]. Provides: None.

## Business rules
- Tap turns and Flip mirrors, as for other pieces.
- The check's problems show on the piece they name.
- The step-by-step mode is disabled, with a line saying why, on a track that holds a junction.

## Decided by the agent
- The palette button is named "Junction".

## Acceptance scenarios
- **Build two ways.** Given two junctions and two roads placed by hand, then Test races the track.
- **Flip.** Given a junction, when flipped, then its side road moves to the other side.
- **Step mode.** Given a track with a junction, then step by step is disabled and says why.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] [[builder]] in `docs/current/` describes it
- [ ] `make check` passes
