---
type: spec
status: Specified
epic: "30"
updated: 2026-12-24
---
# Spec 30-07: the lobby server

**Status:** Specified — 2026-12-24
**Epic:** [[epic-30]]
**Pass:** later: changes something shipped
**Deliverable:** backend: the lobby
**Guarded:** yes: architecture (old items refused)

## Outcome
Friends can race open tracks and tracks with spots; a game too old to read them is kept out.

## Out of scope
Sharing knocked cereal or taken boosts between phones.

## Contract
Needs: [[spec-30-01-format]].
Provides, to [[spec-30-08-phone]]:
- `create`, `track`, `suggest`, `state`, `suggestion`, `suggestions` carry the new sections in `surfaces`. `PROTOCOL` stays 2.
- `hello.surfaces: 3` means the game reads them. A track with `O1` or `P1` needs 3, as a boost needs 2 ([[spec-28-02-boost-lobby-server]]).
- A retired value is `bad_track`: **breaking**, as the owner answered.

## Business rules
- A member below the track's level is treated as for a surfaced track today (refused or closed with 4000 `update`).
- A message holding 40 spots is accepted.

## Decided by the agent
- Nothing is sent for random boosts: each phone makes the same ones from the track's id.

## Answered by the owner
- In multiplayer each phone keeps its own boosts.

## Acceptance scenarios
- **Level 3.** Given a room with a level 2 member, when an open track is set, then `bad_track`.
- **Retired.** Given `create` with a honey `S1`, then `bad_track`.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `docs/current/` describes it
- [ ] `make check` passes
