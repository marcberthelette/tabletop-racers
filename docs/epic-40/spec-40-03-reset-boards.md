---
type: spec
status: Specified
epic: "40"
updated: 2026-12-31
---
# Spec 40-03: reset the leaderboard

**Status:** Specified — 2026-12-31
**Epic:** [[epic-40]]
**Pass:** first: builds something not shipped yet
**Deliverable:** backend: the owner's command
**Guarded:** yes: security (deletes players' data)

## Outcome
The owner empties every leaderboard with one command, and the old built-in tracks are gone from the server.

## Out of scope
Anything on phones, a way back (copy the database first), resetting one track.

## Contract
Stands alone. `make reset-boards CONFIRM=yes`, run on the server's machine like `make reset-player`. It prints how many times and old tracks it deleted. Without `CONFIRM=yes` it changes nothing and exits with an error saying what it would delete.
- Database: `players` gains a nullable `kept` column (additive).

## Business rules
- Deleted, in one transaction: every result, ghost and try, the flags held for runs, and the rows and names of the eight old built-in lap tracks, matched by their codes as they are before this epic.
- Kept: players, names, PINs, tokens, players' published tracks with their names and authors.
- A player who had a time or tries is marked `kept`, and the 7-day cleanup of names with no run leaves them; the 12-month one is as before.
- A server start never gives a name to an old built-in row (one of those codes with no author).
- Run twice, the second deletes nothing new.
- Never run by CI or an agent.

## Decided by the agent
- `CONFIRM=yes` is asked for.
- `flags.log` is left to expire in its 30 days.
- A to B's times are deleted too; its track stays.
- The order at release: update the server, run the reset, publish the game.

## Acceptance scenarios
- **Reset.** Given times, tries, a published player track and the old built-ins, when run, then boards are empty, the player's track is listed and the old tracks are gone.
- **Accounts.** Given a player whose only times were deleted, when the cleanup runs 8 days later, then the name and PIN still work.
- **Unconfirmed.** Given no `CONFIRM=yes`, when run, then nothing changes.
- **Twice.** Given it has run, when run again, then it reports nothing deleted.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `docs/current/` says what changed
- [ ] `make check` passes
