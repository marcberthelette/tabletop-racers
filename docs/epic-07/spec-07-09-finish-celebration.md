---
type: spec
status: Specified
epic: "07"
updated: 2026-12-17
---
# Spec 07-09: finish celebration

**Status:** Specified — 2026-12-17
**Epic:** [[epic-07]]
**Pass:** first: nothing like it is shipped.

## Outcome
When a race ends, a short burst of confetti falls behind the finish panel. When the player beats their best time, the burst is bigger and lasts a little longer, so a new best feels like a win.

The look is not yet approved. Before the build, a picture of the finish screen with the confetti is added to this spec and the owner approves it.

## Out of scope
- Sound (`docs/ideas.md`).
- Sharing the celebration or a picture of it.
- Any change to the time, the best time, the ghost or the leaderboard.
- A celebration on a quit, a restart or the builder's test drive: only a finished race counts.

## Business rules
- **Once per finish:** the burst plays once when the finish panel appears. Race again or Menu does not replay it.
- **New best:** a burst only when the finish is a new best, marked as "New best!" today. Otherwise a small burst (see below).
- **Taps:** taps on the finish panel are ignored for 300 ms, as today, so the burst cannot block or start a race.
- **Reduce motion:** with "reduce motion" on, no confetti falls; the panel shows as it does today.
- **Behind the panel:** the confetti is drawn behind the finish panel and never covers its buttons or text.
- **Colours from the world:** the confetti colours come from the world's data, so a later world brings its own.

## Decided by the agent
- Ordinary finish: about 40 pieces falling for 1.5 seconds.
- New best: about 150 pieces falling for 3 seconds, with a second small burst a quarter second later.
- Pieces are small rectangles, spun as they fall, in the world's accent colours and white.
- Drawn in `src/render/` with PixiJS; nothing in `src/game/` changes.

## Acceptance scenarios
- **Finish.** Given a race finished, when the finish panel shows, then a small burst of confetti falls behind it.
- **New best.** Given a finish that is a new best, when the panel shows, then the large burst falls.
- **Once.** Given the finish panel shows, when Race again is tapped and the next race finishes, then each finish plays its own burst once.
- **Reduce motion.** Given "reduce motion" is on, when a race finishes, then no confetti falls.
- **Taps.** Given the burst is falling, when the finish panel is tapped, then taps are ignored for 300 ms as today.

## Definition of done
- [ ] the owner approves the look as a picture in this spec
- [ ] each scenario passes as a test, written first (Playwright on Android and iPhone for the burst and reduce motion)
- [ ] `docs/current/racing.md` describes the finish celebration
- [ ] `make check` passes
