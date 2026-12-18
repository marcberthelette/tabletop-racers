---
type: spec
status: Complete
epic: "06"
updated: 2026-12-18
---
# Spec 06-01: drifting

**Status:** Complete — 2026-12-18
**Epic:** [[epic-06]]
**Deliverable:** the drift: grip that falls in a hard turn at speed (`src/game/drive.js`, numbers in `src/game/cars.js`) and the fading tyre marks drawn in `src/render/`.
**Pass:** later

## Outcome
Taking a turn hard at speed, the back of the car swings out and slides, leaving faint tyre marks, and the player catches it by easing the steering. Gentle driving feels as it does today.

## Out of scope
A drift button, a boost, score or reward for drifting, sound or smoke, a drift setting, changes to off-road speed, the fall or how tiles count.

## Contract
**Provides:** car data `driftGrip` (0.25 of normal grip) and `driftTurn`, and a drive state that says whether the car is sliding. [[spec-06-02-drift-boost]] reads the slide's length from it.

**Needs:** [[spec-02-02-drive]] for the handling it changes. Written after the build, from the code as shipped.

## Business rules
- **Automatic** (owner answer #1): the drift comes from steering hard at speed; there is no new button or key. At low speed, or steering gently, the car handles as today.
- **Held turns drift, taps do not** (owner answer #6): steering is on or off, so the drift builds up over how long a turn is held at speed (about 0.3 s). Short taps steer as today; only a held turn slides.
- **No reward** (owner answer #2): drifting changes only the feel; nothing is counted or boosted.
- **Tyre marks** (owner answer #3): while the car slides, faint dark marks are left on the table under it; each fades away over about 2 seconds. They never slow or block anything.
- **Best times kept** (owner answer #4): times saved before stay, and ghosts replay as recorded (they keep positions, spec 04-01).
- **The owner drives it first** (owner answer #5): the pull request that builds this stays open until the owner has driven it on a real phone and says it feels right; `make start WIFI=1` serves it to the phone. It is labelled `guarded` so no runner merges it first (owner answer #7).
- **Always catchable:** the slide angle (between where the car points and where it moves) stays under 90 degrees, and letting go of the steering ends the slide within about half a second.
- **Same every time:** the drift runs on the race's fixed steps (A-011), so the same controls always give the same drive and time.
- Every built-in track can still be raced to the finish: the drift stays drivable.

## Decided by the agent
- Grip falls as speed and how long the turn has been held rise together: full grip below half of top speed or with no steering; at top speed with a turn held 0.3 s or more it drops to a share set in the car data (`driftGrip`, set to 0.25 of normal), and comes back over about 0.3 s once the steering is let go or the car slows. All the numbers are car data in `src/game/cars.js`, so the owner's tuning is a data change.
- `driftTurn` (a faster turn while drifting) is set to 1, so the turn rate is unchanged, and sliding tyres scrub speed: `driftDrag`, 2 tiles per second per second at a 90 degree slide. Found while building: with `driftGrip` 0.35 and `driftTurn` 1.2 the autopilot's drift laps were up to 5 steps faster than clean laps on all three built-in tracks, which breaks "never faster"; these three numbers (0.25, 1, 2) keep every built-in track at 4 steps or more slower than clean. The car data keeps all three, so the owner's tuning is a data change.
- Off the road, the world's off-road grip multiplies the car's; on the breakfast table it is 1, so the car slides no differently off the road, and at 40% speed it rarely drifts at all.
- "Sliding" means the angle between where the car points and where it moves is more than 25 degrees; that is when marks are left. (Found while building: the "about 8 degrees" first written cannot hold, since today's handling already slides about 11 degrees on a 0.1 s tap and 18 degrees in a long turn, so 25 is the first angle only a drift reaches.)
- Tyre marks: two short dashes (one per rear wheel) every second step while sliding, from a fixed pool of 200 that is reused oldest first; each fades from 25% opacity to none over 2 seconds; drawn above the track and below the props, ghost and car. Built once per race, so nothing new is made each frame. None in the builder.
- The slide rule stays in `src/game/drive.js`; whether the car is sliding, and its slide angle, are part of the car's state, so `src/render/` only draws marks from it and `window.__game` (under `?test`) can report it.
- A-001 gets a replacement entry (A-023) naming the drift.
- The numbers are a first guess; the owner's drive on a phone (owner answer #5) tunes them, and the tuned values go in this list.
- The issue stays `in-progress` while the pull request waits for the owner, so a second run skips it.
- A-023 is already recorded; the build adds no second entry.
- A drift lap is never faster than a clean lap: a unit test holds it on each built-in track (see `driftDrag` above).
- The ghost draws no tyre marks: it keeps only positions (A-021).
- 60 frames a second on the emulated phones with all 200 marks showing, held by the "no new objects" browser test.
- While any mark is still fading the scene redraws each frame, an exception to drawing only on change (A-014); once all have faded it stops.
- `make start WIFI=1` already exists; nothing new is needed for the owner's drive.
- A later run on the `in-progress` issue resumes the open pull request, never opens a second one; the `guarded` label goes on when the pull request opens, before any check is green.
- If `main` moves while the pull request waits, `main` is merged into the branch (never rebased and force-pushed) and `make check` runs again.
- The owner's tuning goes into the same pull request: the car data and the numbers in this list.
- Switching straight from left to right keeps the held-turn time, so a flick keeps the slide; holding both counts as no steering and starts recovery.
- While falling off the table and after coming back, the drift resets to full grip and no marks are left.
- Marks fade on game steps, so pausing freezes them; Restart and a new race clear them.
- The builder's test drive drifts and leaves marks like a race; "none in the builder" means its editing grid.
- A-024 replaces A-023 to add the held turn (owner answer #6).

## Answered by the owner (2026-12-13)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Drift button or automatic? | Automatic: grip drops in hard turns at speed; no new button |
| 2 | A reward for drifting? | None for now, only the feel |
| 3 | Shown on the table? | Faint tyre marks that fade after about 2 seconds |
| 4 | Best times set before? | Kept |
| 5 | Does the pull request wait for the owner? | Yes: it stays open until the owner has driven it on a real phone |
| 6 | Steering is on or off: should every held turn above half speed drift? (review round 1) | No: the drift builds up over about 0.3 s of a held turn; short taps steer as today |
| 7 | May the pull request be labelled `guarded` to wait for the owner's drive? (review round 1) | Yes |

## Acceptance scenarios
- **Drifts in a hard turn.** Given the car at top speed on an open table, when full steering is held, then within half a second it slides by more than 25 degrees (unit test).
- **Gentle driving unchanged.** Given the car below half of top speed, or at top speed with no steering, when it drives, then it slides no more than today (unit test against today's numbers).
- **Taps do not drift.** Given the car at top speed, when steering is tapped for under 0.1 s at a time, then it never slides more than 25 degrees (unit test).
- **Catches.** Given a drifting car, when the steering is let go, then the slide is under 25 degrees within half a second, and while drifting the slide angle never reaches 90 degrees (unit test).
- **No faster.** Given each built-in track, when a lap with drifts and a clean lap are driven, then the drift lap is not faster (unit test).
- **Same every time.** Given the same controls step by step, when a drive with drifts is run twice, then both end in exactly the same place (unit test).
- **Still drivable.** Given each built-in track, when the test autopilot races it, then it finishes (unit test, as today).
- **Marks.** Given a drifting car in a race on both emulated phones, when it slides, then tyre marks are drawn and they are gone about 2 seconds later (browser test).
- **No new objects.** Given a race with many drifts, when it runs, then the number of drawn objects stays the same after the first drift (browser test).
- **Owner's drive.** Given the pull request, when the owner has driven it on a real phone, then they say it feels right before it merges (owner check).

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] The owner has driven it on a real phone and approved the feel
- [x] [[driving]] and [[look]] in `docs/current/` describe the drift and the marks
- [x] `make check` passes
