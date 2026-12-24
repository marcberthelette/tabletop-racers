---
type: spec
status: Built
epic: "28"
updated: 2026-12-24
---
# Spec 28-02: boost tracks in a lobby

**Status:** Built — `make check` to pass in CI — 2026-12-24
**Epic:** [[epic-28]]
**Pass:** first: builds something not shipped yet
**Deliverable:** backend: the lobby's socket
**Guarded:** no: additive (the epic's pull request is guarded anyway)

## Outcome
A game that cannot read a boost is never put in a race on a boost track.

## Out of scope
Any screen.

## Contract
Additive to [[spec-27-08-lobby-server]]; needs [[spec-28-01-speed-boost-rules]].
- `hello.surfaces` of 2 or more means the game reads boosts. 1 means surfaces without boosts, as today.
- A room track, or pending suggestion, whose surfaces hold a boost is treated for a member below 2 as a surfaced track is for a member with no `surfaces`: `refused` `bad_track`, or closed with 4000 `update` on joining.
- No new message or field, and `PROTOCOL` is unchanged.

Provides: [[spec-28-03-speed-boost-screens]] sends `surfaces: 2`.

## Business rules
- Tracks without a boost work for every game that works with them today.

## Decided by the agent
- The number in `hello.surfaces` is the version of the item set read, so a later power up uses 3.
- A boost is found in the read tiles, not by matching the `S1` text.
- A missing or unreadable `hello.surfaces` counts as none; the refusal message is today's.
- Tests also cover `create` and `suggest` by an older member, an older spectator, and joining a room whose only boost is a pending suggestion.

## Acceptance scenarios
- **Older game.** Given a member with `surfaces: 1`, when the host picks a boost track, then `bad_track`.
- **Still surfaced.** Given that member, when the host picks a honey track, then it is accepted.
- **Joining.** Given a room on a boost track, when a game with `surfaces: 1` joins, then it is closed with 4000 `update`.
- **Accepted.** Given members all with `surfaces: 2`, then `state` carries the boost.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `docs/current/multiplayer.md` describes it
- [ ] `make check` passes
