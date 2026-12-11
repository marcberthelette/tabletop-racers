---
type: spec
status: Specified
epic: "02"
updated: 2026-12-11
---
# Spec 02-03: race against the clock

**Status:** Specified — 2026-12-11
**Epic:** [[epic-02]]

## Outcome
The player picks a built-in track and a mode, races it against the clock after a countdown, and sees their time and whether it beat their best, which the phone remembers.

## Out of scope
Opponents and ghosts. Racing the player's own tracks ([[spec-02-04-builder]]). Sharing times.

## Business rules
- **Built-in tracks:** three, all valid by [[spec-02-01-tile-track]]: two lap tracks of different difficulty, one A to B track.
- **Choosing:** a menu lists the tracks; a lap track asks for 1 to 5 laps, 3 by default.
- **Countdown:** 3, 2, 1, Go. Controls do nothing before Go.
- **Timer:** counts game steps from Go, shown as minutes, seconds and hundredths. It never uses the wall clock, so pausing (tab hidden, phone turned to portrait) stops it.
- **Progress:** a lap or an A to B run counts only after the car has passed every tile of the path in order. Skipping a tile (a shortcut) means the lap or run does not count until the skipped tile is passed.
- **Laps:** the race ends after the chosen number of laps. Show total time and best lap.
- **A to B:** the race ends on reaching the finish tile with every tile passed.
- **Finish screen:** time, best lap for laps, the best time so far, and "New best!" when beaten; buttons to race again or go back to the menu.
- **Best times:** saved on the phone per track, mode and number of laps, through one storage module outside `src/game/`. Missing, broken or unavailable storage means no best time yet, never an error.
- Progress and timing live in `src/game/` and are deterministic.

## Acceptance scenarios
- **Countdown.** Given a race starting, when gas is held during the countdown, then the car stays put until Go.
- **Lap counts.** Given a lap race, when the car passes every tile in order and crosses the start/finish, then the lap count goes up by one.
- **Shortcut.** Given a lap race, when the car skips a tile and crosses the start/finish, then the lap does not count.
- **Laps end.** Given a 3-lap race, when the third lap counts, then the race ends and shows total time and best lap.
- **A to B end.** Given an A to B race, when the car reaches the finish having passed every tile, then the race ends with its time.
- **Pause.** Given a race running, when the page is hidden for five seconds, then the timer shows the same time as before.
- **New best.** Given a best time saved for this track, mode and laps, when a faster race finishes, then "New best!" shows and the new time is saved.
- **Broken storage.** Given storage that throws or holds garbage, when a race finishes, then the finish screen shows with no best time and nothing breaks.
- **Exact.** Given the same inputs twice, when raced, then the times are identical.
- **Phone.** Given a phone, when the player picks a track and finishes a one-lap race, then the finish screen shows a time (browser test).

## Definition of done
- [ ] Each scenario is a test, written first and seen failing
- [ ] The three built-in tracks are valid for their mode (unit test)
- [ ] `make check` passes on both phones
