---
type: spec
status: Built
epic: "20"
updated: 2026-12-23
---
# Spec 20-01: the database holds names and versions

**Status:** Built — iPhone tests still to pass in CI — 2026-12-23
**Epic:** [[epic-20]]
**Pass:** later: changes something shipped (publishing, [[spec-09-06-shared-boards]])
**Deliverable:** database schema: format 9 and its move, with the cleanup rule and the privacy page's sentence about it

## Outcome
The server's database can hold a published track's unique name, its author and its versions. Every track already published has a name.

## Out of scope
New calls and new answers ([[spec-20-02-names-server]]). Any history of names.

## Contract
Provides to [[spec-20-02-names-server]], in `server/db.js` (`DB_VERSION` 9):
- Table `names`, one row per named published track: `id INTEGER PRIMARY KEY`, `name TEXT NOT NULL`, `name_key TEXT NOT NULL UNIQUE` (the name in lower case), `author TEXT REFERENCES players(id) ON DELETE SET NULL`, `current INTEGER NOT NULL UNIQUE REFERENCES tracks(id)` (the newest version).
- Column `tracks.named INTEGER REFERENCES names(id)`: the named track this layout is a version of, or null. An index on it.
- `nameUnnamed(db, random)`: gives every published track that is not built in and has `named` null its own `names` row, with a free name drawn by `freeName` of `src/game/track-names.js`, the track's author and `current` the track. Answers how many it named.

- `cleanup` in `server/cleanup.js` keeps a player who is the `author` of a `names` row or of a published track (`tracks.author`), though they have no timed result.

Needs: `freeName` and `BREAKFAST_NAMES`, already in the server's image (`src/game/`).

## Business rules
- A built-in track never has a `names` row. An unpublished track never has one.
- A layout belongs to at most one named track; a named track's `current` is one of its own versions.
- Two names never differ only in case.
- `nameUnnamed` runs at every server start, so a track published by the server of format 9 before [[spec-20-02-names-server]] also gets a name. Run twice, it changes nothing.
- The move adds the column only if it is not there, in one transaction, and loses no player, track, result or ghost.
- The 7-day removal of a claimed name with no run never removes the author of a named or published track, so **Delete my times** costs no one their tracks. The 12-month inactivity removal is unchanged.
- `public/privacy.html` says a name claimed with no time sent within 7 days is deleted "unless you have published a track". That page goes live first: the owner runs `make publish` from this spec's merge, before [[spec-20-03-show-names]] or [[spec-20-04-author-actions]] merge, then `make server`.
- A deleted player (Opt out, cleanup) leaves the row, its name and its versions, with `author` empty.

## Decided by the agent
- A separate `names` table rather than a name on each version: a rename is one row.
- The newest version is a column, not the latest publish time, so going back to an earlier layout is possible.
- `nameUnnamed` is called from `createApp` with its `random`, so `reset-player` never runs it.
- It runs in one `BEGIN IMMEDIATE` transaction, reading the taken names once and adding each new one.
- Built-ins are told apart by the `BUILT_IN` fingerprints, not by an empty author.
- `tracks.named` is in the schema for new databases and added by the move only if missing; its index is made after the moves.
- No handling for the name lists running out.
- `nameUnnamed` lives in `server/db.js` and takes the built-in fingerprints from `server/boards.js`.
- `createApp` calls it after the built-in rows exist, which is also before the first cleanup, so existing authors are kept.
- A published row left over from an older built-in layout gets a name like any other track.
- If a later built-in matches a named layout, the row stays and the track is treated as built-in.
- `docs/current/server.md` says to back up before updating, since an older server refuses format 9.
- A published track whose author already left gets a name with no author.
- An account that publishes one track and never races keeps its racer name until the 12-month removal.
- The move adds `tracks.named` only if missing and makes the index afterwards.
- The `names` row is inserted first, then `tracks.named` is set.
- The list of taken names is built once and each new name added to it.
- A test that assumes format 8 is the newest is updated, not weakened.
- Only the 7-day sentence of the privacy page changes; the wording about names is [[spec-20-04-author-actions]]'s.
- No index on `names.author` here; [[spec-20-05-my-tracks-server]] may add one.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Tracks already published? | A random free name each; the author can rename |
| 8 | The author opts out or is cleaned up? | The name stays on the track, shown as a former racer; nobody can reuse it or add versions |
| 14 | Keep the account of an author with no times left? | Yes |
| 17 | Which spec corrects the privacy page about that? | This one, live before the server update |
| 19 | A published track not yet named: is its author kept? | Yes |
| 20 | How does the page go live first? | `make publish` from this merge, before 20-03 or 20-04 merge, then `make server` |

## Acceptance scenarios
- **Move.** Given a format 8 database with two published tracks and one built-in, when the server starts, then both published tracks have different names, the built-in has none and every result and ghost is there.
- **Twice.** Given that database, when the server starts again, then no name changes.
- **Opt out.** Given a named track, when its author opts out, then the row and its name stay with no author.
- **Delete my times.** Given an author more than 7 days old who deleted their times, when the cleanup runs, then the account and its authorship stay.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `public/privacy.html` says who is kept after 7 days
- [x] `docs/current/server.md` describes format 9
- [ ] `make check` passes
