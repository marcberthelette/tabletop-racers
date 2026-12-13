---
type: spec
status: Specified
epic: "09"
updated: 2026-12-13
---
# Spec 09-02: leaderboard for the built-in tracks

**Status:** Specified — 2026-12-13
**Epic:** [[epic-09]]
**Pass:** first

## Outcome
For Short loop, Long loop and A to B, the game shows the 10 best times from all synced players for the chosen mode and laps, with racer names, and lets the player race the ghost of any of them. The server checks each run with the game's own rules, so a faked time does not reach the board.

## Out of scope
Boards for saved tracks (they come with sharing), the warning and blocking of cheaters (this pass only logs them), friends or rivals, weekly boards.

## Business rules
- **Built-in tracks only** (owner answer #2): one board per built-in track, mode and laps, holding each player's best time; the top 10 are shown.
- **Ghosts of the board:** each board time keeps its ghost; the player can pick one to race against, beside their own ghost (epic 04).
- **The server checks every run** (owner answer #6): it replays the ghost through the rules in `src/game/`: the car never goes faster than the car's top speed allows between samples, every tile is passed in order, and the time matches the ghost's length. A run that fails is flagged and kept off the board.
- **Log only, for now** (owner answer #13): a flag is written to the server's log with the ID, racer name, run and reason. Nothing different is sent back: the client gets the same answer as for an accepted run. The planned warning at the first flag and the block after 3 are a later pass, once the log shows the check is fair.
- **Not available is normal:** when the server is off, the board says "Not available right now" and racing, ghosts and best times work as today.
- **Synced players only:** a player on Pause or Opt out still sees the board but appears on it only while Sync is on.

## Decided by the agent
- Built after 09-01.
- The board shows on the finish panel and under a "Leaderboard" button on the menu, for the chosen track, mode and laps: rank, racer name, time; the player's own row is highlighted, with their rank shown below the 10 when they are lower.
- API: `GET /api/v1/boards/<track>/<mode>/<laps>` answers the top 10 and, with the player's ID, their rank; `GET /api/v1/ghosts/<entry>` answers one ghost. Boards are cached by the server for 10 seconds.
- A newer best from the same player replaces their entry; a slower run changes nothing.
- The speed check allows 10% over the car's top speed between two samples, for rounding; falls and respawns (spec 03-04) are allowed jumps back to the road.
- Ghosts are stored as the phone sends them (A-021's format), at most 256 KB each.
- A board ghost raced against plays like the player's own ghost, in a different colour; it never changes the race (epic 04's rules).
- The flag log is a plain file beside the database, one line per flag, readable by the owner on the machine.
- Opt out and "Delete my times" remove the player's entries from every board at once.

## Answered by the owner (2026-12-13)
| # | Question | Answer |
| --- | --- | --- |
| 2 | Which tracks | The three built-in tracks, top times with ghosts |
| 6 | Cheating | The server re-checks each run with the game's rules; a flagged run is ignored |
| 13 | Repeat offenders | One warning, then blocked after 3; for now the server only logs flags and sends nothing different back |

## Acceptance scenarios
- **Top 10.** Given 12 synced players on Short loop with 3 laps, when the board is asked for, then it shows the 10 fastest with racer names, fastest first (unit test).
- **Own rank.** Given a player ranked 14th, when they open the board, then the 10 show and their row "14 · Crunchy Toaster" shows below (browser test).
- **Race a board ghost.** Given the board, when the player picks the 1st place ghost and races, then it plays in its own colour beside their own ghost and never changes the race (browser test).
- **Faked time.** Given a run whose ghost moves faster than the car can, or skips a tile, when it is sent, then it is not on the board, the flag log has a line for it, and the client's answer is the same as for an accepted run (unit test).
- **Honest run with a fall.** Given a real run with a fall off the table, when it is sent, then it is accepted (unit test).
- **Server off.** Given the server unreachable, when the board is opened, then it says "Not available right now" and racing works as usual (browser test).
- **Not synced.** Given a player on Pause, when they finish a best, then it is not on the board, and the board still shows to them (browser test).

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] The board calls are added to the API contract in `docs/current/`
- [ ] `make check` passes
