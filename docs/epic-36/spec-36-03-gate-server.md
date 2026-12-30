---
type: spec
status: Specified
epic: "36"
updated: 2026-12-30
---
# Spec 36-03: published gates on the server

**Status:** Specified — 2026-12-30
**Epic:** [[epic-36]]
**Pass:** later: changes something shipped
**Deliverable:** backend: `server/`
**Guarded:** yes: architecture (the API contract) and the run check

## Outcome
The server keeps a published track's gates, lets its author remove some, and accepts runs that go through them.

## Out of scope
Any change to the database format, the boards or the phone.

## Contract
Needs: [[spec-36-01-gate-format]] and [[spec-36-02-gate-race]]. Provides to [[spec-36-04-gate-keep-share]] and [[spec-36-07-gate-builder]].
- `layers` in `POST` publish, `PUT /api/v1/tracks/<fingerprint>/layers`, every answer and every lobby message keeps its name and may hold a `G1` section. Error strings are unchanged (400 `bad layers`, 409 `adds waypoint`).
- Additive: everything accepted as a value today is still accepted, `W1` included, which now has no effect.
- One behaviour changes, from the owner's answer 4: a run that skipped a tile removed by `W1` and so missed a default gate is now refused.

## Business rules
- A publish stores the gates sent only when the layout is first published.
- The author may remove gates, never add one, judged on the effective sets: with `onlyRemovesGates`. An older phone's `W1`-only call on a track with a `G1` is refused, so it neither brings back nor takes away a gate.
- Stored runs are not checked again, and no board entry is removed.
- A built-in track has the default gates, and layers on it stay `bad_track` in a lobby.
- `make server` runs before `make publish`.

## Decided by the agent
- The stored string of a track published with `W1` is left as it is; it reads as the default gates.
- No new lobby capability: a member on an older game races by tiles, which is stricter, and a room whose gates differ from the default already reads as "Update the game" to it. `PROTOCOL` is unchanged.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 5 | Old best times and boards? | Kept |
| 6 | Can a published track's gates change? | Its author can remove gates, never add them |

## Acceptance scenarios
- **Publish.** Given a track with custom gates, when published, then every answer carries its `G1`.
- **Remove.** Given the author, when a gate is removed, then it is stored; adding one answers 409 with the stored string.
- **Old caller.** Given stored `G1` gates, when a `W1`-only string is sent, then 409.
- **Run.** Given a run through every gate with a shortcut, then it is accepted.
- **Kept.** Given a board entry from before, then it is still listed.
- **Lobby.** Given `create` with a `G1`, then `state` carries it to every member.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `make check` passes
