---
type: spec
status: Complete
epic: "23"
updated: 2026-12-24
---
# Spec 23-02: collision against the computer

**Status:** Complete — 2026-12-23
**Epic:** [[epic-23]]
**Pass:** first: builds something not shipped yet, off until the player turns it on
**Deliverable:** frontend: the choice, and bumping in a solo race
**Guarded:** no

## Outcome
In Race against, a player turns Collision on. The computer's cars are then solid: the player bumps them and they bump each other. Such a race saves no time.

## Out of scope
Lobby races ([[spec-23-04-live-collision]]), ghosts (never solid), computer cars that steer round anyone, effects or sound on a hit.

## Contract
Needs: [[spec-23-01-contact-rules]] gives `createContacts`, `race.push` and `opponents.push`. The Start row it sits under is [[spec-23-06-solo-grid]]'s, built first.

Provides: a setting `collision` (boolean, default false) in `createSettings` (`src/storage.js`, entry `tabletop-racers:settings`); only an explicit `true` reads as on. Additive.

## Business rules
- **The choice** is a "Collision" row, Off and On, in Race against under Start ([[spec-23-06-solo-grid]]). It applies and is saved on the tap, and is read when a race starts, as the opponents are.
- **When it acts:** Collision on and at least one computer car. Otherwise the race is exactly today's: same driving, times, ghost and board.
- **Who is solid:** the player's and the computer's cars while racing. Not solid: in the countdown, while falling, after finishing. Ghosts never.
- **Each step:** every car drives, then the contacts are worked out and every push applied. A paused or finished race works out none.
- **No time is saved** when it acts: no best time, no own ghost, nothing sent to a board, no "New best" and no question to publish. The stored best and ghost stay as they were, and the ghost still races. A finish, quit or restart still counts as a try and a race, as today.
- **Said on the finish panel:** "Collision on: time not saved", under the place.
- Speed: a race with 3 computer cars and collision on keeps 60 frames per second on a mid-range phone; held by working out contacts for at most 4 cars a step, with no drawing added.

## Decided by the agent
- The row is in Race against, beside the choice of opponents, not in Settings; it shows with None too.
- Off by default.
- Tries and the race count still go up: they are not times.
- The wording of the finish line.
- A finished computer car is driven through, so it never blocks the line.
- The builder's test drive has no computer cars, so collision does nothing there.
- Whether collision acts is fixed at each start and Restart and not read again at the finish.
- When it acts, the finish also leaves the track's stored waypoints and times as they are (no `tracks.setTimesLayers`).
- The finish panel still shows the stored best, with no "New best" and the smaller confetti; older unsent bests still upload.
- `collision` is part of the unchanged-value check in `createSettings().set`.
- Every car goes to `step` on each racing step, with `solid: false` when falling or finished, and each push is applied once.
- A `?test` hook places cars, so the browser tests repeat.
- A pushed computer car that cannot find its way back is fixed in `src/game/opponents.js`, with a unit test.
- At most 4 cars holds the frame rate; no separate test for it.

## Acceptance scenarios
- **Kept.** Given no setting, then Off; given On tapped and the game reloaded, then On.
- **Bump.** Given Collision on and 1 computer car, when the player drives into it, then both cars are moved apart.
- **Off.** Given Collision off, when the same is done, then they pass through each other.
- **No cars.** Given Collision on and no computer car, when a race is finished, then the best time and ghost are saved as today.
- **Not saved.** Given Collision on and a computer car, when finished faster than the best, then the best, the ghost and the board are unchanged and the panel says the time is not saved.
- **Still finishes.** Given computer cars that have been pushed off the road, then they return and finish.
- **Fits.** Given a 568 by 320 phone, then every choice in Race against and its Done button can be reached.

## Definition of done
- [x] Each scenario passes as a test, written first, on both phones for the screen ones
- [x] `docs/current/` ([[racing]], [[settings]], [[driving]]) describes it
- [x] `make check` passes

## Status notes
Accepted by the owner (2026-12-24), not measured: 60 frames a second with 3 computer cars and collision on, on a mid-range phone.
