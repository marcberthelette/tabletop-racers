---
type: spec
status: Complete
epic: "07"
updated: 2026-12-18
---
# Spec 07-09: finish celebration

**Status:** Complete — 2026-12-17
**Epic:** [[epic-07]]
**Deliverable:** the finish confetti: the pieces in `src/game/confetti.js` and their drawing in `src/render/confetti.js`.
**Pass:** first: nothing like it is shipped.

## Outcome
When a race ends, a short burst of confetti falls behind the finish panel. When the player beats their best time, the burst is bigger and lasts a little longer, so a new best feels like a win.

The approved look (owner, 2026-12-17; the picture is the look, so the build is not `guarded`). The confetti falls behind the finish panel:

![[spec-07-09-confetti.png]]

## Out of scope
- Sound (`docs/ideas.md`).
- Sharing the celebration or a picture of it.
- Any change to the time, the best time, the ghost or the leaderboard.
- A celebration on a quit, a restart or the builder's test drive: only a finished race counts.

## Contract
**Provides:** a burst of about 40 pieces for 1.5 s on a finish, about 150 for 3 s on a new best, removed when the player leaves the panel.

**Needs:** [[spec-07-02-pause-finish-settings]] for the finish panel and the best-time result of [[spec-02-03-race]]. Written after the build, from the code as shipped.

## Business rules
- **Once per finish:** the burst plays once when the finish panel appears. Race again or Menu does not replay it.
- **Which burst:** a new best (marked "New best!" today, and a first finish on a track counts as one) gets the large burst; any other finish, an equal time included, gets the small burst.
- **Taps:** taps on the finish panel are ignored for 300 ms, as today, so the burst cannot block or start a race.
- **Reduce motion:** with "reduce motion" on, no confetti falls; the panel shows as it does today.
- **Behind the panel:** the confetti is drawn behind the finish panel and never covers its buttons or text.
- **Colours from the world:** the confetti colours come from the world's data, so a later world brings its own.

## Decided by the agent
- Ordinary finish: about 40 pieces falling for 1.5 seconds.
- New best: about 150 pieces falling for 3 seconds, with a second small burst a quarter second later.
- Pieces are small rectangles, spun as they fall, in the world's accent colours and white.
- The second small burst of a new best is drawn together with the first one at the start, so the once-per-finish rule holds.
- The pieces are removed when the burst ends, and at once when Race again or Menu is tapped mid-burst, so none carry into the next race.
- A capped number of pieces, 150, drawn from the burst's list; colours from the world's data, white if it has none.
- Speed: no dropped frames on the test phones while the burst falls (set at build; a number a test holds).
- Drawn in `src/render/confetti.js` on a 2D canvas of its own (not PixiJS, so the scene is not redrawn every frame), at most 150 rectangles; the pieces' paths come from a seed in the pure `src/game/confetti.js` (so a test can hold them), and the colours are the world's `confetti` list (breakfast: red, green, yellow, blue, orange, white). "Reduce motion" is read when the finish panel shows.

## Acceptance scenarios
- **Finish.** Given a race finished, when the finish panel shows, then a small burst of confetti falls behind it.
- **New best.** Given a finish that is a new best, when the panel shows, then the large burst falls.
- **Once.** Given the finish panel shows, when Race again is tapped and the next race finishes, then each finish plays its own burst once.
- **Reduce motion.** Given "reduce motion" is on, when a race finishes, then no confetti falls.
- **Taps.** Given the burst is falling, when the finish panel is tapped, then taps are ignored for 300 ms as today.

## Definition of done
- [x] the owner approved the look in the picture in this spec (2026-12-17)
- [x] each scenario passes as a test, written first (Playwright on Android and iPhone for the burst and reduce motion)
- [x] `docs/current/racing.md` describes the finish celebration
- [x] `make check` passes
