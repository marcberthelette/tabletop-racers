---
type: spec
status: Specified
epic: "06"
updated: 2026-12-13
---
# Spec 06-01: drifting

**Status:** Specified — 2026-12-13
**Epic:** [[epic-06]]
**Pass:** later

## Outcome
Taking a turn hard at speed, the back of the car swings out and slides, leaving faint tyre marks, and the player catches it by easing the steering. Gentle driving feels as it does today.

## Out of scope
A drift button, a boost, score or reward for drifting, sound or smoke, a drift setting, changes to off-road speed, the fall or how tiles count.

## Business rules
- **Automatic** (owner answer #1): the drift comes from steering hard at speed; there is no new button or key. At low speed, or steering gently, the car handles as today.
- **No reward** (owner answer #2): drifting changes only the feel; nothing is counted or boosted.
- **Tyre marks** (owner answer #3): while the car slides, faint dark marks are left on the table under it; each fades away over about 2 seconds. They never slow or block anything.
- **Best times kept** (owner answer #4): times saved before stay, and ghosts replay as recorded (they keep positions, spec 04-01).
- **The owner drives it first** (owner answer #5): the pull request that builds this stays open until the owner has driven it on a real phone and says it feels right; `make start WIFI=1` serves it to the phone.
- **Always catchable:** a drift never spins the car right round by itself, and letting go of the steering ends the slide within about half a second.
- **Same every time:** the drift runs on the race's fixed steps (A-011), so the same controls always give the same drive and time.
- Every built-in track can still be raced to the finish: the drift stays drivable.

## Decided by the agent
- Grip falls as steering and speed rise together: full grip below half of top speed or with no steering; at top speed with full steering it drops to a share set in the car data (`driftGrip`, starting at 0.35 of normal), and comes back over about 0.3 s once the steering eases or the car slows. All the numbers are car data in `src/game/cars.js`, so the owner's tuning is a data change.
- While drifting, the car turns a little faster (`driftTurn`, starting at 1.2 times the turn rate), so the nose swings in as the back slides out.
- Off the road, the world's off-road grip already multiplies the car's, so the car slides more there; at 40% speed it stays gentle.
- "Sliding" means the angle between where the car points and where it moves is more than about 8 degrees; that is when marks are left.
- Tyre marks: two short dashes (one per rear wheel) every second step while sliding, from a fixed pool of 200 that is reused oldest first; each fades from 25% opacity to none over 2 seconds; drawn above the track and below the props, ghost and car. Built once per race, so nothing new is made each frame. None in the builder.
- The slide rule stays in `src/game/drive.js`; whether the car is sliding, and its slide angle, are part of the car's state, so `src/render/` only draws marks from it and `window.__game` (under `?test`) can report it.
- A-001 gets a replacement entry (A-023) naming the drift.
- The numbers are a first guess; the owner's drive on a phone (owner answer #5) tunes them, and the tuned values go in this list.

## Answered by the owner (2026-12-13)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Drift button or automatic? | Automatic: grip drops in hard turns at speed; no new button |
| 2 | A reward for drifting? | None for now, only the feel |
| 3 | Shown on the table? | Faint tyre marks that fade after about 2 seconds |
| 4 | Best times set before? | Kept |
| 5 | Does the pull request wait for the owner? | Yes: it stays open until the owner has driven it on a real phone |

## Acceptance scenarios
- **Drifts in a hard turn.** Given the car at top speed on an open table, when full steering is held, then within half a second it slides by more than 8 degrees (unit test).
- **Gentle driving unchanged.** Given the car below half of top speed, or at top speed with no steering, when it drives, then it slides no more than today (unit test against today's numbers).
- **Catches.** Given a drifting car, when the steering is let go, then the slide is under 8 degrees within half a second, and the car never turns more than half a turn from where it was heading when the drift began (unit test).
- **Same every time.** Given the same controls step by step, when a drive with drifts is run twice, then both end in exactly the same place (unit test).
- **Still drivable.** Given each built-in track, when the test autopilot races it, then it finishes (unit test, as today).
- **Marks.** Given a drifting car in a race on both emulated phones, when it slides, then tyre marks are drawn and they are gone about 2 seconds later (browser test).
- **No new objects.** Given a race with many drifts, when it runs, then the number of drawn objects stays the same after the first drift (browser test).
- **Owner's drive.** Given the pull request, when the owner has driven it on a real phone, then they say it feels right before it merges (owner check).

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] The owner has driven it on a real phone and approved the feel
- [ ] [[driving]] and [[look]] in `docs/current/` describe the drift and the marks
- [ ] `make check` passes
