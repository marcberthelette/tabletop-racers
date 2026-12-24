---
type: spec
status: Specified
epic: "30"
updated: 2026-12-24
---
# Spec 30-08: old tracks and the new ones on the phone

**Status:** Specified — 2026-12-24
**Epic:** [[epic-30]]
**Pass:** later: changes something shipped
**Deliverable:** frontend: storage, links, publishing and multiplayer
**Guarded:** no

## Outcome
New kinds of track are kept, shared, published and raced with friends. Old item tracks are shown as needing a fix and can be saved again without the old items.

## Out of scope
Converting old items into spots.

## Contract
Needs: [[spec-30-01-format]] (`retired`), [[spec-30-06-server]], [[spec-30-07-lobby-server]], [[spec-30-05-builder]].
Provides: the race wires `createPickups` of [[spec-30-03-random-boosts]] with the track's id; `hello` says `surfaces: 3`.

## Business rules
- A saved track with old items is never deleted by the game and never raced or published.
- Its times and ghosts stay under the old id, unused; runs still owed for it are dropped.
- An old server refusing a new track changes nothing on the phone.

## Decided by the agent
- In Mine it shows last with "Old items: open in the builder"; if it was the Race screen's track, Short loop shows.
- The builder opens it without the old items, keeping boost pads, says "The old spills and objects were removed", and Save replaces it, unpublished.
- A link with old items says "This track uses old items and cannot be raced".

## Answered by the owner
- Tracks made with today's items are invalid and become unpublished.

## Acceptance scenarios
- **Old saved track.** Given a saved honey track, when Mine opens, then it is marked and cannot be raced.
- **Fix it.** Given that track, when opened in the builder and saved, then it races as saved, without honey.
- **Old link.** Given a link with a cup, then the message shows and nothing is added.
- **Online.** Given a published open track, when another phone picks it, then it races open.
- **Lobby.** Given two phones on an open track with random boosts, then both see boosts at the same places and times.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `docs/current/` describes it
- [ ] `make check` passes
