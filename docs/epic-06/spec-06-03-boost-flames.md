---
type: spec
status: Complete
epic: "06"
updated: 2026-12-19
---
# Spec 06-03: boost flames

**Status:** Complete — 2026-12-19
**Epic:** [[epic-06]]
**Deliverable:** the flames that show the boost: two sprites in `src/render/flames.js`, drawn from `boost` of [[spec-06-02-drift-boost]].
**Pass:** later

## Outcome
While the car has a boost ([[spec-06-02-drift-boost]]), flames come out of its back, so the player sees the boost they feel. A second after the boost starts the flames are gone. Nothing changes in how the car drives, and nothing is sent to the server.

## Out of scope
- Any change to the boost itself: when it starts, how long it lasts, how fast it is.
- Sound, smoke, a boost meter, and any change to the tyre marks.
- Flames on the ghost car or on a board's ghost: a ghost holds positions only.
- A setting to turn the flames off (the system's "reduce motion" already changes them).

## Answered by Gandalf
| # | Question | Answer |
| --- | --- | --- |
| 1 | Split the boost into two specs? | Yes: the rules first ([[spec-06-02-drift-boost]]), then the flames here |
| 2 | Which first? | [[spec-06-02-drift-boost]], then this one |

## Contract
**Provides:** nothing to other specs; it only draws.

**Needs:** `boost` from [[spec-06-02-drift-boost]] in the drive state. Written after the build, from the code as shipped.

## Business rules
- **Flames while boosted.** While the car's `boost` is above 0, two small orange and yellow puffs (one per side of the rear) are drawn at the back of the car, in the direction it points. They flicker. When `boost` reaches 0 they are gone in the same frame.
- **Reduce motion.** When the system asks for reduced motion, the flames are a steady glow and do not flicker.
- **Under the car, over the marks.** The flames are drawn over the tyre marks and under the car.
- **Only the player's car.** The ghost and a board's ghost get none.
- **The same in every world.** The flames are in `src/render/` only; the rules are not touched.

## Decided by the agent
- Two sprites, built once with the scene, moved and given their strength each frame, as the tyre marks are, so nothing new is made while racing (A-014's redraw on change gets one more reason: it redraws every frame while `boost > 0`).
- The flicker is a fixed pattern of the race's step count, not `Math.random` or the clock, so a test sees the same picture.
- Size: each puff about a third of the car's width, long as a quarter of its length.
- 60 frames a second on the emulated phones with the flames showing, held by the "no new objects" browser test, as for the tyre marks (spec 06-01).
- No pull request label: only `src/render/` and tests change, and it is merged by the runner when its checks are green. Gandalf looks on a phone (his word on the pull request), as for spec 07-01.
- It is built after [[spec-06-02-drift-boost]] is merged: it reads `boost` from the drive state and from `window.__game`.
- The flicker never flashes more than 3 times a second, the usual limit for photosensitive players, and keys off the step count.
- The flames follow `boost` only: a fall, a restart, a finish and a return to the menu clear the boost, so they vanish in the same frame; a refreshed boost keeps them going with no restart or pop.
- "Reduce motion" is read when the scene is built and again when the system changes it.
- The colours are plain orange and yellow.
- The browser tests set the boost through the `boost` test hook of [[spec-06-02-drift-boost]], so they do not depend on driving a slide.
- `docs/current/look.md` says what the flames look like, and `docs/decisions/agent.md` gets a line (A-097).
- Flames also show in the builder's test drive, since it is the player's car.
- Rebuilding the scene (menu, race, restart) destroys the old flame sprites before building new ones, so they are never doubled; the "no new objects" test covers it.
- Flames show while the car is stationary or reversing as long as `boost > 0`, and sit behind the car's rear in its heading.
- The limit of 3 flashes a second is a flicker period of at least 20 steps, held by a pattern test in `e2e/`.
- Paused means no redraw: the frozen frame is held and the step-count flicker resumes where it left off.
- The steady glow under reduced motion uses a fixed middle strength, not full brightness.
- Build order: check that spec 06-02's pull request is merged before starting (it is, #200).

## Acceptance scenarios
- **Flames show.** Given a boost, when the race is drawn, then flames show behind the car (browser test, both phones).
- **Gone with the boost.** Given a boost, when 60 steps have passed, then the flames are gone, and `boost` in `window.__game` is 0.
- **Reduced motion.** Given the system asks for reduced motion, when a boost is drawn, then the flames are drawn the same in two frames in a row (browser test).
- **Not on the ghost.** Given a ghost beside a boosted car, when the race is drawn, then only the player's car has flames.
- **No new objects.** Given a race with many boosts, when it runs, then the number of drawn objects stays the same after the first boost (browser test).
- **Pausing freezes them.** Given a boost, when the race is paused, then the flames stay as they are and go on when it resumes.

## Definition of done
- [x] each scenario passes as a test, written first, in `e2e/`
- [x] `docs/current/look.md` says what the flames look like
- [x] `make check` passes (merged with `check`, `iphone` and `guard` green)
- [x] Gandalf has looked on a phone

## Status notes
- 2026-12-19: the owner confirmed the flames look right on a phone. CI's iPhone run passed when #203 merged.
