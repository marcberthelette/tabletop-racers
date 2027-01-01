---
type: spec
status: Complete
epic: "40"
updated: 2027-01-01
---
# Spec 40-03: reset the leaderboard

**Status:** Complete — 2026-12-31
**Reviewed:** 2026-12-31 · Model: Sonnet · Effort: medium · Size: small
**Epic:** [[epic-40]]
**Pass:** first: builds something not shipped yet
**Deliverable:** backend: the owner's command
**Guarded:** yes: security (deletes players' data)

## Outcome
The owner empties every leaderboard with one command, and the old built-in tracks are gone from the server.

## Out of scope
Anything on phones, a way back (copy the database first), resetting one track.

## Contract
Needs: [[spec-40-02-new-tracks]] gives `RETIRED_CODES` in `src/game/tracks.js`, the eight old built-in codes (strings). `make reset-boards CONFIRM=yes`, run on the server's machine like `make reset-player`. It prints how many times and old tracks it deleted. Without `CONFIRM=yes` it changes nothing and exits with an error saying what it would delete.
- Database: `players` gains a nullable `kept` column (additive).

## Business rules
- Deleted, in one transaction: every result, ghost and try, and the rows and names of the old built-in tracks: a `RETIRED_CODES` code with no name, so a track a player published on that road stays.
- Kept: players, names, PINs, tokens, players' published tracks with their names and authors.
- A player who had a time or tries is marked `kept`, and the 7-day cleanup of names with no run leaves them; the 12-month one is as before.
- A server start never gives a name to an old built-in row (one of those codes with no name).
- The owner runs it whenever they want to empty the leaderboard. Each run deletes whatever is there then; run twice with no race between, the second deletes nothing.
- Never run by CI or an agent; a test holds that no workflow names it.

## Decided by the agent
- `CONFIRM=yes` is asked for.
- `flags.log` is left to expire in its 30 days.
- A to B's times are deleted too; its track stays.
- The order at release, written in `docs/current/server.md`: `make server` by hand, the reset, then the release.
- `kept` is an integer, 1 or empty, added by database format 12; going back to an older server needs the backup.
- The reset is one `BEGIN IMMEDIATE` transaction, safe with the server running.
- Without `CONFIRM=yes` it reports the counts the real run would.
- On a later reset, phones' unsent old times may come back on any track; a player returns to a board only by beating the best their phone holds. `docs/current/server.md` says both.
- `sends` is kept, so a batch sent again is not counted twice.
- A phone's unsent old times may come back on players' tracks and A to B; a time already sent is not sent again. `docs/current/server.md` says both.
- `public/privacy.html` says which names the 7-day cleanup now leaves.
- `docs/current/server.md` gives the command that safely copies the database, beside the reset.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Should the reset work only once? | No: the owner runs it themselves, any time they want to reset the whole leaderboard |

## Acceptance scenarios
- **Reset.** Given times, tries, a published player track and the old built-ins, when run, then boards are empty, the player's track is listed and the old tracks are gone.
- **Accounts.** Given a player whose only times were deleted, when the cleanup runs 8 days later, then the name and PIN still work.
- **Unconfirmed.** Given no `CONFIRM=yes`, when run, then nothing changes.
- **Twice.** Given it has run, when run again, then it reports nothing deleted.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `docs/current/` says what changed
- [x] `make check` passes

## Status notes
Checked live on 2027-01-01, build 504ddf1:
- After the reset, name and PIN still work: confirmed by the owner.
