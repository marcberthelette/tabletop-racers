---
type: spec
status: Complete
epic: "30"
updated: 2026-12-25
---
# Spec 30-06: the server

**Status:** Complete — 2026-12-25
**Epic:** [[epic-30]]
**Pass:** later: changes something shipped
**Deliverable:** backend: publishing and boards
**Guarded:** yes: architecture (old items refused), published tracks removed from the lists

## Outcome
Open tracks and tracks with spots or random boosts can be published and have boards. Published tracks with the old items are unpublished.

## Out of scope
The lobby ([[spec-30-07-lobby-server]]), the phone ([[spec-30-08-phone]]).

## Contract
Needs: [[spec-30-01-format]].
Provides, to [[spec-30-08-phone]]:
- The fields of [[spec-27-07-server]] are unchanged; `surfaces` also takes `O1` and `P1`. No new field or call.
- A `surfaces` with a retired value answers 400 `bad layers`: **breaking**, as the owner answered.
- Database format 11, at start, in one transaction: every track whose code has a retired `S1` value gets `published` and `named` empty, and the name rows of those tracks are removed. Results, ghosts and codes are kept, and no board, list or my-tracks answer holds them.

## Business rules
- No other track, result or name changes.
- A second start does nothing.
- An unpublished retired track can never be published again.
- The cleanup keeps every unpublished track that has a code, and its author's account, until the 12-month inactivity rule.

## Decided by the agent
- The rows are kept, hidden, not deleted; the names are freed for reuse. Publish dates and names are erased, so a full undo needs the backup.
- Request size limits grow to hold 40 spots.
- Owner step: back up the database before the release that holds this ([[server]]); the release job updates the server by itself.
- The move empties `named` before deleting the name rows, as foreign keys are on.
- It finds retired tracks by the shared reader's `retired` reason and leaves any other row untouched.
- `surfaces` `maxLength` and its description in `api/openapi.json` grow to cover `O1` and `P1`; the body limit is enough.
- `surfaces=1` stays: an older game shows "Update the game to race this".
- The run check and `RULES_VERSION` are unchanged.
- Runs an old game still sends for retired tracks are accepted and appear on no board; hidden times count toward the storage cap.
- `maxLength` of `surfaces` in `api/openapi.json` is 224. If the contract check calls it breaking, the owner merges by hand.
- The cleanup keeps any track with a code and counts its author as in use for the 7-day unused-name rule; the row stays after the account is gone.
- My tracks use `/players/{id}/surfaced-tracks` (A-196).
- The move is the step from format 10 in `server/db.js`, using `readTrackId`.
- Server tests that publish honey use boosts or spots; `docs/current/server.md` records format 11 and the backup step.
- Only rows with no code and no results are deleted by the cleanup. `maxLength` 224 goes in all three places in `api/openapi.json`.
- The player's own-ghost call still answers on a retired track. `public/privacy.html` is unchanged.
- A test moves a named honey track with two versions, then starts a second time.

## Answered by the owner
- Old tracks are invalid and become unpublished.

| # | Question | Answer |
| --- | --- | --- |
| 10 | Does the cleanup spare the unpublished tracks and their authors? | Yes: tracks with a code, and their authors, until the 12-month inactivity rule |
| 13 | Accept a longer `surfaces` in answers, even if the contract check calls it breaking? | Yes |

## Acceptance scenarios
- **Publish.** Given an open track with spots, when published, then it has its own board and the list sends it in `surfaces`.
- **Move.** Given a format 10 database with a honey track and a boost track, when the server starts, then the honey one is in no list or board and the boost one is unchanged.
- **Refuse.** Given an older game publishing honey, then 400 `bad layers`.
- **Kept.** Given a retired track with no results, when the cleanup runs after the move, then the track and its author's account are still there.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `docs/current/` describes it
- [x] `make check` passes

## Verified live
- 2026-12-25, the owner: the server is updated and runs this.
