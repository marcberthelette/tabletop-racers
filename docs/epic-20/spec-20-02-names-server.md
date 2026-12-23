---
type: spec
status: Built
epic: "20"
updated: 2026-12-23
---
# Spec 20-02: publish, new version and rename on the server

**Status:** Built — iPhone tests still to pass in CI — 2026-12-23
**Epic:** [[epic-20]]
**Pass:** later: changes something shipped (publishing, [[spec-09-06-shared-boards]])
**Deliverable:** backend: the calls in `server/` and `api/openapi.json`

## Outcome
The server publishes a track under a unique name, takes new versions and renames from its author only, lists only the newest version, and answers each published layout's name.

## Out of scope
The game's screens ([[spec-20-03-show-names]], [[spec-20-04-author-actions]]). Version numbers. Showing older versions in the list. Unpublishing. Answering an author's own tracks ([[spec-20-05-my-tracks-server]]).

## Contract
Needs: [[spec-20-01-names-database]].
Provides to [[spec-20-03-show-names]], [[spec-20-04-author-actions]] and [[spec-20-05-my-tracks-server]]:

**`PUT /api/v1/tracks/{fingerprint}`**, with the token; body `{ id, code, name?, of?, ask? }`. `name` is a name from the lists; `of` is the fingerprint of a version of the named track this layout is a new version of.
- 201, or 200 when the layout was already published: `{ already, builtIn, author, name, yours, newest }`. `name` is null for a built-in track; `yours` says the caller is the named track's author; `newest` says this layout is its newest version.
- 409 `{ "error": "taken", "suggestion": "<free name>" }`: the name belongs to another named track.
- 409 `{ "error": "exists", "name", "author" }`: with `of`, the layout is built in or a version of another named track. `name` and `author` are each a string or null: both null for a built-in, `author` null when the author has left.
- 403 `{ "error": "not author" }`: with `of`, the caller is not its author.
- 404 `{ "error": "no track" }`: `of` is not a version of a named track.
- 400 `{ "error": "bad name" }`: not a name from the lists.

- With `ask: true` (and no `name` or `of`) the call only asks and never writes: the same 200 body for a layout that is published or built in, else 404 `{ "error": "no track" }`.

**`PUT /api/v1/tracks/{fingerprint}/name`**, with the token; body `{ id, name }`; the fingerprint is any version of the track.
- 200 `{ name }`, also when it already has that name.
- 409 `taken`, 403 `not author`, 404 `no track`, 400 `bad name`, as above.

**`GET /api/v1/tracks`**: each row gains `name` (null for a built-in). Only newest versions and built-ins are listed; `tries` and `mine` are that layout's. A newest version with no time or tries yet is listed too: one row, `tries` 0, `laps` 3 (1 for A to B), `mine` false.

**`GET /api/v1/boards/{fingerprint}/{laps}`**: gains `name` (null for a built-in), for every version.

Unchanged: 401, 404 `no player`, 429, 507 and `GET /tracks/authors` (authors of listed tracks).

## Business rules
- A name is matched exactly as `readTrackName` reads it: another casing is `bad name`, not `taken`.
- A named track's newest version is always in the list, also before anyone has raced it.
- An `ask` call changes nothing and does not count toward the 10 an hour, so asking who owns a track can never publish it.
- Without `of`, an unpublished layout becomes a new named track with the caller as author. With no `name` (an older game) the server draws a free one.
- Without `of`, a layout already published changes nothing, whatever `name` is sent.
- With `of`, only the author: an unpublished layout joins that named track and becomes its newest; a layout that is already one of its versions becomes the newest again. A `name` sent with it renames in the same write; if the name is taken, nothing is published.
- A rename changes every version at once. The old name is free at once; no history is kept.
- A track with no author takes no new version and no rename.
- New versions need no best time. Each version has its own board; an older version's board and times stay, and are reachable by its fingerprint.
- Stored runs on a newly published layout are checked in the same write, as today.
- Publish, new version and rename share the limit of 10 an hour per player; a refused code or name counts. A call that changes nothing does not.
- Every write is one transaction: two calls at once for one name leave one winner and a 409.
- A change clears the cached list and boards. The log never holds a name or a code.

## Decided by the agent
- A publish with `ask` is not counted against the publish limit, a bad code included.
- Rename is its own call, so it never needs the code.
- The list and the board answer the name; there is no call only for names.
- The older game keeps working: its publish gets a drawn name.
- Name squatting is accepted: no cap beyond the hourly limit; abuse is removed by hand.
- A new version may change mode (loop or A to B).
- The trimmed name is stored.
- Refused `not author`, `no track` and `exists` calls count toward the 10 an hour, like a refused name.
- A new version or rename checks the database size cap (507); a call that changes nothing does not.
- For a built-in layout `yours` is false and `newest` true.
- `names.author` decides who the author is; a version added with `of` also gets it as its `tracks.author`.
- A late repeat of an older `of` call makes that layout newest again; accepted, as nothing retries these by itself.
- The game must tell 404 `no track` from `no player`: only the latter logs out ([[spec-20-04-author-actions]]).
- `bad body` and `bad code` stay as today, also on `of` calls.
- A malformed or built-in `of` answers 404 `no track`; renaming a built-in does too.
- When several refusals apply, the order is `bad name`, `no track`, `not author`, `exists`, `taken`.
- Without `of`, an already published or built-in layout ignores `name`, even an invalid one.
- A new version or a return to one on an already published layout answers 200 with `already` true.
- A call that changes nothing works when the 10 an hour are used up, and counts toward the 10 calls a minute.
- The unraced row is listed when the newest version has no result at 1 to 5 laps; it follows the filters and sorts as 0 tries.
- The list's `author` and the authors call read `names.author` for named tracks.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 6 | The old version's best times? | They stay with the old layout; the new one starts an empty board; the list counts the newest only |
| 7 | Does a new version need a best time? | No |
| 14 | Is a new version with no times or tries in the Online list? | Yes: one row, 0 tries, 3 laps (1 for A to B) |
| 15 | Is another casing of a taken name `taken` or `bad name`? | `bad name` |
| 16 | What does `exists` answer for a built-in or an author who left? | `name` and `author` are each a string or null |
| 18 | May asking who owns a track write? | No: `ask: true` only answers |

## Acceptance scenarios
- **Ask.** Given an unpublished layout, when sent with `ask: true`, then 404 `no track` and nothing is stored.
- **Publish.** Given an unpublished layout, when published as "Sticky Toast", then the answer is 201 with that name and `yours` true.
- **Taken.** Given "Sticky Toast" exists, when another layout is published as "Sticky Toast", then 409 `taken` with a free suggestion and nothing is stored.
- **New version.** Given my named track, when I publish a changed layout with `of`, then the list shows only the new one and the old board still has its times.
- **Not mine.** Given another player's track, when I publish a version or rename it, then 403 and nothing changes.
- **Exists.** Given my track, when I publish as a version a layout another named track holds, then 409 `exists`.
- **Rename.** Given two versions, when I rename, then both boards answer the new name and the old name can be taken.
- **Left.** Given an author who opted out, then the name stays, the row's author is null and the name is still taken.
- **Old game.** Given a body with only `id` and `code`, then the publish succeeds with a drawn name.
- **Limit.** Given 10 changes in an hour, then the eleventh is 429.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `api/openapi.json` and `docs/current/server.md` describe the calls
- [ ] `make check` passes
