---
type: spec
status: Specified
epic: "09"
updated: 2026-12-17
---
# Spec 09-06: publish a track, and its board

**Status:** Specified — 2026-12-17
**Epic:** [[epic-09]]
**Pass:** later. It changes the shipped leaderboard, which shows only the built-in tracks ([[spec-09-02-leaderboard]]), and how the server stores runs. It builds on [[spec-09-05-share-link]].

## Outcome
A player who built a track and set a time on it can publish it. From then on everyone who races that track with Sync on meets on one board, which names the track's author: a friend who got the link can see whether they beat the author, and race their ghost. This is the challenge. The server now stores tracks as tracks, ready for the layers to come.

## Out of scope
Track names; contributors (players who built the same layout after it was published: spec 10-03, owner answer #7; an idea); unpublishing or deleting a published track by its author (a later pass); friends, rivals, invitations or messages; weekly boards; blocking or warning cheaters (still log only); A to B tracks; the layers themselves (the schema leaves room only).

## Answered by the owner (2026-12-17)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic? | Epic 09 |
| 2 | One spec or two? | Two: [[spec-09-05-share-link]], then this |
| 3 | When does a shared track get a board? | Replaced by #5 |
| 4 | The database | A table for the tracks (with the layers coming), a table for the players (name, last activity, PIN hash), and a player × track table with the laps, best time, tries and so on |
| 5 | Publishing | Its own Publish button. A player makes a track, saves it, tries it, and once they have a best time they are asked whether to publish it |
| 6 | Author | A track keeps its original author |

## Business rules

### (a) The database
- **Format 6** replaces the runs and tries tables. The move runs at start in one transaction, as the earlier ones; no run, try, ghost or flag is lost.
- **`players`** stays as it is: ID, racer name, PIN hash, created, last activity. **`tokens`** stays a table of its own, one row per logged-in device (up to 10).
- **`tracks`**: one row per track the server has seen: an ID, the code, its fingerprint, `published` (when, or empty), `author` (the player, or empty) and when it was first seen. The built-in tracks are rows too, published, with no author. Code and fingerprint are each unique.
- **`results`** (player × track): player, track, layer, laps, best time (empty while the player has only tries), when it was set, tries, the random entry ID, where the layout sat, and the check version it passed. One row per player, track, layer and laps. `layer` is 0 (no layer) for now; when layers come, a race on a track with a layer is its own row and its own board, and the track's row does not change (spec 10-03, layers).
- **`ghosts`**: one row per result with a time, holding the ghost, so boards read times without reading ghosts.
- **`flags`, `sends`, `locks`** stay, `flags` pointing at the track's ID.
- **The server learns a track from its code.** Every run now carries the track's code. The server reads it with the pure reader of `src/game/` ([[spec-10-03-track-code]]), never trusting the phone; a code that does not read gets 400. The track's row is made on the first run, unpublished. So with Sync on, every track the player has finished a race on is on the server, private: no board, no author, readable by no one.
- **Runs are checked when they arrive** for every track, since the server now has its code (built-in tracks as today). Runs stored before, on tracks with no code, wait: their track's row is made when a run with its code first comes, and they are checked then.

### (b) Publish
- **Who can publish:** a player with Sync on, on a valid track they saved themselves (not one opened from a link, [[spec-09-05-share-link]]), with a best time on it. A built-in track is already published.
- **Asked once:** after a race on such a track sets its first best time, the finish panel asks "Publish this track? Anyone can then race it on its leaderboard", with Publish and Not now. Not now does not ask again for that track; the Publish button stays.
- **The Publish button** is on the menu beside Share, for a track that can be published and is not yet. With Sync off it reads "Publish" and opens the Account screen with "Turn Sync on to publish".
- **Publishing** sends the code (`PUT /api/v1/tracks/<fingerprint>` with the token): the server marks the track published and, if it has no author, makes this player its author. The board appears already filled with every stored result on that track.
- **Already published:** a player who built the same layout after it was published gets "Already published by <author>", and their result is on its board.
- **Share and publish:** Share stays a link ([[spec-09-05-share-link]]). Sharing a track that can be published and is not yet asks first "Publish it so your friend can race you on its board?", with Publish and Just the link.
- **Not available:** a publish the server did not take keeps the track unpublished and says "Not published: try again later". The game plays on.

### (c) The board
- **A board per published track and laps**, as for the built-in ones: the top 10, racer names, times and tries, the player's own row, "Race its ghost". Its title adds "by <author>". An unpublished track says "Not published yet", with Publish when this player can publish it.
- **Public:** a published track's code, author and board are readable by anyone. An unpublished track, and the results on it, are never shown. The privacy page and the Account screen say that publishing makes the track and its author's racer name public.
- **Opt out** deletes the player's results as today; a track they authored stays published, shown "by a former racer". **Delete my times** keeps authorship.
- **Limits:** 10 publishes an hour per player (429); the existing per-player and 500 MB caps apply to tracks and results.
- **Cleanups:** an unpublished track with no result left is deleted; a published track with no result for 12 months is deleted.
- **The game plays fully without the server.**

## Decided by the agent
- The fingerprint stays the board's address, so `GET /api/v1/boards/<fingerprint>/<laps>` is unchanged for the built-in tracks.
- The author is the first player to publish, not the first to send a run: a friend who imported the link could race it before the author syncs, and only a builder can publish.
- A track opened from a link is marked so on the phone (`from: "link"` in its saved entry) and never shows Publish; built from scratch or edited, it is the player's own (a new code).
- Built-in tracks have no author; their boards show no "by".
- Results keep the `mode` out: the code holds it.
- A result with tries and no time is not listed on a board, as today.
- Publish is idempotent: publishing again changes nothing and answers the author.
- "by a former racer" is set by the game for an empty author on a track that is not built-in.
- The finish panel's top 3 shows for a published track with Sync on.
- The publish question shows once per track, kept on the phone (`asked` in the saved track's entry).
- `api/openapi.json` changes (a run's `code`, the new call, the board's `author`): the pull request is `guarded`, as the move of the database is.
- Built in three parts, each its own pull request: (a) the database and runs with codes, (b) publish, (c) the board.

## Acceptance scenarios
- **Move.** Given a format 5 database with runs, tries, ghosts and flags, when the server starts, then it is format 6, every best time, try, ghost and flag is there, and the boards answer the same.
- **Track seen.** Given Sync on, when a player finishes a race on their own track, then the server has the track, unpublished, with their result, and no board shows it.
- **Bad code.** Given a run whose code does not read, then the server answers 400 and stores nothing.
- **Asked once.** Given Sync on and a first best time on an own track, then the finish panel asks to publish; Not now, and the next best does not ask again.
- **Publish.** Given that track, when the player taps Publish, then the server marks it published with them as author, and its board lists their time "by <name>".
- **Challenge.** Given a published track shared by link, when the friend races it with Sync on and opens the board, then the author's row is there and "Race its ghost" races it.
- **Imported.** Given a track opened from a link, then there is no Publish button.
- **Same layout.** Given a published track, when another player who built the same layout taps Publish, then "Already published by <author>" shows and their time is on the board.
- **Share asks.** Given an unpublished own track with a best, when Share is tapped, then the publish question shows before the link.
- **Sync off.** Given Sync off, when Publish is tapped, then the Account screen opens with "Turn Sync on to publish".
- **Cheated run.** Given a published track and a run that breaks the rules, then it is flagged and not on the board.
- **Opt out.** Given an author who opts out, then the track stays published, shown "by a former racer".
- **Limits and cleanups.** An 11th publish in an hour gets 429; an unpublished track with no results, and a published one with no result for 12 months, are deleted.

## Definition of done
- [ ] each scenario passes as a test, written first (server tests over a real HTTP server, the move from a format 5 database; Playwright through publish, share and board on Android and iPhone)
- [ ] `api/openapi.json`, `docs/current/server.md`, the privacy page and `docs/current/tracks.md` are updated
- [ ] each pull request is labelled `guarded`
- [ ] `make check` passes
