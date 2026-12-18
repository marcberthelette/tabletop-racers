---
type: epic
status: Specified
epic: "06"
updated: 2026-12-18
---
# Epic 06: drifting

**Status:** Specified — 2026-12-18
**Kind:** Feature

## Goal
Cornering feels like a toy racer: the car slides through hard turns at speed, and the player catches it. A long, clean drift pays off with a burst of speed.

## Specs, in build order
1. [[spec-06-01-drift]]: automatic drift in hard turns at speed, with fading tyre marks.
2. [[spec-06-02-drift-boost]]: a burst of speed after a long drift: the rules, car data and rules version (a later pass; after [[spec-09-07-light-check]]).
3. [[spec-06-03-boost-flames]]: the flames that show the boost (a later pass; after spec 06-02).

## Answered by the owner (2026-12-13)
All as the agent recommended.

| # | Question | Answer |
| --- | --- | --- |
| 1 | Drift button or automatic? | Automatic: grip drops in hard turns at speed; no new button |
| 2 | A reward for drifting? | None for now, only the feel; a boost could be a later spec |
| 3 | Shown on the table? | Faint tyre marks that fade after about 2 seconds |
| 4 | Best times set before? | Kept |
| 5 | Does the pull request wait for the owner? | Yes: it stays open until the owner has driven it on a real phone |

## Answered by Gandalf (2026-12-18)
For [[spec-06-02-drift-boost]], all as the agent recommended.

| # | Question | Answer |
| --- | --- | --- |
| 6 | Which epic? | This one, as spec 06-02 |
| 7 | Can the boost take the car above its top speed? | Yes: 25% above, for a second, so a drift lap can beat a clean one |
| 8 | A button or automatic? | Automatic after a long slide; no button; flames show it |
| 9 | A looser check of leaderboard runs? | Yes, and then more: spec 09-07 ([[spec-09-07-light-check]]) drops the speed tests, so the boost needs no change to the check; only `RULES_VERSION` goes to 2 |
| 10 | Which first, the boost or the light check? | The light check (spec 09-07), then the boost |
| 11 | Split the boost in two specs? | Yes: the rules (06-02), then the flames (06-03) |

## Out of scope
A drift button, a drift score, sound, smoke, changes to the off-road speed or the fall. (A boost was out of scope for spec 06-01 and is spec 06-02.)
