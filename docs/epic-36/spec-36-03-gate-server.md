---
type: spec
status: Built
epic: "36"
updated: 2026-12-30
---
# Spec 36-03: published gates on the server

**Status:** Built — `make check` runs with the rest of the epic — 2026-12-30
**Epic:** [[epic-36]]
**Pass:** later: changes something shipped
**Deliverable:** backend: `server/`, the lobby rules in `src/game/lobby.js` and `api/openapi.json`
**Guarded:** yes: architecture (the API contract) and the run check
**Reviewed:** 2026-12-30 · Model: Sonnet · Effort: medium · Size: big

## Outcome
The server keeps a published track's gates, lets its author remove some, and accepts runs that go through them.

## Out of scope
Any change to the database format, the boards or the phone.

## Contract
Needs: [[spec-36-01-gate-format]] (`G1`, `onlyRemovesGates`, `joinLayers`) and [[spec-36-02-gate-race]] (`checkRun`). Provides to [[spec-36-04-gate-keep-share]] and [[spec-36-07-gate-builder]].
- `layers` in the publish call, `PUT /api/v1/tracks/<fingerprint>/layers`, every answer and every lobby message keeps its name and may hold a `G1` section. Error strings are unchanged (400 `bad layers`, 409 `adds waypoint`, which now means a gate).
- `api/openapi.json`: the longest `layers` grows to hold a full `W1` and `G1`, its descriptions say gates, and the API version goes up.
- Additive: everything accepted as a value today is still accepted, `W1` included, which has no effect on gates. `RULES_VERSION` stays 2.
- What changes for a run, from the owner's answer 4: one that misses a gate by more than the check's slack is refused, such as one that used a tile removed by `W1`.

## Business rules
- A publish stores the gates sent only when the layout is first published.
- The author may remove gates, never add one, judged with `onlyRemovesGates`. An older phone's `W1`-only call on a track with a `G1` is refused, so it neither brings back nor takes away a gate.
- Every entry already on a board stays. A time not on one yet, sent late or stored before its track is first published, is judged by the gates and dropped when it misses one.
- Gates are read afresh for each run, so a run after a removal is judged by the gates left.
- A built-in track has the default gates, and layers on it stay `bad_track` in a lobby.
- `make server` runs before `make publish`.

## Decided by the agent
- The stored string of a track published with `W1` is left as it is; it reads as the default gates.
- No new lobby capability: a member on an older game races by tiles, so its race asks for slightly different things; a lobby race keeps no time. A room with custom gates already reads as "Update the game" to it. `PROTOCOL` is unchanged.
- The longest `layers` in the API is 97 characters (48 for `W1`, a dot, 48 for `G1`); the API goes from 1.14.0 to 1.15.0 and the operation keeps its name.
- On a track with no stored `G1`, a `W1` call is stored and echoed as today, so an older game sees its change accepted. Sending `""` over a stored `W1` now answers 200, as both are the default gates.
- Tests that rely on `W1` shortcuts are rewritten with gates, not weakened.
- A test holds the largest lobby `create`, with full layers and surfaces, under the server's 1,024 bytes.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 5 | Old best times and boards? | Kept |
| 14 | May an old time that misses a gate still reach a board later? | No; those on a board stay, and the phone keeps its own (design review) |
| 6 | Can a published track's gates change? | Its author can remove gates, never add them |

## Acceptance scenarios
- **Publish.** Given a track with custom gates, when published, then every answer carries its `G1`.
- **Remove.** Given the author, when a gate is removed, then it is stored; adding one answers 409 with the stored string.
- **Old caller.** Given stored `G1` gates, when a `W1`-only string is sent, then 409.
- **Run.** Given a run through every gate with a shortcut, then it is accepted.
- **Late.** Given a stored run that cut past a gate, when its track is first published, then it is dropped and the others are listed.
- **Surfaces.** Given a published Large track with a boost pad and custom gates, then a run through them is accepted and a lobby room opens on it.
- **Not the author.** Given another player, when they remove a gate, then 403; the author sending the same removal twice changes nothing the second time.
- **Kept.** Given a board entry from before, then it is still listed.
- **Lobby.** Given `create`, `track`, `suggest` or a tournament leg with a `G1`, then `state` carries it to every member.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `docs/current/server.md` and `docs/current/multiplayer.md` describe gates
- [ ] `make check` passes
