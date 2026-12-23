---
type: spec
status: Specified
epic: "23"
updated: 2026-12-23
---
# Spec 23-06: the grid against the computer

**Status:** Specified — 2026-12-23
**Epic:** [[epic-23]]
**Pass:** later: changes how shipped races against the computer start
**Deliverable:** frontend: the Start choice and the solo grid
**Guarded:** no

## Outcome
A race against the computer starts on a grid, and the player chooses to start at the front, at the back or at a random place.

## Out of scope
Lobby races, which shuffle places and ignore this choice ([[spec-23-04-live-collision]]).

## Contract
Needs: [[spec-23-05-grid-rules]] gives `createRace`'s `place`, `createOpponents`' `playerPlace`, and `gridPose` and `GRID_PLACES`.

Provides: a setting `start`, `"front"`, `"back"` or `"random"` (default `"front"`), in `createSettings` (`src/storage.js`, entry `tabletop-racers:settings`); anything else reads as `"front"`. Additive.

## Business rules
- With at least one computer car, every car takes a grid place, whether collision is on or off. With none, the race starts as today.
- **The choice** is a "Start" row, Front, Back and Random, in Race against under Level. It applies and is saved on the tap, and is read when a race starts.
- Front is place 0. Back is the place behind every computer car. Random draws evenly from the places 0 to the number of computer cars, at every start, Restart and Race again included.
- **No free lap for the player.** When every waypoint lies on the tiles between the backmost place in use and the line ([[spec-23-05-grid-rules]]), the player takes place 0, whatever the choice, which stays saved.
- `place` and `playerPlace` are passed only with at least one computer car.
- Times are saved from any place, unless collision stops it ([[spec-23-02-solo-collision]]).

## Decided by the agent
- A time set from the back or a random place counts: with the free-lap tracks sent to the front, it can only be slower.
- On a free-lap track the computer cars still take their places; every tile is a waypoint to them, so they get no free lap.
- The free-lap test is a pure function in `src/game/grid.js`, counting the tile the backmost car stands on; a lap track with no waypoint but the line counts as free-lap too. It is skipped from A to B and with no computer cars.
- Random is `Math.floor(random() * (count + 1))`. The Start row shows from A to B too, and nothing is said when a free-lap track overrides the choice.
- A `?test` hook lets a browser test fix the random draw.
- `start` is part of the `Settings` type and of the unchanged-value check in `createSettings().set`.
- The Start row is built like the other choice rows, and the card scrolls on a short phone.
- "Today's race" in [[spec-23-02-solo-collision]] includes this grid.
- The row shows with no opponents too.
- A to B keeps today's start, as in [[spec-23-05-grid-rules]].

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | On a track whose waypoints all sit just behind the line, a back place gets a free lap. Is that time saved? | No free lap: the player always starts at the front on such tracks |

## Acceptance scenarios
- **Kept.** Given no setting, then Front; given Back tapped and the game reloaded, then Back.
- **Front.** Given 3 computer cars and Front, then the player is level with the line, ahead of all three.
- **Back.** Given 3 computer cars and Back, then the player is behind all three.
- **Random.** Given Random and a fixed draw, then the player takes the drawn place, and a Restart draws again.
- **Free-lap track.** Given a track whose only waypoint is the tile before the line, 3 computer cars and Back, then the player starts at place 0 and no lap counts until the car has driven the full loop.
- **Alone.** Given no computer car and Back, then the start is today's.
- **Fits.** Given a 568 by 320 phone, then every choice in Race against and its Done button can be reached.

## Definition of done
- [ ] Each scenario passes as a test, written first, on both phones for the screen ones
- [ ] `docs/current/` ([[racing]], [[settings]]) describes it
- [ ] `make check` passes
