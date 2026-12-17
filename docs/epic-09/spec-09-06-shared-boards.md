---
type: spec
status: Specified
epic: "09"
updated: 2026-12-17
---
# Spec 09-06: a board for a shared track

**Status:** Specified — 2026-12-17
**Epic:** [[epic-09]]
**Pass:** later. It changes the shipped leaderboard, which shows only the built-in tracks ([[spec-09-02-leaderboard]]), and builds on [[spec-09-05-share-link]].

## Outcome
A player who shares a track with Sync on publishes it, and from then on everyone who races that track with Sync on meets on one board: the friend can see whether they beat the sender, and race their ghost. This is the challenge.

## Out of scope
Boards for tracks nobody published; names for tracks; friends, rivals, invitations or messages; removing a published track by its maker (a later pass if wanted); weekly boards; blocking or warning cheaters (still log only, [[spec-09-02-leaderboard]]); A to B tracks.

## Answered by the owner (2026-12-17)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic? | Epic 09 |
| 2 | One spec or two? | Two: [[spec-09-05-share-link]], then this |
| 3 | When does a shared track get a board? | When the player taps Share with Sync on: that publishes the track's code. Sync off: a link only, no board |

## Business rules
- **Publishing is Share with Sync on.** The Share button of [[spec-09-05-share-link]] with Sync on first sends the track's code to the server (`PUT /api/v1/tracks/<fingerprint>` with the code), then shares the link. If the server does not answer, the link is still shared and the game says "No board yet: it will be made when the server answers"; the code is sent again at the next Share or when Settings opens. With Sync off the link is shared and nothing is sent.
- **The server checks the code** with the pure reader of `src/game/` ([[spec-10-03-track-code]]), never trusting the phone; a string that does not read, or whose fingerprint does not match, gets 400. A built-in track's code is accepted and changes nothing.
- **A board per published track and laps**, as for the built-in ones: the top 10, racer names, times and tries, the player's own row; the same call and screen. Players who built the same layout meet on one board (spec 10-03).
- **Stored runs count.** Runs of the track already on the server from Sync (owner answer #41 of epic 09) are checked now by the same check of a run, and the board appears filled.
- **Anyone who opens the link races it as a saved track, and with Sync on their runs go to the board** like any run. Boards of a track nobody published answer 404 and show "Only published tracks have a board", as a saved track does today.
- **Boards are public:** a published track's code and its board are readable by anyone. The track carries no name and no player: the board shows racer names as today. The privacy page, the Share button's first use and the Settings note say that sharing with Sync on makes the track public.
- **Limits:** a player publishes at most 50 tracks (the existing 50 saved-track limit); the server keeps at most 5,000 published tracks and answers 507 past that; 10 publishes an hour per player; the existing call and size limits apply. A published track is kept while it has a run or a day-old publish; with no run for 12 months it is deleted by the cleanups.
- **Deleting:** Opt out and Delete my times remove the player's runs as today; a published track stays while someone else has a run on it, and goes with the cleanup otherwise.
- **The game plays fully without the server** and a failed publish never stops sharing the link.

## Decided by the agent
- The fingerprint is the one the server already uses for runs (spec 09-02), made from the code.
- The new call is `PUT /api/v1/tracks/<fingerprint>` with `{ code }`, answering 201 (new) or 200 (already there), and the boards call `GET /api/v1/boards/<fingerprint>/<laps>` answers for a published track as it does for a built-in one; the contract in `api/openapi.json` is changed in the build, and the contract diff is breaking only if a response closes: the pull request is `guarded`.
- The database moves to the next format with a `tracks` table (fingerprint, code, first time published).
- "Race its ghost" works on a published track's board as on a built-in one.
- The finish panel's top 3 shows for a published track with Sync on.
- Sharing with Sync on twice sends once more: the call is idempotent.
- 5,000 tracks and 10 publishes an hour are set by the agent; the server's 500 MB cap still applies and costs nothing.
- The first Share with Sync on asks once "Sharing makes this track public on the leaderboard", with Share and Cancel.

## Acceptance scenarios
- **Publish.** Given Sync on and a saved valid track, when the player taps Share and confirms, then the server holds the code and the link is shared.
- **Sync off.** Given Sync off, when the player taps Share, then only the link is shared and nothing is sent.
- **Board appears.** Given a published track and a synced run of 0:40.00 on it, when a board is requested, then it lists that run; a friend who races 0:39.00 is first.
- **Challenge.** Given the friend opens the link, races with Sync on and opens the board, then the sender's row is there and "Race its ghost" starts a race against it.
- **Bad code.** Given a publish with a string that does not read, then the server answers 400 and stores nothing.
- **Not published.** Given a saved track nobody published, then its board says "Only published tracks have a board".
- **Server down.** Given the server does not answer, when Share is tapped, then the link is shared, the note shows, and the publish is retried later.
- **Cheated run.** Given a published track and a run whose ghost breaks the rules, then it is flagged and not on the board, as for the built-in tracks.
- **Limits.** Given the 5,001st track or an 11th publish in an hour, then the server answers 507 or 429 and the game plays on.
- **Cleanup.** Given a published track with no run for 12 months, then the cleanup deletes it.

## Definition of done
- [ ] each scenario passes as a test, written first (server tests over a real HTTP server; a Playwright run through Share, open and board on Android and iPhone)
- [ ] `api/openapi.json`, `docs/current/server.md`, the privacy page and `docs/current/tracks.md` are updated
- [ ] the pull request is labelled `guarded`
- [ ] `make check` passes
