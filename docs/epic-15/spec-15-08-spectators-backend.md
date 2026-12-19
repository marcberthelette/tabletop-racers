---
type: spec
status: Specified
epic: "15"
updated: 2026-12-19
---
# Spec 15-08: spectators in a lobby

**Status:** Specified — 2026-12-19
**Epic:** [[epic-15]]
**Pass:** later (changes the shipped lobby rules and the live contract)
**Deliverable:** backend: the lobby rules and the socket for spectators. Guarded: it changes the live socket contract.

## Outcome
A member can choose to spectate instead of race. A spectator needs no ready tap, the host can start without them, and during the race they receive every car's position but race nothing.

## Out of scope
- The buttons and the whole-track view ([[spec-15-09-spectator-screens]]).
- Spectators outside a lobby, and spectators joining a race already running.

## Contract
Client to server (new):
- `spectate` { `on` (true or false) }: from any member, in the room only. `on` true makes the sender a spectator; `on` false makes them a racer again.
- `join` gains an optional `spectate` (true or false, default false). A `join` with `spectate` true joins as a spectator: it is never ready and needs no racer name. `name` may be an empty string for a spectator.

Server to all members (changed):
- `state.members` items gain `spectating` (true or false). A spectator's `ready` is always false.
- `start` `members` lists only the racing members.
- `results` lists only the racing members.

No new server messages. Existing `pos`, `finished` and `closed` are unchanged; a spectator receives every `pos` relay like any member and never sends `pos` or `finish`. `PROTOCOL` stays `1`.

Ignored (no reply, nothing changes): `spectate` outside the room; `spectate` with `on` missing or not a boolean; `pos` or `finish` from a spectator.

- **Needs:** [[spec-14-01-lobby-rules]] (members, `ready`, `start`, `handle`), [[spec-14-02-lobby-server]] (the socket), and the look changes of [[spec-15-02-looks-in-lobby]] (a spectator keeps the look it had; it is shown in `state` as now).

## Business rules
- A spectator is a member: it counts toward the 8-member limit and appears in `state.members` in join order.
- A spectator who joined with an empty name is shown as "Spectator". Any other name is kept as sent.
- Joining as a spectator is allowed only in the room phase, like any join. A join with `spectate` true during a countdown or race is refused with `started`, as a racer's join is.
- A spectator cannot be ready. Setting `spectate` on clears the member's ready; a spectator's ready is never set by `ready`.
- The host may spectate. The host still starts the race with `start`.
- `start` is allowed only when every racing member is ready and at least two members are racing. Spectators do not count toward either check. The existing refusals apply: `not_ready` when a racer is not ready, `alone` when fewer than two members are racing.
- Changing spectating is allowed only in the room phase. Once a countdown or race begins, `spectate` is ignored.
- Changing spectating does not change the track or laps and does not clear other members' ready.
- A spectator who leaves, or whose socket ends, is removed as any member is.

## Decided by the agent
- Spectators count toward the 8-member limit, since the lobby has one member list.
- `alone` now means fewer than two racing members, so a host with only spectators cannot start.
- A spectator can become a racer again in the room; a racer can spectate in the room. Both are one message.
- A spectator with an empty name is shown as "Spectator", so a living-room TV needs no typing beyond the code.

## Acceptance scenarios
- **Spectator needs no ready.** Given Ana is host, Ben is racing and ready, and Cleo spectates without ready, when Ana starts, then the race starts and `start` lists Ana and Ben only.
- **Host spectates and starts.** Given Ana spectates, and Ben and Cleo are racing and ready, when Ana sends `start`, then the race starts with Ben and Cleo.
- **Not enough racers.** Given Ana is host and every other member spectates, when Ana sends `start`, then the reply is `refused` with `alone`.
- **Racers still need ready.** Given Ben is racing and not ready, when Ana starts, then the reply is `refused` with `not_ready`.
- **Spectator sees the cars.** Given Cleo spectates during a race, then Cleo receives every racer's `pos` relay.
- **Spectator cannot move.** Given Cleo is spectating during a race, when Cleo sends `pos` or `finish`, then nothing changes and no reply is sent.
- **Spectating in the countdown is ignored.** Given the countdown has begun, when Cleo sends `spectate`, then her spectating does not change.
- **Back to racing.** Given Cleo spectates, when she sends `spectate` with `on` false, then `state` shows her as racing, not ready.
- **Living room joins to watch.** Given Ana hosts a lobby, when a TV joins with the code, `spectate` true and an empty name, then `state` lists it as "Spectator", spectating, not ready, and the TV receives `state`.
- **Watching a lobby in the room.** Given the TV is a spectator in the room, when no one has pressed anything for 20 seconds but the socket answers pings, then the TV stays in the lobby.

## Definition of done
- [ ] Each scenario passes as a test, written first (`tests/unit/lobby.test.js`, `tests/server/live.test.js`).
- [ ] `make check` passes.
