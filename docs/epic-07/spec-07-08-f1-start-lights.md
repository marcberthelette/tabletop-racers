---
type: spec
status: Complete
epic: "07"
updated: 2026-12-18
---
# Spec 07-08: F1 start lights

**Status:** Complete — 2026-12-17
**Epic:** [[epic-07]]
**Deliverable:** the start lights: the five lights in `src/game/race.js` (a 180-step countdown) and the light board drawn from its state in `index.html` and `src/main.js`.
**Pass:** later: it replaces the 3, 2, 1 countdown that is shipped ([[racing]]).

## Outcome
Before a race, a light board at the top centre of the screen shows five red lights that come on one after another, half a second apart. Then the whole board disappears at once, the timer starts and the car may go. There are no numbers and no "Go". A player sees the start coming by the lights alone.

The approved look (owner, 2026-12-17; the picture is the look, as spec 07-04's was, so the build is not `guarded`). The light board is a dark bar with five lamps in sockets, hung over the track at the top centre:

![[spec-07-08-lights.png]]

## Out of scope
- The start sound (`docs/ideas.md`).
- Any change to the timer, laps, best times or ghosts, except that the countdown is now the lights' length.
- Other worlds' light boards: a later world brings its own look as data.
- A reaction-time score.

## Contract
**Provides:** `COUNTDOWN = 180` and `LIGHT_STEP = 30`: five lights, one every 30 steps, then the board goes out and the race starts. [[spec-14-04-live-race]] holds the same countdown until a shared lights time.

**Needs:** [[spec-02-03-race]] for the race's clock. Written after the build, from the code as shipped.

## Business rules
- **Answers of the owner (2026-12-17):** no 3, 2, 1 and no "Go", only the lights; one light every half second; all lights disappear together at the start; nothing stays on screen after the start (owner answers #1 and #2 of the review).
- **Five steps, half a second apart:** the first light comes on 0.5 s after the countdown begins, the second at 1.0 s, the third at 1.5 s, the fourth at 2.0 s and the fifth at 2.5 s. The countdown therefore lasts 3.0 s, as the shipped one does.
- **The start:** at 3.0 s the lights and their board disappear together, and at that same moment the timer starts. The car may not move before then, as today.
- **After the start:** nothing of the board stays on screen, so the timer and the lap label have the space they have today.
- **Pause:** pausing during the countdown freezes the lights where they are; Resume carries on from there.
- **Restart and Race again:** the lights start over from none lit.
- **Nothing flashes:** each light comes on once and stays lit; no blinking, so motion settings do not change them.
- **Lit and unlit differ by more than colour:** a lit light is bright red with a glow; an unlit one is dark with a white rim.
- **Themed by the world:** the board's colours and the light colour come from the world's data, so a later world brings its own with no code change. A world with no light colour uses red.

## Decided by the agent
- The board is a dark rounded bar with five round lamps in sockets, about half the screen's width at the top centre, under the timer; the drawing is the picture the owner approves.
- Steps are counted in the game's fixed 60-steps-per-second clock: 30 steps a light, 180 steps in all, so the lights follow the same counter as the start and the unit test holds the start time.
- The lights and the board are redrawn from the countdown's state each frame, so Restart, Race again, a double tap or a pause at the start cannot leave a light stuck or run the sequence twice.
- The builder's test drive shows the same lights, since it shares the countdown.
- On very short phones (such as 640 by 320) the board shrinks so it does not touch the pause button or the lap label.
- The board is page elements and CSS (`#lights`), set each frame by `src/main.js`, rather than drawn in PixiJS: it is a small fixed HUD piece like the timer, and the world's colours reach it as CSS variables, as the buttons' do. The countdown rule stays in `src/game/race.js`.
- The board sits under the pause menu and the dialogs (they cover it), unlike the timer, which stays above them; on a short phone (640 by 320) the lamps shrink to 20 pixels.
- The keyboard hint ("Arrows or WASD to drive") shows during the countdown, as before.

## Acceptance scenarios
- **No numbers.** Given a race is about to start, when the countdown runs, then no 3, 2, 1 or "Go" shows, only the light board.
- **One by one.** Given the countdown, when each half second passes, then one more light is lit, left to right; the fifth is lit at 2.5 s.
- **The start.** Given all five lights lit, when 3.0 s has passed, then the board is gone and the timer starts at the same moment.
- **Same length.** Given the countdown, when it ends, then the start is 3.0 s after it began, as before this spec (unit test on the countdown length).
- **Nothing left.** Given the race has started, when the screen is read, then no light or board is on it.
- **Pause.** Given the race is paused during the countdown, when Resume is tapped, then the lights carry on from where they stopped.
- **Restart.** Given a restart or Race again during the countdown, when it begins, then no light is lit and the count starts from the first.

## Definition of done
- [x] the owner approved the look in the picture in this spec (2026-12-17)
- [x] each scenario passes as a test, written first (unit test for the countdown steps; Playwright on Android and iPhone for the lights)
- [x] `docs/current/racing.md` describes the lights in place of 3, 2, 1, Go
- [x] `make check` passes
