---
type: spec
status: Specified
epic: "02"
updated: 2026-12-12
---
# Spec 02-03: race against the clock

**Status:** Specified — 2026-12-12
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
- **During a race:** next to the timer, a lap race shows the lap, such as "Lap 2/3". Crossing the start/finish with a tile missed shows "Missed a tile" for about 2 seconds, and the lap count does not go up.
- **A to B:** the race ends on reaching the finish tile with every tile passed.
- **Pause button:** a small pause button, at least 44 by 44 CSS pixels, in a top corner inside the safe area, away from the driving controls. It stops the race and the timer and offers Resume, Restart and Menu. Restart goes back to the countdown; Menu goes back to the menu. A race quit or restarted this way saves nothing.
- **Coming back:** after the tab was hidden or the phone turned to portrait, the race waits on the pause menu (Resume, Restart, Menu). It never carries on by itself.
- **Finish screen:** time, best lap for laps, the best time so far, and "New best!" when beaten; buttons to race again or go back to the menu.
- **Best times:** saved only on the player's own device, in the browser, never sent anywhere; per track, mode and number of laps, through one storage module outside `src/game/`. Missing, broken or unavailable storage means no best time yet, never an error. Every storage key starts with `tabletop-racers:`, because while the game is on github.io all of the owner's GitHub Pages sites share one web address and so one storage. The game's final address is `tabletop-racers.marcberthelette.com` (the project name, for now), set up before the first `make publish`, since moving it later loses every saved time and track. Setting up the address is the owner's step: the DNS record at Cloudflare, GitHub's domain check, and Enforce HTTPS in the repository's Pages settings once GitHub has issued the certificate. Browsers keep `http://` and `https://` saves apart, so HTTPS is enforced before the first `make publish`. The site stays on GitHub Pages' free hosting. Because `make publish` replaces everything on `gh-pages`, the domain file goes in `public/CNAME`, which the build copies. This spec opens that change as its own `guarded` pull request, with the owner's three steps as a checklist; the owner merges it only once all three are done.
- Progress and timing live in `src/game/` and are deterministic.

## Answered by the owner (2026-12-12)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Can the player quit or restart a race halfway? | Yes: a small pause button with Resume, Restart and Menu. A quit race saves nothing |
| 2 | Where does saved data live while the game is on github.io? | Prefix every storage key with `tabletop-racers:`. Settle the final address before the first release |
| 3 | Coming back from a hidden tab or portrait: carry on or wait? | Wait on the pause menu in both cases. Spec 02-02 matches |
| 4 | Is the first `make publish` the first release, by which the address is settled? | Yes. The address will be `tabletop-racers.marcberthelette.com`. Saving stays on the player's own device |
| 5 | Who sets up the address, and how does it survive a second publish? | The owner sets it up. The domain file goes in `public/CNAME`, in its own `guarded` pull request. Name: the project name for now |
| 6 | What shows during a race, and when a lap doesn't count? | "Lap 2/3" next to the timer; "Missed a tile" for about 2 seconds when the line is crossed with a tile missed |
| 7 | Is the `public/CNAME` pull request part of this spec? | Yes: opened `guarded`, with DNS and GitHub's domain check as a checklist. The owner merges it after both |
| 8 | Is Enforce HTTPS a third step before the first publish? | Yes. DNS is at Cloudflare, hosting is GitHub Pages (free) |

## Acceptance scenarios
- **Countdown.** Given a race starting, when gas is held during the countdown, then the car stays put until Go.
- **Lap counts.** Given a lap race, when the car passes every tile in order and crosses the start/finish, then the lap count goes up by one.
- **Shortcut.** Given a lap race, when the car skips a tile and crosses the start/finish, then the lap does not count and "Missed a tile" shows.
- **Lap shown.** Given a 3-lap race, when the first lap counts, then "Lap 2/3" shows next to the timer.
- **Laps end.** Given a 3-lap race, when the third lap counts, then the race ends and shows total time and best lap.
- **A to B end.** Given an A to B race, when the car reaches the finish having passed every tile, then the race ends with its time.
- **Pause.** Given a race running, when the page is hidden for five seconds and shown again, then the timer shows the same time as before and the pause menu is open.
- **Portrait pause.** Given a race running, when the phone turns to portrait and back, then the pause menu is open and the timer has not moved.
- **Quit.** Given a race running, when the player taps pause and then Menu, then the menu shows and no best time is saved.
- **Restart.** Given a race running, when the player taps pause and then Restart, then the countdown starts again with the timer at zero.
- **New best.** Given a best time saved for this track, mode and laps, when a faster race finishes, then "New best!" shows and the new time is saved.
- **Broken storage.** Given storage that throws or holds garbage, when a race finishes, then the finish screen shows with no best time and nothing breaks.
- **Storage key.** Given a race that finishes, when its best time is saved, then the key starts with `tabletop-racers:`.
- **Exact.** Given the same inputs twice, when raced, then the times are identical.
- **Phone.** Given a phone, when the player picks a track and finishes a one-lap race, then the finish screen shows a time (browser test).

## Definition of done
- [ ] Each scenario is a test, written first and seen failing
- [ ] The three built-in tracks are valid for their mode (unit test)
- [ ] A `guarded` pull request adds `public/CNAME` with `tabletop-racers.marcberthelette.com`, with the owner's three steps as a checklist (Cloudflare DNS record, GitHub's domain check, Enforce HTTPS); the owner merges it
- [ ] `make check` passes on both phones
