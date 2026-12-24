---
type: spec
status: Built
epic: "28"
updated: 2026-12-24
---
# Spec 28-01: the speed boost in the rules

**Status:** Built — `make check` to pass in CI — 2026-12-24
**Epic:** [[epic-28]]
**Pass:** first: builds something not shipped yet
**Deliverable:** rules: the boost item and its driving effect in `src/game/`
**Guarded:** no: additive to the layers format (the epic's pull request is guarded anyway)

The format value and the effect are one spec: a value with no effect cannot be tried.

## Outcome
A car that drives over a speed boost goes faster for about a second and a half, with the flames of the drift boost.

## Out of scope
Drawing the boost and placing it ([[spec-28-03-speed-boost-screens]]), the lobby ([[spec-28-02-boost-lobby-server]]), sound.

## Contract
Needs: the item layer of [[spec-27-01-surface-format]] and the driving of [[spec-27-02-surface-driving]]; the publish scenario needs [[spec-27-07-server]].
Provides, additive:
- A tile's `item` may be `"boost"`, value 8 in the `S1` section (values 1 to 7 unchanged; 9 and above is `newer`). `writeTrack`, `readTrack`, `writeLayers`, `readLayers`, `trackId` and `readTrackId` handle it as the other items.
- `createDrive` feels it with no new argument, setting the `boost` state that already exists (steps left), so flames draw with no change.
- The HTTP API of [[spec-27-07-server]] takes and sends it in `surfaces` once the server is rebuilt: no new field and no server code. An older server answers 400 `bad layers`.

## Business rules
- A track with a boost is a different track from the same layout without, with its own times and board (as [[spec-27-01-surface-format]]).
- The same inputs give the same race; a track without a boost drives as today.
- A boost never stacks: it restores the time left to its full length, and never shortens a longer boost.
- The start/finish, start and finish pieces never hold one.

## Decided by the agent
- A boost stays on the track: it does not disappear and works every lap, for every car.
- Like a surface, it acts while the car's middle is on that piece's road, anywhere along it.
- It lasts 90 steps (1.5 s), counted from when the car leaves the piece.
- Top speed while boosted is that of the drift boost, the car's `boostSpeed` (1.25).
- A car moving forward jumps at once to the boosted top speed, so it is felt with or without gas; in reverse or stopped nothing jumps.
- `surfaceUnder` stays null on a boost: it is not a surface.
- Computer cars get it too and do not steer for or around it.
- The run check ([[spec-09-07-light-check]]) does not read speed, so it needs no change.
- No jump while the brake is held, so a car can stop on a boost.
- Any forward speed above zero jumps.
- A drift boost earned during a longer pickup boost keeps the longer time left.
- If a Hard car cannot finish with boosts everywhere, it slows on those pieces, as on slippery ones.

## Acceptance scenarios
- **Faster.** Given a car at top speed, when it drives over a boost, then its speed is 1.25 times its top speed.
- **Ends.** Given a car that left a boost piece, when 90 steps have passed, then `boost` is 0 and it slows to its normal top speed.
- **Own track.** Given one layout with and without a boost, then their ids differ and their codes are equal.
- **Publish.** Given the server, when a track with a boost is published, then it has its own board.
- **Computer.** Given each built-in loop with a boost on every piece that can hold one, when a Hard car races, then it finishes.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `docs/current/driving.md` and `api/openapi.json` describe the boost
- [ ] `make check` passes
