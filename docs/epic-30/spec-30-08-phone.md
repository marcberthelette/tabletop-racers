---
type: spec
status: Complete
epic: "30"
updated: 2026-12-25
---
# Spec 30-08: old tracks and the new ones on the phone

**Status:** Complete — 2026-12-25
**Epic:** [[epic-30]]
**Pass:** later: changes something shipped
**Deliverable:** frontend: storage, links, publishing and multiplayer
**Guarded:** no

## Outcome
New kinds of track are kept, shared, published and raced with friends. Old item tracks are shown as needing a fix and can be saved again without the old items.

## Out of scope
Converting old items into spots.

## Contract
Needs: [[spec-30-01-format]] (`retired` with its `track`, `readTrack`'s `retired: true`), [[spec-30-02-driving]], [[spec-30-03-random-boosts]], [[spec-30-04-drawing]], [[spec-30-05-builder]] (saving), [[spec-30-06-server]], [[spec-30-07-lobby-server]].
Provides: `hello` says `surfaces: 3`.

## Business rules
- A saved track with old items is never deleted by the game and never raced or published.
- Its times and ghosts stay under the old id, unused; runs still owed for it are dropped.
- An old server refusing a new track changes nothing on the phone.
- A fixed track that equals a built-in or saved one shows "This track already exists: <name>" on Save; the old entry stays until the player deletes it.
- A track added from a link keeps its "from a link" mark when fixed, so it is never offered Publish.

## Decided by the agent
- In Mine it shows last with "Old items: open in the builder"; if it was the Race screen's track, Short loop shows.
- The builder opens it without the old items, keeping boost pads, says "The old spills and objects were removed", and Save replaces it, unpublished.
- A link with old items says "This track uses old items and cannot be raced".
- A retired entry has its own state in `src/storage.js`, not "broken", so it is never removed or merged; it keeps its stored text and id until saved or deleted.
- Fixing strips `S1` values 1 to 7 and keeps 8 and the waypoints.
- Save on a fixed track drops `pub`; Delete on a retired one does not say it stays published.
- Owed runs, tries and any frozen batch for retired ids are removed before upload.
- "Cannot be raced" covers the lobby's picker and suggestions; the builder's picker shows the same mark.
- `save` treats the retired entry as the one replaced, so no duplicate and no "name taken".
- Rename, name claims, merging and server answers never rewrite a retired entry's track; its name stays taken, its `pub` blocks no other claim, and it counts toward the 50.
- An unfinished track with old items gets the same mark and repair.
- Deleting a retired entry deletes the times and ghosts under its old id; when storage is full those ghosts go first.
- Retired tries are filtered from a frozen batch under the same send id. A second tab saving the same fixed track wins last, as today.
- Replacing a retired entry carries the "from a link" mark over and drops `pub`, explicitly.
- Share and Publish are not offered on a retired entry until saved; test driving it in the builder is; leaving without saving changes nothing.
- The server is never asked about a retired entry's `pub`. `readLink` passes `retired` through.
- An old server shows the existing "Not published" and lobby refusals.

## Answered by the owner
- Tracks made with today's items are invalid and become unpublished.

| # | Question | Answer |
| --- | --- | --- |
| 11 | A fixed track equals a built-in or saved one? | Say it already exists; keep the old entry until deleted |
| 14 | Can a fixed link track be published? | No: it keeps its mark |

## Acceptance scenarios
- **Old saved track.** Given a saved honey track, when Mine opens, then it is marked and cannot be raced.
- **Fix it.** Given that track, when opened in the builder and saved, then it races as saved, without honey.
- **Old link.** Given a link with a cup, then the message shows and nothing is added.
- **Online.** Given a published open track, when another phone picks it, then it races open.
- **Lobby.** Given two phones on an open track with random boosts, then both see boosts at the same places and times.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `docs/current/` describes it
- [x] `make check` passes

## Verified live
- 2026-12-25, the owner: on real phones, a published open track raced from another phone and an open track with random boosts raced together both work.
