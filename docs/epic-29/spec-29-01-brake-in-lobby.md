---
type: spec
status: Built
epic: "29"
updated: 2026-12-24
---
# Spec 29-01: the brake in a live race

**Status:** Built — 2026-12-24: `make check` passing in CI is still owed
**Epic:** [[epic-29]]
**Pass:** later: changes the shipped lobby
**Deliverable:** backend: the lobby's socket
**Guarded:** yes: security and personal data rule, one more piece of race data sent to the other players (the epic's pull request is guarded anyway)

## Outcome
The other players of a live race are told when a car is braking.

## Out of scope
Drawing it ([[spec-29-02-brake-lights]]).

## Contract
Additive to the `pos` message of [[spec-14-01-lobby-rules]]:
- Client to server: `pos {x, y, h, f, n, b}`, where `b` is optional and `1` means braking.
- Server to client: `pos {id, x, y, h, f, n, b}`, with `b: 1` only when the sender's `b` was exactly `1`; otherwise absent.
- `PROTOCOL` is unchanged. An older server drops `b`, an older game ignores it.

Provides: [[spec-29-02-brake-lights]] sends and reads `b`.
Needs: nothing.

## Business rules
- Any other value of `b` is dropped, and the position is still passed on.
- The size and rate limits of `pos` are unchanged.

## Decided by the agent
- A flag on the position, not a new message.
- "Every other member" includes spectators; the sender never gets it back.
- `false`, `null`, `2` and `"1"` are dropped too, and tested.

## Acceptance scenarios
- **Braking.** Given a live race, when a racer sends `b: 1`, then every other member receives it.
- **Not braking.** Given a `pos` with no `b`, `0`, `true` or a text, then the others receive none.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `docs/current/multiplayer.md` lists `b`
- [ ] `make check` passes
