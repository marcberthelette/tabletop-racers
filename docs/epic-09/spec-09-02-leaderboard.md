---
type: spec
status: Complete
epic: "09"
updated: 2026-12-18
---
# Spec 09-02: leaderboard for the built-in tracks

**Status:** Complete — 2026-12-18
**Epic:** [[epic-09]]
**Deliverable:** the leaderboard: `POST /runs`, `GET /boards/{track}/{laps}` and `GET /ghosts/{entry}` in `server/`, the rules check in `src/game/rules.js` and `check.js`, and the board screen in `src/ui/board.js`.
**Pass:** first

## Outcome
For every built-in track (nine today: Short loop, Long loop, the six loops of [[spec-10-02-more-tracks]] and A to B), the game shows the 10 best times from all synced players for the chosen mode and laps, with racer names, and lets the player race the ghost of any of them. The server checks each run with the game's own rules, so a faked time does not reach the board.

## Out of scope
Boards for players' own tracks until they are published (owner answer #41; publishing comes with sharing), the warning and blocking of cheaters (this pass only logs them), friends or rivals, weekly boards.

## Contract
**Provides:** a board of the 10 best times per built-in track, mode and laps, with a rules version (`src/game/rules.js`) that the phone asks before sending, and a ghost for each entry. [[spec-09-06-shared-boards]] widens it to published tracks.

**Needs:** [[spec-09-01-server]] for the account, [[spec-04-01-ghost]] for the ghost format and [[spec-10-03-track-code]] for the track's address. Written after the build, from the code as shipped; the exact calls are in `api/openapi.json`.

## Business rules
- **Every built-in track** (owner answers #2 and #40): one board per built-in track and laps (the code already says the mode), holding each player's best time; the top 10 are shown. A race started through Random counts for the track it picked.
- **Players' own tracks** (owner answer #41): their synced runs are stored from 09-01 on, under the track's fingerprint, but no board shows until the track is published (sharing). The server then has the track's code, checks the stored runs, and the board appears already filled. Players who built the same layout meet on one board (spec 10-03, owner answer #7).
- **Ghosts of the board:** each board time keeps its ghost; the player can pick one to race against, beside their own ghost (epic 04).
- **The server checks every run on a board** (owner answer #6): it knows each built-in track's code, and replays the ghost through the rules in `src/game/`: the car never goes faster than the car's top speed allows between samples, every tile is passed in order, and the time matches the ghost's length. A run that fails is flagged and kept off the board. The check is strict (owner answer #46): beyond top speed, it tests speeding up, turning and the off-road speed (40%) against the car's data, with slack only for rounding. A careful fake can still pass; the docs say so.
- **Log only, for now** (owner answers #13 and #42): a flag is written to the server's log with the ID, the reason and a reference to the run; the racer name is read from the database when needed. The flag log follows 09-01's log rules: kept 30 days, capped in size, and a player's flags go with Opt out. Nothing different is sent back: the client gets the same answer as for an accepted run. The planned warning at the first flag and the block after 3 are a later pass, once the log shows the check is fair.
- **Not available is normal:** when the server is off, the board says "Not available right now" and racing, ghosts and best times work as today.
- **Synced players only** (owner answer #45): a player appears on boards once Sync is on. Picking Pause in Settings stops new sends but keeps their entries on the boards until "Delete my times" or Opt out, and Settings says so.
- **Boards are public** (owner answer #44): the privacy page, the 8th-race panel and Settings say that Sync puts the racer name, best times and tries on public boards.
- **Seeing boards without Sync** (owner answer #49): a player not on Sync (new, Pause or Opt out) sees a board only by tapping "Leaderboard" on the menu; that call sends no ID. The finish panel shows the board only with Sync on. The privacy page says that viewing a board sends the IP and the track's fingerprint to Cloudflare and the server.
- **Tries** (owner answer #43): with Sync on, every finish, quit or restart adds 1 to the player's tries for that track and laps. Nothing is sent during a race: at the end of a race the phone sends the tries counted since the last send, and, when the run is a new best, its time and ghost. Quits and restarts are counted on the phone and go with the next race end. The board shows each player's tries beside their time. This adds tries to what 09-01 sends.
- **Game and server in step** (owner answer #47): every send carries the game's rules version. When it differs from the server's, nothing from that race is sent or counted: no time, no ghost, no try. The finish card shows "New version available · Update", the update notice of [[spec-08-02-update-notice]]. The best is still kept on the phone, as any best is; it is never sent, since its rules are old. `docs/current/` says to update the server before `make publish`.
- **Flagged runs are kept 30 days** (owner answer #48), then deleted with their flag line; the privacy page says so.

## Decided by the agent
- Built after 09-01 and after [[spec-10-03-track-code]].
- **Checking the version first:** before sending, the phone asks the server's rules version with a GET carrying no player data, so a refused race sends nothing at all (#47). "Update" shows only when a newer game is live; otherwise the card says "Leaderboard not available right now". Bests from before the rules version existed go up tagged with the current version, and the check catches any that fail.
- **The strict check** needs no slack beyond rounding: the rules run in fixed 60-a-second steps and ghosts are rounded to 0.01. A run is checked in the call that sends it (A-048). The minimum race time for the tries cap is the countdown plus the fastest possible lap from the car's data. Copied ghosts are compared against every stored entry on that board, not only the top 10.
- **A flagged player's own rank** counts only accepted entries, which looks the same as a run still being checked.
- **Board ghosts** load under their own `owner` value, since `src/game/ghost.js` today accepts only "me". A player not on Sync has their own row found by racer name on the phone, since no ID is sent.
- **Tests:** each server test gets its own data folder.
- **Part (b) choices (A-048):** the check runs in the call, not in a worker (a few milliseconds); speeding up is tested from a standstill only, because a drift cannot be told from speeding up in recorded positions (a test that did would flag honest drifts: found by driving thousands of honest runs through it); the progress and the laps are followed as a set of possible states, since a car a hair from a tile's edge may or may not have passed it; flags have no foreign key, so a flag outlives a name unused for 7 days; the flag log is one file, `flags.log`, with the player's ID on each line, and Opt out rewrites it.
- **Part (c) choices (A-049):** `RULES_VERSION` is `src/game/rules.js`, read by both sides; `GET /version` is the check before a send, and a send with a different `rules` also answers 409 as a second guard, a send with no `rules` is taken as current. A try counts only for a built-in track's race that reached Go, so a quit during the countdown or a builder test drive counts nothing. The time cap is one race per 3 seconds (the countdown alone: a quit can come right at Go), the first free; a send over the cap, or over 50, is not counted and a line goes to `flags.log`, with no flag row. Tries and send IDs hang on the player by foreign key, so Opt out and the cleanups take them; a name with tries only, and no run, is deleted after 7 days with them. The player's own board row is always read fresh, and replaces its copy in the cached top 10. Database format 5.
- **After the first release (issue #145):** the board's title names the track and its laps (or A to B); the player's own row is dark text on a light gold, not gold on cream; a time with no count on record (an imported best) shows a dash, as the server answers `tries: null`, not 0.
- **Part (a) choices (A-047):** the Leaderboard button is a trophy icon beside Settings; the finish panel shows the top 3 and the player's own row (the screen shows 10); a row of the board is tapped to pick its ghost and a button races it; a board ghost stays chosen for that track and laps until cleared; the entry's `at` is optional on a run, so older phones still send.
- **Caching:** only the top 10 is cached, for 10 s; the player's own rank is worked out per request, marked `Cache-Control: private, no-store`.
- **What counts:** a flagged run's ghost is never served; only accepted runs count for 09-01's 7-day name cleanup, not a send of tries alone. Copied ghosts are compared against other players' entries only, so a player's own resend is not flagged.
- **Long or old runs:** going over the check's time limit means checking again later, not a flag; the limit sits well above a 10-minute run. Runs over the 10-minute ghost limit are stored but kept off boards without a flag. Runs sent before this spec carry no rules version; one that fails stays off boards with no flag line.
- **Rules version:** one constant in `src/game/`, changed only when handling or race rules change. Tries counted before a refused race go with it.
- **Text:** the privacy page, the 8th-race panel and Settings say ghosts are public too; Settings says Pause keeps entries until "Delete my times", Opt out or 12 months with no activity; the privacy page says runs are checked automatically and may be kept off boards.
- **Room for layers:** the board address leaves room for a layer code later (10-03 owner answer #16); the fingerprint stays as it is.
- **Removing a player** from boards is a manual step on the server machine, in `docs/current/`; no admin endpoint. "Delete my times" removes entries but keeps flag lines; only Opt out clears them (#42).
- **Known, for the later warn-and-block pass:** since Opt out clears flags (#42), a cheater can dodge a block by opting out and syncing again with a new ID.
- **09-01 extended:** its "what crosses the network" list and "Only what is listed" test gain the rules version, send ID, layout position and tries.
- **A server older than the game** (published before the server was updated) refuses the same way, but the finish card says "Leaderboard not available right now" instead of asking for an update.
- **Copied ghosts:** a ghost matching one already on that board within the check's slack is refused and flagged.
- **Tries:** at most 50 per send, and no more races than fit in the time since the last send; more is flagged. Each send carries a random ID kept with the unsent batch and reused on every retry, so a resend is not counted twice and two devices logged in as one player never clash; the server keeps send IDs 30 days per player. Tries go with "Delete my times" and Opt out; a player with tries but no time is not listed. Equal times rank whoever set it first higher.
- **The board answer** holds rank, name, time, tries and the random ghost ID, never the player ID.
- **The check** reads the ghost's positions without re-running the race, with a time limit per run; going over it means checking again later, never a flag. Tests feed recorded honest runs (falls, drifts, off-road) through it, and none may be flagged. When the checker's version changes, flagged runs still kept are checked again, so a wrong flag clears itself; each entry stores the checker version it passed, so a second start skips it.
- **Accepted for now:** many accounts on one board (09-01's caps limit it), runs made by a bot using the game's rules, and a handling change not resetting boards.
- **Falls** are accepted only after the car's middle passes the grid edge, about 1.5 s out, coming back in the middle of the last tile passed; any other jump is flagged. A run's time must match its ghost within one sample.
- **Flagged runs** never replace a player's honest entry, do not count for 09-01's 7-day name cleanup, are stored in the database and go with "Delete my times" and Opt out; the flag file is capped in size. Runs stored before this spec are checked once when the server starts, safely run twice. Each entry stores the rules version and car it was checked against; a rules change does not re-check old entries.
- **Writes and reads:** a faster best replaces the old in one conditional write, so two sends at once keep the faster; tries are added in the same way, so a resent count is not added twice (each send carries a number the server has not seen). Opt out and "Delete my times" clear the board cache at once. Ghost entry ids are random. The rank call sends the player ID in a header. An unknown fingerprint and a player's own track both answer "no board". Board and ghost reads fall under 09-01's per-IP limits and ghost cap.
- **Board ghosts** stay in memory, never saved on the phone, so A-022's 1 MB limit is unchanged.
- **Boards are addressed by fingerprint:** the server holds a table of the built-in tracks' codes and fingerprints, made from `src/game/tracks.js`; a board is `GET /api/v1/boards/<fingerprint>/<laps>`, and a fingerprint not on that table answers "no board" (it has runs stored only).
- **Ghosts follow the layout:** a run also sends where its layout sat on the grid (spec 10-03 stores it), so a board ghost from a layout placed elsewhere is shifted onto the player's layout before it plays.
- **Ghost size:** the strict format and size limit of 09-01 apply; one rule, not two.
- **A built-in track whose tiles change** in a later release gets a new code and fingerprint, so a new, empty board; the old board stays readable only through its old fingerprint (spec 10-03, A-034).
- **The epic page** is brought in line: Out of scope says "email, passwords other than the PIN" (09-01 owner answers #20 to #22) and "boards for players' own tracks until published".
- The board shows on the finish panel (with Sync on) and under a "Leaderboard" button on the menu, for the chosen track, mode and laps: rank, racer name, time; the player's own row is highlighted, with their rank shown below the 10 when they are lower.
- API: the board call answers the top 10 and, with the player's ID, their rank; `GET /api/v1/ghosts/<entry>` answers one ghost. Boards are cached by the server for 10 seconds.
- A newer best from the same player replaces their entry; a slower run changes nothing.
- Ghosts are stored as the phone sends them (A-021's format).
- A board ghost raced against plays like the player's own ghost, in a different colour; it never changes the race (epic 04's rules).
- The flag log is a plain file beside the database, one line per flag, readable by the owner on the machine.
- Opt out and "Delete my times" remove the player's entries from every board at once.

## Answered by the owner (2026-12-13)
| # | Question | Answer |
| --- | --- | --- |
| 2 | Which tracks | The three built-in tracks, top times with ghosts (replaced by #40) |
| 6 | Cheating | The server re-checks each run with the game's rules; a flagged run is ignored |
| 13 | Repeat offenders | One warning, then blocked after 3; for now the server only logs flags and sends nothing different back |
| 40 | Which tracks, now that there are nine built-in (2026-12-15) | Every built-in track |
| 41 | Players' own tracks: a board now or once published? (2026-12-15) | Once published; their runs are stored meanwhile |
| 43 | Count tries? | Yes: every finish, quit or restart counts; sent with the next race end; shown on the board |
| 44 | Say that boards are public? | Yes: on the privacy page, the 8th-race panel and Settings |
| 45 | Pause in Settings: do entries stay on boards? | Yes, until "Delete my times" or Opt out |
| 46 | How strict is the cheat check? | Strict: speeding up, turning and off-road speed too, slack only for rounding |
| 47 | Game and server on different rules versions | They must match; if not, nothing is sent and the player is asked to update; that race does not count as a try |
| 48 | How long are flagged runs kept? | 30 days, with their flag line |
| 49 | Players not on Sync: can they see boards? | Yes, only by tapping Leaderboard, sending no ID; the finish panel shows a board only with Sync on |
| 42 | The flag log and 09-01's log rules | Same rules: 30 days, capped, the ID and a run reference, cleared by Opt out |

Design review: 4 rounds (2026-12-15); round 4 found no question for the owner.

## Acceptance scenarios
- **Every built-in track.** Given the nine built-in tracks, when a board is asked for each one's fingerprint, then each answers a board, and a fingerprint of a player's own track answers "no board" (unit test).
- **Random counts.** Given a Random race that picked Teapot, when its best is synced, then it is on Teapot's board (browser test).
- **Top 10.** Given 12 synced players on Short loop with 3 laps, when the board is asked for, then it shows the 10 fastest with racer names, fastest first (unit test).
- **Own rank.** Given a player ranked 14th, when they open the board, then the 10 show and their row "14 · Crunchy Toaster" shows below (browser test).
- **Race a board ghost.** Given the board, when the player picks the 1st place ghost and races, then it plays in its own colour beside their own ghost and never changes the race (browser test).
- **Faked time.** Given a run whose ghost moves faster than the car can, or skips a tile, when it is sent, then it is not on the board, the flag log has a line for it, and the client's answer is the same as for an accepted run (unit test).
- **Honest run with a fall.** Given a real run with a fall off the table, when it is sent, then it is accepted (unit test).
- **Server off.** Given the server unreachable, when the board is opened, then it says "Not available right now" and racing works as usual (browser test).
- **Tries.** Given Sync on, when a player quits one race, restarts one and finishes one without a best, then after the finish the board shows 3 more tries for them on that track and laps, and nothing was sent before the finish (browser test).
- **Out of step.** Given a game on an older rules version than the server, when the player finishes a best, then nothing is sent, no try is counted, and the finish card shows "New version available · Update" (browser test).
- **Not synced.** Given a player on Pause, when they finish a best, then it is not sent, no board loads on the finish panel, their earlier entries stay on the board, and tapping Leaderboard on the menu shows the board with no ID sent (browser test).

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] The board calls are added to the API contract in `docs/current/`
- [x] `make check` passes
