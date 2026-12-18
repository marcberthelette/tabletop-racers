---
type: spec
status: Complete
epic: "09"
updated: 2026-12-18
---
# Spec 09-07: a light check of runs

**Status:** Complete — 2026-12-18
**Epic:** [[epic-09]]
**Deliverable:** a lighter server check in `server/check.js` and `src/game/check.js`: only that the car passed every tile in order and that the ghost is as long as the time says.
**Pass:** later

## Outcome
The server keeps the ghost as the phone sent it and only checks that the time is valid: the car went through every tile of the track, in order, and the ghost is as long as the time says. Everything else the check tested is gone: speed, speeding up, turning, the off-road speed, the fall, the respawn and copied ghosts. The rules the server runs shrink to a small part of what they are, so a change to how the car drives (the drift boost, [[spec-06-02-drift-boost]]) no longer means changing the check. Cheating is handled by people instead: players tell Gandalf, and he resets that player's times from the server with one command.

This replaces the strict check of [[spec-09-02-leaderboard]] (owner answers #6 and #46, changed by Gandalf's request on 2026-12-18). Gandalf accepts the cost: a time can now be faked by anyone who sends a ghost that passes the tiles in order, and the top of a board is only as honest as the reports. If it becomes a problem, he can bring the check back.

## Out of scope
- A way for players to report a cheater inside the game, such as a Report button on a board row (a later pass, if cheating shows up). Players write to the game's email address on the privacy page.
- A list of blocked players, or any limit on what a player may send after a reset: a reset only removes what is on the server.
- Reviewing ghosts by hand or a tool to watch a ghost on the server: a board's ghosts can be raced from the pause menu as today.
- Any change to the tries cap, the send IDs, the 10-minute ghost limit, the rules version, or to which tracks are checked (built-in and published ones; a track that is not published is still stored and never checked or shown).
- A change to the phone: the game sends and shows exactly what it did.

## Answered by Gandalf
| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic? | Epic 09, as spec 09-07 |
| 2 | How do players report a cheater? | Out of scope: no button; they use the game's email address |
| 3 | What counts as a valid time? | Every tile passed in order, and the ghost's length matches the time; nothing else is checked |
| 4 | How do you reset a player? | A `make` target that takes the player's racer name |
| 5 | In what order do this and the drift boost go? | This first; spec 06-02 then leaves the check alone |

## Contract
**Provides:** the reasons logged to `flags.log` (`tiles`, `length`, `laps`, `mode`) and a rules version bump; the server keeps the ghost as the phone sent it.

**Needs:** [[spec-09-02-leaderboard]] for the check it replaces and [[spec-04-01-ghost]] for the ghost. Written after the build, from the code as shipped; the exact calls are in `api/openapi.json`.

## Business rules
- **A run is valid when** its ghost passes every tile of the track in the order the race counts them, for the laps asked, and ends at the line in the step its time says; and the ghost is as long as the time says (the time in steps, plus the rounding the ghost already has). These two tests are all the server asks of a run on a built-in or published track. The tile order is read from the same rules the race uses (`src/game/race.js`), so a later waypoint layer (see `docs/ideas.md`) changes it in one place.
- **A run that is not valid** is handled as a flagged run is today: it is not stored as the player's entry and never replaces their best, the player is told nothing (the phone counts it as sent), and a line goes to `flags.log` with the time, the player's ID, the first 8 letters of the track's fingerprint, mode, laps, time and a reason: `tiles`, `length`, `laps` or `mode`. The log keeps its rules: 30 days, 5 MB, Opt out deletes the player's lines.
- **Nothing else is tested.** A run that is fast, off the road, turns sharply, falls oddly, or copies another player's ghost is stored and shown if it passes the two tests above. The ghost is recorded as the phone sent it.
- **Gone from the code and the database:** the strict rules in `src/game/check.js`, their use in `server/check.js`, `CHECK_VERSION` and the check at the server's start, the `flags` table and the check-version column of `results`, and the copied-ghost scan. The database format goes from 6 to 7 and the move drops the table and the column; entries on the boards stay as they are.
- **Resetting a player.** `make reset-player PLAYER=<racer name>` is Gandalf's command, run on the server machine, in the way of `make server`: never by CI or an agent. It finds the player by racer name and deletes all of their times, ghosts and tries, on every track, as Delete my times does. The player keeps their ID, name and PIN, can race and send again, and is not blocked. It prints how many times it deleted. A name that is not a player prints "No player named <name>", changes nothing and exits with an error; running it twice for the same name deletes nothing the second time. A board that was cached shows the player gone within 10 seconds.
- **Everything else stays as it is.** Rules version 1, the 409 when the versions differ, the tries cap, send IDs, the cleanups, Opt out and Delete my times.

## Decided by the agent
- The log file keeps its name `flags.log` and its place beside `db/`, since the tries cap also writes to it; only the runs' table goes.
- The reasons in the log are `tiles`, `length`, `laps` and `mode`; the reasons that belonged to tests that are gone are removed.
- Runs flagged by the old check are not kept: the table goes with them, and they were never entries on a board. Entries on a board stay, including any that the old check let through.
- `make reset-player` runs a small script inside the server's container (`docker compose exec`), through the same writer as Delete my times (`server/results.js`), and takes the name exactly as a board shows it. It asks nothing: the command is Gandalf's and it names the player.
- The check stays pure in `src/game/` (so it is held by unit tests with no server), as the rules the server reads are still there; only its size changes.
- `docs/current/server.md`, `docs/current/racing.md` where it names the check, the privacy page's lines about flagged runs, the leaderboard spec's description of the check (not edited: it is a frozen spec) and `docs/decisions/agent.md` are brought up to date; the decision says how to bring the old check back: revert the code, and add a later database move that makes the `flags` table and the check-version column again (a revert alone leaves the database at format 7 without them; A-092).
- `make reset-player` with no name, or a name no player holds, prints how to use it (or that the name is unknown), changes nothing and exits with an error.
- The `flags` data is deleted with no archive: it is a log of refused runs, never entries on a board.
- The move from format 6 to 7 runs in one transaction and is safe to run twice: a second start does nothing, and a crash midway leaves format 6. A test runs it twice.
- A reset runs in one transaction in `server/results.js`, so a send in flight sees all of the player's times or none; a send after it is stored as normal. A reset player's phone may send old times again with Sync, which the rule "can race and send again" allows; `docs/current/server.md` says so.
- The ghost's length may differ from the time by the rounding the ghost already has (the existing constant); a unit test holds the edges: exact, one step over, one step under.
- `laps` means a lap count the track and mode do not allow, and `mode` an unknown mode; both are tested before the tiles are walked. An empty, mistyped or oversized ghost is refused in the same silent way, logged as `length`, and the existing size and 10-minute limits stay.
- A reset leaves `flags.log` as it is; its 30-day and 5 MB limits already cover it. Running the move or the reset twice is safe.
- The database goes from format 7 to 8, not 6 to 7: `look` (spec 13-02) took 7 (A-094). The move is a function that skips what is not there, so every older format still moves up.
- Reasons (A-095): `tiles` also covers a finish not in the step the time says and a layout that does not fit the table; `length` also covers an empty ghost or one that is not text of a ghost; a ghost of the wrong length is a quiet refusal, never a 400, while a ghost that is not text or is longer than any race can make (`MAX_GHOST`) is still a malformed call.
- With an odd time the car may be up to 0.25 tile short of the line: a number that does not depend on the car, so the check never reads its speed.
- The runs stored before a track is published are checked inside the publish transaction (`checkStored`), since no check version marks them any more.
- The pull request is `guarded`: server code, the anti-cheat rules and the privacy page; it is merged by Gandalf. The first thing a test of the new database move checks is that every entry stored before it is still on its board.

## Acceptance scenarios
- **A valid run is kept.** Given a run whose ghost passes every tile in order for 3 laps and is as long as its time, when it is sent, then it is stored and on the board.
- **A skipped tile is refused.** Given a ghost that misses one tile, when it is sent, then the answer is the same as for a kept run, nothing is stored, and the log has one line with reason `tiles`.
- **Tiles out of order are refused.** Given a ghost that passes the tiles in the wrong order, when it is sent, then nothing is stored and the log says `tiles`.
- **A ghost of the wrong length is refused.** Given a ghost twice as long as its time, when it is sent, then nothing is stored and the log says `length`.
- **Speed is not tested.** Given a ghost that passes every tile in order at 10 tiles per second and is the right length, when it is sent, then it is stored.
- **Turning and falls are not tested.** Given a ghost that turns on the spot and falls without shrinking, when it is sent, then it is stored.
- **A copied ghost is stored.** Given a ghost identical to another player's entry, when it is sent, then it is stored.
- **Old entries stay.** Given a database of format 6 with entries and flags, when the server starts, then it moves to format 7, every entry is on its board as before, the `flags` table is gone and no entry is checked again.
- **A reset deletes a player's times.** Given a player with times, ghosts and tries on three tracks, when `make reset-player PLAYER=<name>` runs, then their times, ghosts and tries are gone on all three, other players' entries are untouched, and the command prints the number deleted.
- **A reset keeps the account.** Given a reset player, when they race and send again, then it is stored as for any player.
- **An unknown name changes nothing.** Given a name no player has, when the command runs, then it prints "No player named <name>", deletes nothing and exits with an error.
- **A reset twice.** Given a player who was just reset, when the command runs again, then it deletes nothing.
- **The tries cap still logs.** Given a send over the cap, when it is sent, then it is not counted and a line goes to `flags.log`, as before.
- **Opt out still clears the log.** Given a player with lines in `flags.log`, when they Opt out, then their lines are gone.

## Definition of done
- [x] each scenario passes as a test, written first; the old check's tests for what is gone are deleted with it, and no other test is weakened
- [x] `docs/current/server.md` and `docs/current/racing.md` say what is now true, and the privacy page matches
- [x] `make check` passes
- [x] the pull request is labelled `guarded`
