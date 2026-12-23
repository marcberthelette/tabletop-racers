---
type: spec
status: Complete
epic: "17"
updated: 2026-12-22
---
# Spec 17-01: find a track, server

**Status:** Complete — 2026-12-22
**Epic:** [[epic-17]]
**Pass:** first
**Deliverable:** backend

## Outcome
The server answers a list of published tracks: each with its code, laps, mode, author, total tries, and whether the asking player has a best time on it. The list is filtered by laps, mode and author, and shows the most tried first, 20 at a time. The server also answers the names of the authors in the list.

## Out of scope
Search by track name (not sent to the server). Unpublished tracks. Best times or boards in the list. Ratings, favourites and friends. Sorting by anything but tries. Any change to publishing or runs.

## Contract
**Provides:** two calls, both for a logged-in account only. Each sends `X-Player-ID: <player ID>` and `Authorization: Bearer <token>`. A missing or wrong token answers 401 `unauthorised`, and an unknown player 404 `no player`, as the other calls do. Both answer with `Cache-Control: private, no-store`.

`GET /api/v1/tracks?laps=<1 to 5>&mode=<laps|aToB>&author=<name>&page=<n>`. Every query field is optional; with none, the list is every row. Answers 200 with `{ "tracks": [{ "code", "mode", "laps", "author", "builtIn", "tries", "mine" }], "page", "more" }`. `code` and `mode` are strings, `laps`, `tries` and `page` are numbers, `builtIn`, `mine` and `more` are booleans, and `author` is a racer name or `null`. The `author` query is a whole racer name, case ignored, up to 22 characters. `more` is true when a next page exists. Answers 400 `{ "error": "bad_query" }` for a value outside these rules.

`GET /api/v1/tracks/authors`. Answers 200 with `{ "authors": ["<racer name>"] }`: each name that is the author of at least one row of the list, once, in alphabetical order.

**Needs:** the `tracks` and `results` tables of [[spec-09-06-shared-boards]] (a track's tries are the sum over its players' results for that laps value), and the track code of [[spec-10-03-track-code]]. Nothing from the phone beyond the calls.

## Business rules
- **Accounts only.** Both calls answer a logged-in account and nobody else.
- **Published only.** A track appears only when it has been published.
- **One row per track and laps.** A row exists for each laps value, 1 to 5, that the track has a result for (a time or tries). A published track with no result has no row. Tries are counted for that laps value.
- **Most tried first.** Rows are ordered by total tries, most first. Ties go to the track published first, then to its fingerprint, then to fewer laps, so pages do not repeat or skip a row while tries stay the same.
- **Author.** The name the author has now, as the boards show it. A built-in track has `author` null and `builtIn` true. A track whose author has left has `author` null and `builtIn` false. The phone writes the words.
- **Author filter.** Matches players' names only: a built-in track or one whose author has left never matches.
- **Mine.** True when the asking player has a best time on that track, mode and laps on the server.
- **Paging.** 20 rows a page. `page` is a whole number from 1; anything else is a bad query. A page past the end is empty with `more` false.
- **Nothing private.** The answers hold no player's time, name or id other than authors' names, which the boards already show.
- **Privacy page.** It says that published tracks are listed.

## Decided by the agent
- **Built-in tracks are in the list** once they have a result, with the others. If the owner wants only players' tracks, drop them with one filter.
- **Laps 1 to 5 only**, although the server accepts runs up to 9 laps: the menu offers 1 to 5.
- **Code in each row**, so a row can be raced without a second call. A code is already public through the Share link ([[spec-09-05-share-link]]).
- **Page size 20**, the most a phone list shows without scrolling far.
- **Paging while tries change** may repeat or skip a row between calls; accepted, and the phone drops repeats.
- **All author names in one answer**, as racer names allow only a few hundred players' names; the phone filters as the player types.
- **Cache** of the ordered list and the names for about 10 s, as the boards do, so the queries do not hold up live races. `mine` is worked out for each request.
- **Limit** is the server's existing per-address limit; the calls use none of a player's write budget.
- **Faked tries** can push a track to the top; accepted as faked times are, with `make reset-player` as the remedy.
- **No new table**: queries on the existing ones, with whatever index the speed test needs.
- **Missing or malformed `X-Player-ID`** answers 401 `unauthorised`.
- **Rate limit answer** is the existing per-address 429, listed in `api/openapi.json` for both calls.
- **Query strictness**: an empty, repeated or unknown field, or a `page` too large to count safely, is a bad query.
- **Unknown author**: a value of up to 22 characters that matches no one answers 200 with an empty list; it is compared ignoring case, whether or not it reads as a racer name.
- **Counting** takes layer 0 only, and empty tries count as 0.
- **The cache** holds each page asked for and the names, at most 100 of them, and is cleared whenever the board cache is (publish, Delete my times, Opt out). The database returns one page, never the whole list: the whole list took longer than 200 ms on the CI server.
- **Authors are not filtered by mode**: an author with only A to B tracks is offered, and the loops-only screen then says "No tracks found".
- **Speed test** times an empty cache, with a few results on each track.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | What can a player search by, and how is the list ordered? | The list is sorted by total tries; there is no search by track name (2026-12-22) |
| 2 | A track is published with no laps value: which rows exist? | That can't happen: a track cannot be published without one (2026-12-22) |
| 3 | Does "Best time" come from the server or from the phone? | The best of both (2026-12-22) |
| 4 | How is the author given and searched? | An author is always a combination of the two name lists. A text box autocompletes, offering only authors of a published track (2026-12-22) |
| 5 | May anyone call the list and the names, or only an account? | Logged-in accounts only; it is just disabled for an anonymous user (2026-12-22) |

## Acceptance scenarios
- **Accounts only.** Given no token or a wrong one, when either call is made, then the answer is 401 `unauthorised` and holds no track or name (server test).
- **Only published.** Given a raced track never published and a raced one published, when the list is asked for, then only the published one is there (server test).
- **Most tried first.** Given three published tracks with 5, 9 and 2 tries, when the list is asked for, then they come in the order 9, 5, 2 (server test).
- **Ties are stable.** Given 25 published tracks with equal tries, when pages 1 and 2 are read, then 20 and then 5 rows come, none repeated or missed (server test).
- **Laps and mode filters.** Given a published track raced with 1 and with 3 laps, when laps 3 is asked, then only the 3-lap row is there (server test).
- **Author filter.** Given tracks by "Zany Taco" and "Zany Yeti", when author "zany taco" is asked, then only the first comes (server test).
- **Author names.** Given two players with published tracks, one of them with two, when the names are asked, then each name comes once, in alphabetical order (server test).
- **Mine.** Given a player with a best time on one track, when they ask for the list, then that row has `mine` true and the others false (server test).
- **Built-in.** Given a built-in track with tries and one with no result, when the list is asked, then only the first is there, with `builtIn` true and `author` null (server test).
- **Former racer.** Given an author who has opted out and another player's result on their track, when the list is asked, then the row has `author` null and `builtIn` false (server test).
- **Bad query.** Given laps 9, mode "sideways" or page 0, when the list is asked, then the answer is 400 `bad_query` (server test).
- **Speed.** Given 10,000 published tracks with results, when the first page is asked, then it answers within 200 ms on the test machine (server test).

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `api/openapi.json` has both calls and their answers
- [x] The privacy page says published tracks are listed
- [x] [[server]] in `docs/current/` describes both calls
- [x] `make check` passes
