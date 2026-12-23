---
type: spec
status: Built
epic: "25"
updated: 2026-12-23
---
# Spec 25-01: wide start format

**Status:** Built — iPhone tests still to pass in CI — 2026-12-23
**Epic:** [[epic-25]]
**Pass:** first: builds something not shipped yet
**Deliverable:** the rules for the wide start/finish piece: its shape, the track check and the track code
**Guarded:** yes: architecture (the track code is read by the server and shared links)

## Outcome
A lap track whose start/finish is on the wide road can be checked, edited by the rules, written as a code and read back.

## Out of scope
Racing it ([[spec-25-02-wide-start-race]]), drawing it ([[spec-25-04-wide-start-drawing]]), placing it ([[spec-25-05-builder-pieces]]). Wide start or finish pieces for A to B.

## Contract
Needs: [[spec-22-01-piece-format]] (in the code today). Provides to every other spec, in `src/game/`. Additive.

**Type `wideStartFinish`:** 2 columns by 1 row unturned, a wide port north and a wide port south, road borders the lines x = 0.25 and x = 1.75. Rotation 0, 90, 180 and 270 are four different pieces: the race runs north, east, south, west, as with `startFinish`. No `flip`. `ports()` gives the north port first, so the race direction is read as for `startFinish`. `borders` and `centre` run from the unturned south port to the north, the whole length of the piece.

**`isStartFinish(type)`** in `pieces.js`: true for `startFinish` and `wideStartFinish`. Everything that asks for the start/finish asks this.

**Track check:** a lap needs exactly one piece of either kind. A to B refuses both.

**Track code `T3`:** used only when the start/finish is `wideStartFinish`. Same layout and letters as `T2`, the first move made from a wide road, the last joining the start's wide port on the same two cells. Laps only. Every other track writes exactly the `T1` or `T2` code it does today. `MAX_CODE` stays 102.

## Business rules
- Every valid track has one code; reading refuses any other spelling and never throws.
- A `T3` code with mode A to B is "This is not a track code".
- A game without this spec reads `T3` as a newer version's link (`link.js` does today); after it, `link.js` reads `^T[04-9]` as newer.
- The piece is always a waypoint, like `startFinish`.

## Decided by the agent
- The piece is 2 by 1, the size of the wide straight, with the road 1.5 wide.
- A `T3` code rather than new letters in `T2`, as A-169 sets for new pieces.
- `api/openapi.json` changes in words only: the length limit is the same.
- The tests that use `T3` as an example of a newer version move to `T4`.
- `writeCode` picks `T3` before the `T2` branch, since `isWide` is true for the new piece.
- The code's start cell is the top-left of the two-cell footprint; reading marks both cells taken and needs the closing end wide and on both.
- A version 3 code with an A to B kind is refused. Zero or two start/finish pieces give today's messages.
- `docs/current/tracks.md` describes `T3`.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | There is no wide start/finish piece; what does wide only do at the start? | A new wide start piece (replaces "not yet", [[epic-22]] answer 6) |

## Acceptance scenarios
- **Round trip.** Given a lap with the wide start at each of the four rotations, when written and read, then the same track comes back with a `T3` code.
- **Old codes stay.** Given the built-in tracks and a `T2` track, then their codes are unchanged.
- **One start.** Given a lap with a narrow and a wide start/finish, when checked, then it is refused.
- **Width.** Given a narrow piece against the wide start, then it is refused at that cell.
- **Bad text.** Given a `T3` A to B code, or one that does not close, then a problem comes back.

## Definition of done
- [x] Each scenario passes as a test, written first
- [ ] `make check` passes
