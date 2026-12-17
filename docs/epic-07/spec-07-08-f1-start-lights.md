---
type: spec
status: Specified
epic: "07"
updated: 2026-12-17
---
# Spec 07-08: F1 start lights

**Status:** Specified — 2026-12-17
**Epic:** [[epic-07]]
**Pass:** later: it replaces the 3, 2, 1 countdown that is shipped ([[racing]]).

## Outcome
Before a race, five red lights sit at the top centre of the screen and light up one after another as the countdown runs. When the countdown reaches Go, the lights go out together and the car starts. A player sees the start coming without reading numbers.

The look is not yet approved. Before the build, a picture of the lights in the race screen is added to this spec and the owner approves it (as spec 07-04 did), so the build is not `guarded`.

## Out of scope
- The start sound (`docs/ideas.md`).
- Any change to when the car may move, the timer, laps, best times or ghosts.
- Other worlds' lights: a later world brings its own colour as data.
- A reaction-time score.

## Business rules
- **Same length:** the countdown lasts as long as today's 3, 2, 1 and Go. Nothing starts sooner or later.
- **Five steps:** the lights light one at a time, left to right, in equal steps across the countdown. The fifth light is lit at the last step before Go.
- **Go:** all five lights go out at the same moment the timer starts. The car may not move before Go, as today.
- **Pause:** pausing during the countdown freezes the lights where they are, as it freezes the numbers today.
- **Restart and Race again:** the lights start over from the first.
- **Nothing flashes:** the lights switch on and off once per step; no blinking, so motion settings do not change them.
- **Themed by the world:** the light colour comes from the world's data, so a later world brings its own lights with no code change.

## Decided by the agent
- Five lights, each about a tenth of the screen width, in a row at the top centre, under the timer.
- Red when lit, dark grey when out; a thin white rim so an unlit light is still visible on the table.
- The step time is the countdown length divided by five, so the last light comes on about one step before Go.
- The lights are drawn in `src/render/`, not in `src/game/`; the countdown rule stays in `src/game/`.

## Acceptance scenarios
- **Five lights.** Given a race is about to start, when the countdown runs, then five lights show at the top centre, none lit.
- **One by one.** Given the countdown, when each step passes, then one more light is lit, left to right, and the fifth is lit before Go.
- **Go.** Given all five lights lit, when Go happens, then all five go out and the timer starts at the same moment.
- **Same timing.** Given the countdown, when it ends, then the start time is the same as before this spec (unit test on the countdown length).
- **Pause.** Given the race is paused during the countdown, when Resume is tapped, then the lights carry on from where they stopped.

## Definition of done
- [ ] the owner approves the look as a picture in this spec
- [ ] each scenario passes as a test, written first (unit test for the countdown; Playwright on Android and iPhone for the lights)
- [ ] `docs/current/racing.md` describes the lights in place of 3, 2, 1
- [ ] `make check` passes
