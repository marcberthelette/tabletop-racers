---
type: spec
status: Specified
epic: "30"
updated: 2026-12-24
---
# Spec 30-06: the server

**Status:** Specified — 2026-12-24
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

## Decided by the agent
- The rows are kept, hidden, not deleted, so it can be undone from them; the names are freed for reuse.
- Request size limits grow to hold 40 spots.
- Owner step: back up the database before the release that holds this ([[server]]); the release job updates the server by itself.

## Answered by the owner
- Old tracks are invalid and become unpublished.

## Acceptance scenarios
- **Publish.** Given an open track with spots, when published, then it has its own board and the list sends it in `surfaces`.
- **Move.** Given a format 10 database with a honey track and a boost track, when the server starts, then the honey one is in no list or board and the boost one is unchanged.
- **Refuse.** Given an older game publishing honey, then 400 `bad layers`.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `docs/current/` describes it
- [ ] `make check` passes
