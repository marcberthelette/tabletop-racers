---
type: spec
status: Specified
epic: "17"
updated: 2026-12-22
---
# Spec 17-01: find a track, server

**Status:** Specified — 2026-12-20
**Epic:** [[epic-17]]
**Pass:** first
**Deliverable:** backend

## Outcome
The server answers a list of published tracks: each with its code, laps, mode, author, total tries, and whether the asking player has a best time on it. The list is filtered by laps, mode and author, and shows the most tried first, 20 at a time.

## Out of scope
Search by track name (not sent to the server). Unpublished tracks. Best times or boards in the list. Ratings, favourites and friends. Sorting by anything but tries. Any change to publishing or runs.

## Contract
**Provides:** `GET /api/v1/tracks?laps=<1 to 5>&mode=<laps|aToB>&author=<text>&page=<n>`. The player's token is optional, as on the other calls. Answers 200 with `{ "tracks": [{ "code", "mode", "laps", "author", "builtIn", "tries", "mine" }], "page", "more" }`. `author` is a case-insensitive match on the start of the name, up to 20 characters. `more` is true when a next page exists. `mine` is false without a token. Answers 400 `{ "error": "bad_query" }` for a value outside these rules. Every field is optional; with none, the list is all published tracks.

**Needs:** the `tracks` and `results` tables of [[spec-09-06-shared-boards]] (a track's tries are the sum over its players' results for that laps value), and the track code of [[spec-10-03-track-code]]. Nothing from the phone beyond the call.

## Business rules
- **Published only.** A track appears when it has been published. Built-in tracks are published and appear, with the author "Tabletop Racers".
- **Most tried first.** Rows are ordered by total tries, most first. Ties go to the track published first, then to its fingerprint, so pages never repeat or skip a row.
- **One row per track and laps.** Tries are counted for that laps value. With no `laps` filter, each laps value a track has been published with is its own row.
- **Author.** The name the author has now, as the boards show it. A former racer shows "former racer" and a track with no author shows "Tabletop Racers".
- **Mine.** True when the token's player has a best time on that track, mode and laps. Without a token, false.
- **Paging.** 20 rows a page. `page` starts at 1.
- **Nothing private.** The list holds no player's time, name or id other than the author's name, which the boards already show.

## Decided by the agent
- **Built-in tracks are in the list**, so the nine tracks show with the others. If the owner wants only players' tracks, drop them with one filter.
- **Code in each row**, so a row can be raced without a second call. A code is already public through the Share link ([[spec-09-05-share-link]]).
- **Page size 20**, the most a phone list shows without scrolling far.
- **Author match** is on the start of the name only, to keep the query simple and fast.
- **Limit** uses the server's existing per-player rate limit; no new limit.
- Stored as a query on the existing tables, with one index on `(published, mode, laps)` if the test server shows it is needed; no new table.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | What can a player search by, and how is the list ordered? | The list is sorted by total tries; there is no search by track name (2026-12-22) |

## Acceptance scenarios
- **Only published.** Given a track never published and one published, when the list is asked for, then only the published one is there (server test).
- **Most tried first.** Given three published tracks with 5, 9 and 2 tries, when the list is asked for, then they come in the order 9, 5, 2 (server test).
- **Ties are stable.** Given 25 published tracks with equal tries, when pages 1 and 2 are read, then 20 and then 5 rows come, none repeated or missed (server test).
- **Laps and mode filters.** Given a track published with 1 and with 3 laps, when laps 3 is asked, then only the 3-lap row is there (server test).
- **Author filter.** Given tracks by "Crunchy Toaster" and "Toaster Crunchy", when author "crunchy" is asked, then only the first comes (server test).
- **Mine.** Given a player with a best time on one track, when the list is asked with their token, then that row has `mine` true and the others false; without a token, all false (server test).
- **Built-in.** Given the nine built-in tracks, when the list is asked, then they are there with the author "Tabletop Racers" (server test).
- **Former racer.** Given an author who has opted out, when the list is asked, then the track shows "former racer" (server test).
- **Bad query.** Given laps 9 or mode "sideways", when the list is asked, then the answer is 400 `bad_query` (server test).
- **Speed.** Given 10,000 published tracks, when the first page is asked, then it answers within 200 ms on the test machine (server test).

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `api/openapi.json` has the call and its answers
- [ ] [[server]] in `docs/current/` describes the list
- [ ] `make check` passes
