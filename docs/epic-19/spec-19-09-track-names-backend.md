---
type: spec
status: Specified
epic: "19"
updated: 2026-12-22
---
# Spec 19-09: online track names

**Status:** Specified — 2026-12-22
**Epic:** [[epic-19]]
**Pass:** later: changes something shipped
**Deliverable:** backend: the server keeps a published track's name and gives it in the track list

## Outcome
The server can tell every player what a published track is called.

## Out of scope
The phone sending or showing names ([[spec-19-01-track-picker]]), search by name, names on the leaderboard or in the lobby, renaming by anyone but the author.

## Contract
Provides, to [[spec-19-01-track-picker]]:
- `PUT /api/v1/tracks/<fingerprint>` takes `{ id, code, name? }`. `name` is optional, so today's game keeps working. A name that `readTrackName` does not read answers 400 `bad body` and publishes nothing. Status codes and the answer are otherwise unchanged.
- `GET /api/v1/tracks` rows gain `name`: the stored name, or null (a built-in track, or none sent yet).
- Database: a new migration adds `tracks.name TEXT`, null by default.

Takes: `readTrackName` and the word lists of `src/game/track-names.js`.

## Business rules
- Only a name made from the word lists is ever stored: no free text.
- The name is set or replaced only by a publish from the track's author. Another player's publish of the same track changes nothing.
- A built-in track never stores a name.
- A publish without `name` leaves the stored name as it is.
- Two tracks may have the same name.
- A name has no other effect: not on the fingerprint, boards, results or the publish limit, which counts as today.
- The server is updated (`make server`) before a game that sends names is published: today's server refuses the extra field.

## Decided by the agent
- A database upgrade adds the column only if it is not there.
- The name is checked with the other `bad body` checks, before anything is written; an unreadable name answers 400.
- The server is also updated before a game with new name words is published.
- A repeat publish writes, and clears only the list cache, when the name changes; the same publish twice does nothing.
- Only the author's name is written, inside the publish transaction; the last write wins.
- On a full database a repeat publish that would write a name answers 507; one that writes nothing answers 200.
- `name` is added to `PublishBody` and the list row in `api/openapi.json`, and "No track name is sent" goes.
- Tests also cover a built-in track, a republish without a name and an upgrade from an old database.
- A stored name whose words are later removed from the lists is still returned.
- The list's 10-second cache is dropped when a name changes, as after a publish.
- The name is stored as `joinName` writes it.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Do others see the new name when an author renames a published track? | Yes; the old name is free for anyone else; no history of names is shown |

## Acceptance scenarios
- **Publish with a name.** Given a new track, when it is published with a list-made name, then the list row has that name.
- **Free text.** Given a name not made from the lists, when published, then 400 and nothing is stored.
- **Old game.** Given a publish without a name, then it works as today and the row's name is null.
- **Author fills it in.** Given a published track without a name, when its author publishes it again with one, then the list has it.
- **Not the author.** Given a named track, when another player publishes it with another name, then the name is unchanged.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `api/openapi.json` and [[server]] in `docs/current/` describe the field
- [ ] `make check` passes
