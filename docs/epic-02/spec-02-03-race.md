---
type: spec
status: Complete
epic: "02"
updated: 2026-12-18
---
# Spec 02-03: race against the clock

**Status:** Complete — 2026-12-13
**Epic:** [[epic-02]]
**Pass:** first: it built something not yet shipped.
**Deliverable:** racing against the clock: `createRace` in `src/game/race.js`, the three built-in tracks in `src/game/tracks.js`, the menu, the pause menu and the finish screen, and best times in `src/storage.js`.

## Outcome
The player picks a built-in track and a mode, races it against the clock after a countdown, and sees their time and whether it beat their best, which the phone remembers.

## Out of scope
Opponents and ghosts. Racing the player's own tracks ([[spec-02-04-builder]]). Sharing times.

## Contract
**Provides:** `createRace({ track, mode, laps, car, world })` (countdown, timer in steps, lap and tile progress), `formatTime(steps)`, `hud(state)`, `TRACKS`, and `createBests(open)` with the key `tabletop-racers:best:<track>:<mode>:<laps>`. Every later spec that saves something uses the `tabletop-racers:` prefix and this storage module.

**Needs:** [[spec-02-01-tile-track]] and [[spec-02-02-drive]]. Written after the build, from the code as shipped.

## Business rules
- **Built-in tracks:** three, all valid by [[spec-02-01-tile-track]]: two lap tracks of different difficulty, one A to B track. The agent designs them, with plain menu names ("Short loop", "Long loop", "A to B"); the owner can change names and layouts in the pull request.
- **Choosing:** a menu lists the tracks; a lap track asks for 1 to 5 laps, 3 by default.
- **Countdown:** 3, 2, 1, Go. Controls do nothing before Go.
- **Timer:** counts game steps from Go, shown as minutes, seconds and hundredths. It never uses the wall clock, so pausing (tab hidden, phone turned to portrait) stops it.
- **Progress:** a lap or an A to B run counts only after the car has passed every tile of the path in order. Skipping a tile (a shortcut) means the lap or run does not count until the skipped tile is passed.
- **Laps:** the race ends after the chosen number of laps. Show total time and best lap.
- **During a race:** next to the timer, a lap race shows the lap, such as "Lap 2/3". Crossing the start/finish with a tile missed shows "Missed a tile" for about 2 seconds, and the lap count does not go up.
- **A to B:** the race ends on reaching the finish tile with every tile passed. Reaching the finish with a tile missed shows "Missed a tile" for about 2 seconds, as for laps, and the race goes on.
- **Pause button:** a small pause button, at least 44 by 44 CSS pixels, in a top corner inside the safe area, away from the driving controls. It stops the race and the timer and offers Resume, Restart and Menu. Resume carries on straight away, with no countdown. Restart goes back to the countdown; Menu goes back to the menu. A race quit or restarted this way saves nothing.
- **Coming back:** after the tab was hidden or the phone turned to portrait, the race waits on the pause menu (Resume, Restart, Menu). It never carries on by itself.
- **Finish screen:** time, best lap for laps, the best time so far, and "New best!" when beaten or when it is the first finish for that track, mode and laps; buttons to race again or go back to the menu.
- **Best times:** saved only on the player's own device, in the browser, never sent anywhere; per track, mode and number of laps, through one storage module outside `src/game/`. Missing, broken or unavailable storage means no best time yet, never an error. Every storage key starts with `tabletop-racers:`, because while the game is on github.io all of the owner's GitHub Pages sites share one web address and so one storage. The game moves to its own address, `tabletop-racers.marcberthelette.com`, before any `make publish` that includes saving, since moving it later loses every saved time and track: see [[spec-02-06-go-live]].
- Progress and timing live in `src/game/` and are deterministic.

## Decided by the agent
- The tracks (`src/game/tracks.js`), each laid along a route from its start tile. "Short loop": the 8 by 5 rectangle of [[spec-02-02-drive]], 22 tiles. "Long loop": 12 by 8, 36 tiles, eight corners with a U-bend at the top, so the grass inside the U is the tempting shortcut. "A to B": 12 by 8, 20 tiles, up, over and down to the far side.
- The menu shows the three tracks in a row and, for a lap track, the laps 1 to 5 in a row below, then Race. Short loop and 3 laps are chosen when the game opens.
- Each countdown number shows for one second (60 steps); "Go" then shows for one second while the race runs.
- A tile is passed when the car's centre enters it. The line is across the middle of the start/finish tile (or of the finish tile, for A to B), where the white line is drawn; it counts when crossed in the race direction.
- "Missed a tile" shows for 120 steps (2 seconds). It does not show when the car rolls back over the line and forward again without leaving the start/finish tile.
- Hundredths are cut, not rounded, so a time never reads better than it was.
- A time equal to the best is not a new best.
- Storage that cannot be read or written shows no best time and no "New best!", since nothing could be remembered. Garbage in a saved best counts as no best, so the next finish replaces it.
- Best times are whole steps, saved under `tabletop-racers:best:<track>:<mode>:<laps>` (A to B uses 1 lap).
- The pause button is a 48 pixel circle at the top right; the timer and lap sit at the top centre; the countdown and "Missed a tile" show large in the middle without blocking touches.
- The driving buttons, timer and pause button show only during a race; the menu, pause menu and finish screen cover the track.

## Answered by the owner (2026-12-12)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Can the player quit or restart a race halfway? | Yes: a small pause button with Resume, Restart and Menu. A quit race saves nothing |
| 2 | Where does saved data live while the game is on github.io? | Prefix every storage key with `tabletop-racers:`. Settle the final address before the first release |
| 3 | Coming back from a hidden tab or portrait: carry on or wait? | Wait on the pause menu in both cases. Spec 02-02 matches |
| 4 | Is the first `make publish` the first release, by which the address is settled? | Yes. The address will be `tabletop-racers.marcberthelette.com`. Saving stays on the player's own device |
| 5 | Who sets up the address, and how does it survive a second publish? | The owner sets it up. The domain file goes in `public/CNAME`, in its own `guarded` pull request. Name: the project name for now (moved to spec 02-06) |
| 6 | What shows during a race, and when a lap doesn't count? | "Lap 2/3" next to the timer; "Missed a tile" for about 2 seconds when the line is crossed with a tile missed |
| 7 | Is the `public/CNAME` pull request part of this spec? | No longer: going live is its own spec, [[spec-02-06-go-live]] |
| 8 | Is Enforce HTTPS a third step before the first publish? | Yes. DNS is at Cloudflare, hosting is GitHub Pages (free) (moved to spec 02-06) |
| 9 | After Resume, straight on or a short countdown? | Straight on. Revisit when times are shared or ghosts arrive |
| 10 | A to B: what shows on reaching the finish with a tile missed? | "Missed a tile" for about 2 seconds, as for laps |
| 11 | Does "New best!" show on the first finish, with no earlier best? | Yes: the time is saved as the best |
| 12 | Who names and lays out the built-in tracks? | The agent, with plain names ("Short loop", "Long loop", "A to B"); the owner changes them in the pull request |

## Acceptance scenarios
- **Countdown.** Given a race starting, when gas is held during the countdown, then the car stays put until Go.
- **Lap counts.** Given a lap race, when the car passes every tile in order and crosses the start/finish, then the lap count goes up by one.
- **Shortcut.** Given a lap race, when the car skips a tile and crosses the start/finish, then the lap does not count and "Missed a tile" shows.
- **Lap shown.** Given a 3-lap race, when the first lap counts, then "Lap 2/3" shows next to the timer.
- **Laps end.** Given a 3-lap race, when the third lap counts, then the race ends and shows total time and best lap.
- **A to B end.** Given an A to B race, when the car reaches the finish having passed every tile, then the race ends with its time.
- **A to B missed.** Given an A to B race, when the car reaches the finish with a tile missed, then "Missed a tile" shows and the race goes on.
- **Pause.** Given a race running, when the page is hidden for five seconds and shown again, then the timer shows the same time as before and the pause menu is open.
- **Portrait pause.** Given a race running, when the phone turns to portrait and back, then the pause menu is open and the timer has not moved.
- **Quit.** Given a race running, when the player taps pause and then Menu, then the menu shows and no best time is saved.
- **Restart.** Given a race running, when the player taps pause and then Restart, then the countdown starts again with the timer at zero.
- **New best.** Given a best time saved for this track, mode and laps, when a faster race finishes, then "New best!" shows and the new time is saved.
- **First best.** Given no best time for this track, mode and laps, when a race finishes, then "New best!" shows and the time is saved.
- **Broken storage.** Given storage that throws or holds garbage, when a race finishes, then the finish screen shows with no best time and nothing breaks.
- **Storage key.** Given a race that finishes, when its best time is saved, then the key starts with `tabletop-racers:`.
- **Exact.** Given the same inputs twice, when raced, then the times are identical.
- **Phone.** Given a phone, when the player picks a track and finishes a one-lap race, then the finish screen shows a time (browser test).

## Definition of done
- [x] Each scenario is a test, written first and seen failing
- [x] The three built-in tracks are valid for their mode (unit test)
- [x] `make check` passes on both phones
