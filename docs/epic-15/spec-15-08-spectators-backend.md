---
type: spec
status: Specified
epic: "15"
updated: 2026-12-21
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

Ignored (no reply, nothing changes): `spectate` outside the room, from the host, or with `on` missing or not a boolean; `ready`, `pos` or `finish` from a spectator.

- **Needs:** [[spec-14-01-lobby-rules]] (members, `ready`, `start`, `handle`), [[spec-14-02-lobby-server]] (the socket), and the look changes of [[spec-15-02-looks-in-lobby]] (a spectator keeps the look it had; it is shown in `state` as now).

## Business rules
- A spectator is a member: it counts toward the 8-member limit and appears in `state.members` in join order.
- A spectator's name follows the racer-name rule of [[spec-14-01-lobby-rules]] (`readName`). A name that fails it, or an empty one, shows as "Spectator" while spectating and "Racer" once racing.
- Joining as a spectator is allowed only in the room phase, like any join. A join with `spectate` true during a countdown or race is refused with `started`, as a racer's join is.
- A spectator cannot be ready. Setting `spectate` on clears the member's ready; a spectator's ready is never set by `ready`.
- A spectator cannot host. The host is always a racer and starts the race with `start`.
- When the host leaves, the racer who joined first becomes host; spectators are skipped. This replaces the rule in [[spec-14-01-lobby-rules]] that the member who joined first becomes host.
- The 20-second silence rule applies to racers only. A spectator who only watches stays; one with no message and no ping reply for 2 minutes has a dead connection and is removed.
- A lobby with no racers is closed at once, with `closed` reason `empty` to everyone left, spectators included. This replaces the rule that a lobby is closed only when it has no members. It applies when the last racer leaves, in the room or during a race.
- The 30-minute room timeout is unchanged and `spectate` does not count towards it; a lobby of racers can still close by it, and spectators are sent out with it.
- A race ends when every racer has finished or left: spectators are not waited for. A countdown is cancelled when fewer than two racers remain.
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
- `PROTOCOL` stays `1` (as for the other new messages); a host on an old tab sees Start greyed out by a spectator until reloading.
- Repeating `spectate` with the same value does nothing: Ready is kept and no `state` is sent.
- Spectating stays on after results, and a spectator holds a look like any member.
- A missing or non-boolean `join.spectate` means false; a missing `name` means empty.
- The room timer keeps counting `finish` and the race's end, as shipped.
- A spectator can `suggest`, and a pending suggestion survives a switch.
- [[multiplayer]] in `docs/current/` gets the `closed` reason `empty`, which the shipped server does not send yet.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | May a spectator's name be free text? | No: racer-list names only; anything else shows "Spectator". |
| 2 | Is a spectator whose connection has died ever removed? | Yes, after 2 silent minutes. This changes the earlier "no idle timeout". |
| 3 | What is a nameless spectator called after tapping Race? | "Racer". |

## Acceptance scenarios
- **Spectator needs no ready.** Given Ana is host, Ben is racing and ready, and Cleo spectates without ready, when Ana starts, then the race starts and `start` lists Ana and Ben only.
- **The host cannot spectate.** Given Ana is host, when she sends `spectate` with `on` true, then nothing changes and no reply is sent.
- **Host leaves to a racer.** Given Ana (host) and Ben and Cleo (racers, Cleo joined later) and Dan (spectator, joined before Cleo), when Ana leaves, then Ben becomes host.
- **Only spectators close the lobby.** Given Ana is the only racer and Cleo spectates, when Ana leaves, then the lobby closes with `closed` reason `empty` to Cleo.
- **Watching in silence.** Given Cleo is spectating and sends nothing for 60 seconds while her connection answers pings, when the server ticks, then Cleo stays in the lobby.
- **Not enough racers.** Given Ana is host and every other member spectates, when Ana sends `start`, then the reply is `refused` with `alone`.
- **Racers still need ready.** Given Ben is racing and not ready, when Ana starts, then the reply is `refused` with `not_ready`.
- **Spectator sees the cars.** Given Cleo spectates during a race, then Cleo receives every racer's `pos` relay.
- **Spectator cannot move.** Given Cleo is spectating during a race, when Cleo sends `pos` or `finish`, then nothing changes and no reply is sent.
- **Spectating in the countdown is ignored.** Given the countdown has begun, when Cleo sends `spectate`, then her spectating does not change.
- **Back to racing.** Given Cleo spectates, when she sends `spectate` with `on` false, then `state` shows her as racing, not ready.
- **Joins to watch.** Given Ana hosts a lobby, when Cleo joins with the code, `spectate` true and an empty name, then `state` lists her as "Spectator", spectating, not ready, and Cleo receives `state`.
- **A dead spectator is removed.** Given Cleo spectates and neither a message nor a ping reply arrives from her for 2 minutes, when the server ticks, then she is removed.
- **Not a racer name.** Given a join with `spectate` true and the name "hello there", then `state` lists the member as "Spectator".
- **Nameless and racing.** Given a nameless spectator, when they send `spectate` with `on` false, then `state` lists them as "Racer".
- **The race ends with the racers.** Given Cleo spectates, when every racer has finished, then `results` are sent at once.

## Definition of done
- [ ] Each scenario passes as a test, written first (`tests/unit/lobby.test.js`, `tests/server/live.test.js`).
- [ ] `make check` passes.
