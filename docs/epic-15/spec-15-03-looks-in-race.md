---
type: spec
status: Specified
epic: "15"
updated: 2026-12-21
---
# Spec 15-03: each car in the race in its lobby look

**Status:** Specified — 2026-12-19
**Epic:** [[epic-15]]
**Pass:** later (changes the shipped live race)
**Deliverable:** frontend: the phone sends its look and draws every car in the look the lobby gave it. Guarded: a player's car look now goes to other players.

## Outcome
In a live race every car has its own look, the same on every phone. A player's own car is drawn in the look the lobby gave it, so it matches what the others see.

## Out of scope
- The room's member list does not show car pictures.
- Driving, grip and times are unchanged.
- The look is not changed during a race.

## Contract
- **Needs from [[spec-15-02-looks-in-lobby]]:** `create` and `join` accept `look`; `state.members` items carry `look`.
- **Provides:** none.
- **Needs:** the look words and drawing of [[spec-13-01-car-look]] (`makeCar`, `strictLook`, `DEFAULT_LOOK`); [[spec-14-03-lobby-screens]] (the socket client sends `create` and `join`) and [[spec-14-04-live-race]] (the other cars and their colours).

## Business rules
- The phone sends its account look (or its guest look, kept on the phone; the default when neither exists) with `create` and `join`.
- Every car in the race, the player's own included, is drawn in the `look` of its `state` member. The race starts with the looks in the last `state` before `start`.
- The seven join-order colours in `src/game/liverace.js` are retired; the labels stay as they are.
- A look is never changed by this spec: it only draws.
- A member with a missing or invalid `look` is drawn in `DEFAULT_LOOK`.
- The privacy page (`public/privacy.html`) says that your car's look goes to the players in your lobby.

## Decided by the agent
- The player's own car is drawn in the lobby look, not the account look, so every phone shows the same car.
- The look sent is `settings.look`, which a log-in overwrites with the account's; `create` and `join` in `src/live.js` gain a `look` argument.
- The lobby's look is never written to `settings.look`, or Sync would upload it to the account.
- Other cars stay 60% see-through and your own stays solid; a rematch redraws them from the new race's looks.
- [[server]] in `docs/current/` and the opening line of the privacy page, which say a guest sends nothing, are corrected in the same pull request.
- The server is updated before `make publish`: an old server sends no looks, so every other car would be the default.
- The seven-colours test in `tests/unit/liverace.test.js` is replaced, `look` joins the frame-size test in `tests/unit/live.test.js`, and [[multiplayer]] and [[look]] are updated.
- Players with the default look are all red, told apart mainly by a stripe about 4 px wide on a phone (estimated from the code, not checked on screen); this follows the clash order of [[spec-15-02-looks-in-lobby]].

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Two plain cars of one body colour look identical. Is that a clash? | Yes: [[spec-15-02-looks-in-lobby]] gives the joiner a stripe. |

## Acceptance scenarios
- **Own car matches the lobby.** Given Ana hosts with red, white, single and Ben joins with the same look and is given red, yellow, single, when the race starts, then Ben's phone draws his own car as red, yellow, single.
- **Others see the same look.** Given the same lobby, when the race starts, then Ana's phone draws Ben's car as red, yellow, single.
- **No two cars alike.** Given a lobby of four, when the race starts, then the four cars are drawn in four different looks.
- **The privacy page says so.** Given the privacy page, then it says your car's look goes to the players in your lobby.

## Definition of done
- [ ] Each scenario passes as a test, written first (`tests/unit/liverace.test.js`, `e2e/live-race.spec.js`).
- [ ] `make check` passes.
