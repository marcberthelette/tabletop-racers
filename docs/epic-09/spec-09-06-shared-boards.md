---
type: spec
status: Complete
epic: "09"
updated: 2026-12-18
---
# Spec 09-06: publish a track, and its board

**Status:** Complete — 2026-12-18
**Epic:** [[epic-09]]
**Deliverable:** published tracks and their shared boards: `PUT /tracks/{track}` and the board per track in `server/`, a Publish button in the game, and the author's name on the board.
**Pass:** later. It changes the shipped leaderboard, which shows only the built-in tracks ([[spec-09-02-leaderboard]]), and how the server stores runs. It builds on [[spec-09-05-share-link]].

## Outcome
A player who built a track and set a time on it can publish it. From then on everyone who races that track with Sync on meets on one board, which names the track's author: a friend who got the link can see whether they beat the author, and race their ghost. This is the challenge. The server now stores tracks as tracks, ready for the layers to come.

## Out of scope
Track names (owner answer #10; with the name lists of `docs/ideas.md`); contributors (players who built the same layout after it was published: spec 10-03, owner answer #7; an idea); unpublishing or deleting a published track by its author (a later pass); friends, rivals, invitations or messages; weekly boards; blocking or warning cheaters (still log only); A to B tracks; the layers themselves (the schema leaves room only).

## Answered by the owner (2026-12-17)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic? | Epic 09 |
| 2 | One spec or two? | Two: [[spec-09-05-share-link]], then this |
| 3 | When does a shared track get a board? | Replaced by #5 |
| 4 | The database | A table for the tracks (with the layers coming), a table for the players (name, last activity, PIN hash), and a player × track table with the laps, best time, tries and so on |
| 5 | Publishing | Its own Publish button. A player makes a track, saves it, tries it, and once they have a best time they are asked whether to publish it |
| 6 | Author | A track keeps its original author |
| 7 | Review round 1: runs would send the track's code, against spec 09-01 answer #4 and the privacy page | Keep the rule: runs send the fingerprint only; the code goes up only on Publish, and the stored runs are checked then |
| 8 | Review round 1: anyone could publish first and become the author | The author is the player's inner ID, so it survives a rename (a later feature) |
| 10 | Does publishing send the track's name? | No: no track name is sent; names come once they are picked from lists (`docs/ideas.md`) |
| 12 | Review round 2: does Delete my times remove the author's name? | No: it removes times only; Opt out is the full erase |
| 13 | Review round 2: delete a published track after 12 months with no race? | Not in this spec: a maintenance script the owner runs by hand, with a window to set (`docs/ideas.md`) |
| 14 | Review round 2: ask to publish before Share? | Yes, with "Just the link". A guest (Sync off) shares the link only: the friend can race the track, but no time goes to the server |
| 15 | Review round 3: do other players' stored times go public when anyone publishes the layout? | Yes; the privacy page and the Sync note say so |
| 16 | Review round 3: can times sent before this update show on a newly published board? | Yes, as recommended: only testers have synced so far (if real players had, they would be kept off) |
| 17 | Review round 4: count tries on players' own tracks? | Yes. After this update there is no difference between a built-in track and a player's track, besides the author (a player or the app itself) |
| 11 | Who is the author? | Keep it simple: the first player to publish the track, whoever raced it first or fastest; no check that they built it. If that player opts out, the author becomes "former racer" |
| 9 | Review round 1: Opt out and an authored track | The track stays public with no link to the player, and the privacy page and the Opt out question say so |

## Contract
**Provides:** `PUT /tracks/{track}` (publish), boards addressed by the track's fingerprint (`GET /boards/{track}/{laps}` unchanged for built-in tracks), and the author named on the board; built-in tracks read "by Tabletop Racers".

**Needs:** [[spec-09-02-leaderboard]] for the boards, [[spec-09-05-share-link]] for the link and [[spec-10-03-track-code]] for the track code. Written after the build, from the code as shipped; the exact calls are in `api/openapi.json`.

## Business rules

### (a) The database
- **Format 6** replaces the runs and tries tables. The move runs at start in one transaction, as the earlier ones; no run, try, ghost or flag is lost.
- **`players`** stays as it is: ID, racer name, PIN hash, created, last activity. **`tokens`** stays a table of its own, one row per logged-in device (up to 10).
- **`tracks`**: one row per track the server has seen: an ID, its fingerprint, the code (empty until published), `published` (when, or empty), `author` (the player's inner ID, or empty) and when it was first seen. The author is linked by the player's ID, never by name, so a later rename keeps the authorship; the board shows the author's current racer name (owner answer #8). The built-in tracks are rows too, published, with no author. Code and fingerprint are each unique.
- **`results`** (player × track): player, track, layer, laps, best time (empty while the player has only tries), when it was set, tries, the random entry ID, where the layout sat, and the check version it passed. One row per player, track, layer and laps. `layer` is 0 (no layer) for now; when layers come, a race on a track with a layer is its own row and its own board, and the track's row does not change (spec 10-03, layers).
- **`ghosts`**: one row per result with a time, holding the ghost, so boards read times without reading ghosts.
- **`flags`, `sends`, `locks`** stay, `flags` pointing at the track's ID.
- **Runs send the fingerprint only, never the code** (owner answer #7; spec 09-01 answer #4; the privacy page's "Never your saved tracks"). A run on a track the server has not seen makes its row with the fingerprint alone, unpublished: no code, no board, no author, readable by no one. The code goes up only when the player publishes.
- **Runs are checked when the server has the code:** at once for built-in and published tracks; for an unpublished track they wait, and are all checked when it is published (spec 09-02, owner answer #41). Flagged ones never reach its board.

### (b) Publish
- **Who can publish:** a player with Sync on, on a valid track they saved themselves (not one opened from a link, [[spec-09-05-share-link]]), with a best time on it. A built-in track is already published.
- **Asked once:** after a race on such a track sets its first best time, the finish panel asks "Publish this track? Anyone can then race it on its leaderboard", with Publish and Not now. Not now does not ask again for that track; the Publish button stays.
- **The Publish button** is on the menu beside Share, for a track that can be published and is not yet. With Sync off it reads "Publish" and opens the Account screen with "Turn Sync on to publish".
- **Publishing** sends the code and no track name (owner answer #10) (`PUT /api/v1/tracks/<fingerprint>` with the token). The server reads it with the pure reader of `src/game/` ([[spec-10-03-track-code]]), never trusting the phone; a code that does not read, or whose fingerprint is not the address's, gets 400. It stores the code, checks the stored runs, marks the track published and, on its first publish only, makes this player its author. An author emptied later (Opt out, cleanups) stays "former racer": publishing again never sets a new one (owner answer #11). **The author is the first player to publish** (owner answer #11), whoever raced it first or fastest; the server does not check who built it or ask for a time on the server. The phone's Publish rules above are the only guard. The board appears already filled with every stored result on that track.
- **Already published:** a player who built the same layout after it was published gets "Already published by <author>", and their result is on its board.
- **Share and publish:** Share stays a link ([[spec-09-05-share-link]]). Sharing a track that can be published and is not yet, with Sync on, asks first (owner answer #14) "Publish it so your friend can race you on its board?", with Publish and Just the link.
- **Not available:** a publish the server did not take keeps the track unpublished and says "Not published: try again later". The game plays on.

### (c) The board
- **A board per published track and laps**, as for the built-in ones: the top 10, racer names, times and tries, the player's own row, "Race its ghost". Its title adds "by <author>". An unpublished track says "Not published yet", with Publish when this player can publish it.
- **Public:** a published track's code, author and board are readable by anyone. An unpublished track, and the results on it, are never shown. The privacy page and the Account screen say that publishing makes the track and its author's racer name public.
- **Times on a published track are public** (owner answer #15): when anyone publishes a track, the stored times of every synced player on that layout show on its board, whoever built it. The privacy page and the Sync note say that Sync makes your times public on any track anyone publishes, not only the built-in ones.
- **Times sent before this update** show on a board like any other once the track is published (owner answer #16): the server has not been opened to players yet, so only testers have synced.
- **Opt out** (owner answer #9) deletes the player's results as today; a track they authored stays published with no link to them (the author is emptied), shown "by a former racer". **Delete my times** removes times only and keeps the player as author (owner answer #12). The privacy page and the Opt out question say so.
- **Limits:** 10 publishes an hour per player (429); the existing per-player and 500 MB caps apply to tracks and results.
- **Cleanups:** an unpublished track with no result left is deleted. A published track is never deleted by the hourly cleanups (owner answer #13): removing old ones is a maintenance script the owner runs by hand, not in this spec (`docs/ideas.md`).
- **One kind of track** (owner answer #17): after this update a built-in track and a published player's track behave the same everywhere (boards, ghosts, checks, tries, the finish panel's top 3); the only difference is the author, a player or the app itself.
- **Tries on every track** (owner answer #17): with Sync on, tries are counted on every saved track as on the built-in ones (not on the builder's test drive), sent with the fingerprint only and kept per player, track and laps; the privacy page's "Tries" line says so.
- **The game plays fully without the server.**

## Decided by the agent
- The fingerprint stays the board's address, so `GET /api/v1/boards/<fingerprint>/<laps>` is unchanged for the built-in tracks.
- A track opened from a link is marked so on the phone (`from: "link"` in its saved entry) and never shows Publish; built from scratch or edited, it is the player's own (a new code).
- Built-in tracks have no author row; their boards read "by Tabletop Racers" (owner answer #17: the app is their author).
- Results keep the `mode` out: the code holds it.
- A result with tries and no time is not listed on a board, as today.
- Publish is idempotent: publishing again changes nothing and answers the author.
- "by a former racer" is set by the game for an empty author on a track that is not built-in.
- The finish panel's top 3 shows for a published track with Sync on.
- The publish question shows once per track, kept on the phone by the track's code (`tabletop-racers:asked:<code>`, and `published:<code>` for a published one), not in the saved entry: the entry is written by the builder, and a second writer would race it.
- A run on a published track carries `table: [cols, rows]`, the size of the table it was raced on (owner's choice at part (b)): a fall is judged against the table's edge, which a code alone puts on the full 12 by 8 table. The server stores it in `results.place`.
- A track whose grid is resized without a change of its code could be judged on the table the run was sent with, not the table now: the run's own table is always used, so an honest run is never flagged by it.
- The Publish button counts a best time on any laps of that track.
- `api/openapi.json` changes (the publish call and the board's `author`; runs keep sending the fingerprint only): the pull request is `guarded`, as the move of the database is.
- Publishing twice, or retrying after a lost reply, changes nothing and answers the author; the hourly limit is not counted again.
- Two players publishing the same layout at once: one transaction, the first wins, the second gets "Already published by <author>".
- Unpublished and unknown tracks answer the same 404, so no one can probe for a private track.
- The phone sends the times it still owes before it publishes, so the author's own time is on the new board.
- `docs/current/server.md` gets the by-hand command to clear a track's author or delete a track (server stopped), and a line to back up before the format 6 move.
- A guest (Sync off, Pause or logged out) gets no publish question on Share: the link is shared at once; the Publish button behaves as with Sync off.
- A track opened from a link keeps its link mark even if edited back to the same code, so the game never offers Publish for it; a direct call to the server can still publish it (owner answer #11 accepts this).
- The 7-day and 12-month player cleanups empty the author like Opt out, shown "by a former racer".
- Fingerprints sent in runs are held by the existing per-player caps; no new limit.
- A published track is reached only by its fingerprint: there is no list of published tracks.
- An offensive published track is removed by hand (the command in `docs/current/server.md`); no report button.
- A result keeps the rules version it was sent under; at publish, results from older rules cannot be checked, so they stay off the board, unflagged.
- `GET /api/v1/ghosts/<entry>` answers 404 for a result on an unpublished track.
- The check of stored runs at publish runs outside the write transaction, then one short transaction stores the outcome: under 2 s for 1,000 stored results, held by a test.
- Publish, its check, Opt out and the cleanups each take one transaction, so a publish racing an Opt out leaves no author who no longer exists.
- The format 6 move runs only from format 5, in one transaction.
- A code longer than the longest valid code is refused with 400 before the reader runs.
- Fake fingerprints in runs and players made only to publish are held by the per-player caps, the 10 publishes an hour and the per-address new-player limits; taking authorship by a direct call is logged only (owner answer #11).
- The server sends the author's racer name only, never their player ID (boards, publish replies, "Already published").
- After a publish or "Already published", the phone marks the track published in its saved entry and hides Publish.
- A failed publish is not retried on its own; the button stays and the question does not come back.
- A publish with a missing or bad token gets 401, handled like the existing logged-out flow.
- A refused publish (400) counts toward the 10 an hour, so codes cannot be tried for free.
- The server works out the fingerprint from the code it read, never from the request body.
- A publish clears that board's 10-second cache.
- A publish counts as player activity for the 12-month cleanup.
- At the format 6 move, a format 5 run keyed by fingerprint, mode and laps becomes one result keyed by fingerprint and laps (the mode is in the code), and its tries join it; nothing merges.
- Editing a published track makes a new code: the player's own new track.
- A run that arrives between the publish's check and its write is checked in that write, so none is left unchecked.
- The pause menu's Leaderboard button shows for any published track, as for a built-in one (owner answer #17).
- A published code counts toward its publisher's per-player cap, in bytes, as ghosts do.
- Tries on players' own tracks use the existing limits (50 a send, one per 3 seconds); no new limit.
- Publishing a layout that is a built-in track answers "Already published by Tabletop Racers".
- [[spec-09-05-share-link]] says a track saved from a link "has no owner mark"; it gets the `from: "link"` mark of this spec, and 09-05's line is brought in line at its own review.
- Part (a), as built: `flags` stays keyed by the track's fingerprint (not its ID), so a flag outlives a track row the cleanup deleted; `tracks` also holds the mode (a fingerprint is made from the code, which holds it), and a run naming a known fingerprint with another mode gets 400; `results.tries` is empty, not 0, for a time with no count on record; a result with only tries is kept as its own row; the built-in tracks' rows are made or completed at each start; the format 6 move builds the new tables first, then copies from `runs` and `tries`, and `tries` is made for older databases by the format 4 move; `server/results.js` is the one writer of results.
- Part (c), as built: the board's "by <author>" is a line under its title; the pause menu's Leaderboard button shows for every track with a code (the phone cannot tell a track someone else published); the board's Publish button is offered with Sync on only, as the menu's is; a track with no code (unfinished) says "Finish the track to see its board".
- Built in three parts, each its own pull request: (a) the database and runs with codes, (b) publish, (c) the board.

## Acceptance scenarios
- **Move.** Given a format 5 database with runs, tries, ghosts and flags, when the server starts, then it is format 6, every best time, try, ghost and flag is there, and the boards answer the same.
- **Track seen.** Given Sync on, when a player finishes a race on their own track, then the server has its fingerprint, unpublished, with no code, and no board shows it.
- **Checked at publish.** Given stored runs on an unpublished track, one of them faked, when it is published, then the honest ones are on its board and the faked one is flagged.
- **Bad code.** Given a publish whose code does not read or does not match its fingerprint, then the server answers 400 and stores nothing.
- **Asked once.** Given Sync on and a first best time on an own track, then the finish panel asks to publish; Not now, and the next best does not ask again.
- **Publish.** Given that track, when the player taps Publish, then the server marks it published with them as author, and its board lists their time "by <name>".
- **Challenge.** Given a published track shared by link, when the friend races it with Sync on and opens the board, then the author's row is there and "Race its ghost" races it.
- **Imported.** Given a track opened from a link, then there is no Publish button.
- **Same layout.** Given a published track, when another player who built the same layout taps Publish, then "Already published by <author>" shows and their time is on the board.
- **Share asks.** Given an unpublished own track with a best, when Share is tapped, then the publish question shows before the link.
- **Sync off.** Given Sync off, when Publish is tapped, then the Account screen opens with "Turn Sync on to publish".
- **Cheated run.** Given a published track and a run that breaks the rules, then it is flagged and not on the board.
- **Guest shares.** Given Sync off and an own track with a best, when Share is tapped, then the link is shared at once, with no publish question, and nothing is sent.
- **Others' times public.** Given player B's stored times on a layout, when player A publishes it, then B's times show on its board.
- **Tries on own tracks.** Given Sync on, when a player restarts twice and finishes once on their own published track, then its board shows 3 tries for them.
- **Delete my times.** Given an author who taps Delete my times, then their times leave the board and the track still shows "by <name>".
- **Opt out.** Given an author who opts out, then the track stays published, shown "by a former racer".
- **Limits and cleanups.** An 11th publish in an hour gets 429; an unpublished track with no results is deleted; a published one with no result for 12 months stays.

## Definition of done
- [x] each scenario passes as a test, written first (server tests over a real HTTP server, the move from a format 5 database; Playwright through publish, share and board on Android and iPhone)
- [x] `api/openapi.json`, `docs/current/server.md`, the privacy page and `docs/current/tracks.md` are updated
- [x] each pull request is labelled `guarded`
- [x] `make check` passes
