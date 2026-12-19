---
type: spec
status: Specified
epic: "15"
updated: 2026-12-19
---
# Spec 15-03: each car in the race in its lobby look

**Status:** Specified — 2026-12-19
**Epic:** [[epic-15]]
**Pass:** later (changes the shipped live race)
**Deliverable:** frontend: the phone sends its look and draws every car in the look the lobby gave it

## Outcome
In a live race every car has its own look, the same on every phone. A player's own car is drawn in the look the lobby gave it, so it matches what the others see.

## Out of scope
- The room's member list does not show car pictures.
- Driving, grip and times are unchanged.
- The look is not changed during a race.

## Contract
- **Needs from [[spec-15-02-looks-in-lobby]]:** `create` and `join` accept `look`; `state.members` items carry `look`.
- **Provides:** none.
- **Needs:** [[spec-14-03-lobby-screens]] (the socket client sends `create` and `join`) and [[spec-14-04-live-race]] (the other cars and their colours).

## Business rules
- The phone sends its account look (or its guest look, kept on the phone; the default when neither exists) with `create` and `join`.
- Every car in the race, the player's own included, is drawn in the `look` of its `state` member. The race starts with the looks in the last `state` before `start`.
- The seven join-order colours in `src/game/liverace.js` are retired; the labels stay as they are.
- A look is never changed by this spec: it only draws.

## Decided by the agent
- The player's own car is drawn in the lobby look, not the account look, so every phone shows the same car.

## Acceptance scenarios
- **Own car matches the lobby.** Given Ana hosts with red, white, single and Ben joins with the same look and is given red, yellow, single, when the race starts, then Ben's phone draws his own car as red, yellow, single.
- **Others see the same look.** Given the same lobby, when the race starts, then Ana's phone draws Ben's car as red, yellow, single.
- **No two cars alike.** Given a lobby of four, when the race starts, then the four cars are drawn in four different looks.

## Definition of done
- [ ] Each scenario passes as a test, written first (`tests/unit/liverace.test.js`, `e2e/live-race.spec.js`).
- [ ] `make check` passes.
