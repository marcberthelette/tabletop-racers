---
type: spec
status: Specified
epic: "27"
updated: 2026-12-24
---
# Spec 27-08: surfaced tracks in a lobby

**Status:** Specified — 2026-12-24
**Epic:** [[epic-27]]
**Pass:** first: builds something not shipped yet
**Deliverable:** backend: the lobby's socket
**Guarded:** no: additive (the epic's pull request is guarded anyway)

## Outcome
A lobby accepts a surfaced track from the host or a suggestion.

## Out of scope
Any screen, and syncing cereal.

## Contract
Additive to [[spec-14-02-lobby-server]]; needs [[spec-27-01-surface-format]].
- `track` and `layers` are as today; `layers` may hold an `S1` section, also with a built-in code (`W1` on a built-in stays `bad_track`).
- Two suggestions are the same only when track, surfaces and laps match.
- `PROTOCOL` is unchanged: an older game cannot read the layers and already says "Update the game to race this".

## Business rules
- Layers that do not read for the track are `bad_track`.
- A lobby race keeps no time, as today.

## Decided by the agent
- No new message and no new refusal reason.

## Acceptance scenarios
- **Accepted.** Given `create` with a built-in code and honey, then `state` carries it back.
- **Apart.** Given a plain and a honey suggestion of one layout and laps, then there are two items.
- **Waypoints.** Given `W1` on a built-in code, then `bad_track`.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `make check` passes
