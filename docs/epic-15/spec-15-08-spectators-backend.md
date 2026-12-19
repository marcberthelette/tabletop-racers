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
- `spectate` from the host is ignored (see the rules below).

Server to all members (changed):
- `state.members` items gain `spectating` (true or false). A spectator's `ready` is always false.
- `start` `members` lists only the racing members.
- `results` lists only the racing members.

No new server messages. Existing `pos`, `finished` and `closed` are unchanged; a spectator receives every `pos` relay like any member and never sends `pos` or `finish`. `PROTOCOL` stays `1`.

Ignored (no reply, nothing changes): `spectate` outside the room, from the host, or with `on` missing or not a boolean; `pos` or `finish` from a spectator.

- **Needs:** [[spec-14-01-lobby-rules]] (members, `ready`, `start`, `handle`), [[spec-14-02-lobby-server]] (the socket), and the look changes of [[spec-15-02-looks-in-lobby]] (a spectator keeps the look it had; it is shown in `state` as now).

## Business rules
- A spectator is a member: it counts toward the 8-member limit and appears in `state.members` in join order.
- A spectator who joined with an empty name is shown as "Spectator". Any other name is kept as sent.
- Joining as a spectator is allowed only in the room phase, like any join. A join with `spectate` true during a countdown or race is refused with `started`, as a racer's join is.
- A spectator cannot be ready. Setting `spectate` on clears the member's ready; a spectator's ready is never set by `ready`.
- A spectator cannot host. The host is always a racer and starts the race with `start`.
- When the host leaves, the racer who joined first becomes host; spectators are skipped. This replaces the rule in [[spec-14-01-lobby-rules]] that the member who joined first becomes host.
- A spectator has no idle timeout: the 20-second silence rule applies to racers only, and a spectator is never removed for silence.
- A lobby with no racers is closed at once, with `closed` reason `empty` to everyone left, spectators included. This replaces the rule that a lobby is closed only when it has no members. It applies when the last racer leaves, in the room or during a race.
- The 30-minute room timeout is unchanged and still counts only `ready`, `start` and `track` messages from members; a lobby of racers can still close by it, and spectators are sent out with it.
- `start` is allowed only when every racing member is ready and at least two members are racing. Spectators do not count toward either check. The existing refusals apply: `not_ready` when a racer is not ready, `alone` when fewer than two members are racing.
- Changing spectating is allowed only in the room phase. Once a countdown or race begins, `spectate` is ignored.
- Changing spectating does not change the track or laps and does not clear other members' ready.
- A spectator who leaves, or whose socket ends, is removed as any member is.

## Decided by the agent
- Spectators count toward the 8-member limit, since the lobby has one member list.
- `alone` now means fewer than two racing members, so a host with only spectators cannot start.
- A spectator can become a racer again in the room; a racer other than the host can spectate in the room. Both are one message.
- A spectator with an empty name is shown as "Spectator", so a spectator needs no name to join.
- A spectator cannot be host, and a lobby cannot stay open on spectators alone.

## Acceptance scenarios
- **Spectator needs no ready.** Given Ana is host, Ben is racing and ready, and Cleo spectates without ready, when Ana starts, then the race starts and `start` lists Ana and Ben only.
- **The host cannot spectate.** Given Ana is host, when she sends `spectate` with `on` true, then nothing changes and no reply is sent.
- **Host leaves to a racer.** Given Ana (host) and Ben and Cleo (racers, Cleo joined later) and Dan (spectator, joined before Cleo), when Ana leaves, then Ben becomes host.
- **Only spectators close the lobby.** Given Ana is the only racer and Cleo spectates, when Ana leaves, then the lobby closes with `closed` reason `empty` to Cleo.
- **Spectators are not dropped for silence.** Given Cleo is spectating and sends nothing for 60 seconds, when the server ticks, then Cleo stays in the lobby.
- **Not enough racers.** Given Ana is host and every other member spectates, when Ana sends `start`, then the reply is `refused` with `alone`.
- **Racers still need ready.** Given Ben is racing and not ready, when Ana starts, then the reply is `refused` with `not_ready`.
- **Spectator sees the cars.** Given Cleo spectates during a race, then Cleo receives every racer's `pos` relay.
- **Spectator cannot move.** Given Cleo is spectating during a race, when Cleo sends `pos` or `finish`, then nothing changes and no reply is sent.
- **Spectating in the countdown is ignored.** Given the countdown has begun, when Cleo sends `spectate`, then her spectating does not change.
- **Back to racing.** Given Cleo spectates, when she sends `spectate` with `on` false, then `state` shows her as racing, not ready.
- **Joins to watch.** Given Ana hosts a lobby, when Cleo joins with the code, `spectate` true and an empty name, then `state` lists her as "Spectator", spectating, not ready, and Cleo receives `state`.

## Definition of done
- [ ] Each scenario passes as a test, written first (`tests/unit/lobby.test.js`, `tests/server/live.test.js`).
- [ ] `make check` passes.
