---
type: spec
status: Specified
epic: "13"
updated: 2026-12-18
---
# Spec 13-01: the lobby rules and the live server

**Status:** Specified — 2026-12-17
**Epic:** [[epic-13]]
**Pass:** first: nothing like it is shipped.

## Outcome
The server can hold lobbies. A client can create one and get a code, others join with the code, members say they are ready, and the host starts the race. The server then fixes one start time for everyone and relays each member's car position to the others until the race ends. Nothing is saved: a lobby exists only while it is in the server's memory. No screen yet: that is [[spec-13-02-lobby-screens]].

## Out of scope
- Any screen or drawing of other cars ([[spec-13-02-lobby-screens]]).
- Checking that a position is possible (speed, off-table jumps) and putting a lobby time on a board or in best times.
- Collision, chat, a list of open lobbies, a join link, rejoining after a drop.
- Any change to the REST calls, the database or `RULES_VERSION`.

## Business rules
- **Protocol.** Given a client sending `hello` with a protocol number the server does not know, then it is told "update the game" and the socket closes.
- **Guessing codes.** Given a client that tries 30 failed joins in 10 minutes, then further joins from its address are refused for 10 minutes (PIN calls are not affected: the join counter is its own), and an unknown and a closed code get the same answer.
- **Wrong origin.** Given an upgrade from an origin outside the allow-list, then it is refused.
- **Bad and repeated messages.** Given a message with a wrong type, a second `create`, a repeated `start`, a position after the member's finish or a negative finish time, then it is dropped, the socket stays open and the lobby is unchanged; given a socket that sends nothing valid for 10 seconds, then it is closed.
- **Shutdown.** Given open lobbies, when the server stops, then every member is sent "closed" before its socket ends.
- **Rules are pure.** The lobby's rules (who is in, who is ready, who is host, what a message does to the lobby) live in `src/game/lobby.js` with no socket, clock, `Math.random` or engine: time and random values come in as arguments, as the other rules do. `server/lobby.js` only connects sockets to it.
- **Create.** A client creates a lobby with its racer name, a track code ([[spec-10-03-track-code]]), a lap count and the mode. The server accepts a code that reads as a valid lap track under the existing code and track checks, and answers a 4-letter lobby code. A bad code, a mode that is off (A to B) or a lap count outside 1 to 5 is refused.
- **Join.** A client joins with the lobby code and its racer name. A full lobby (8), an unknown code, or a lobby whose race has started answers a refusal. A joiner is not ready, and gets the lobby's members, host, track code and laps.
- **Ready.** A member (host included) sets ready or not ready at any time before the start. A joiner or a change of track resets nobody else; a member who leaves is just removed.
- **Start.** Only the host can start. The server refuses unless there are at least 2 members and every member other than the host is ready. On start it answers every member the same start: the server's start time, 4 seconds after it hears the start, and the member list. The race starts at that time on each phone (see the clock rule).
- **The clock.** Each client asks the server for its time 3 times when it joins and keeps the offset of the reply with the shortest round trip; the start time is turned into the phone's own clock with it. Test: with simulated clocks 5 seconds apart and 80 ms each way, the lights start within 100 ms of each other.
- **Positions.** During the race a member sends its car's position about 10 times a second as whole numbers, in the same units as a ghost sample ([[spec-04-01-ghost]]: x and y in hundredths of a tile, heading in 1/1000 of a turn, fall scale in hundredths) with its own race time in steps. The server relays it to every other member, tagged with the sender, in the order received. A message over 128 bytes, or from a member beyond 20 a second, is dropped; the connection is not closed for it.
- **Finish.** A member sends its finish time when it crosses the line. The server tells everyone and keeps the order. The race ends when every member has finished or left, or 60 seconds after the first finish, whichever comes first; members who have not finished are listed as did not finish. The server then sends the results and the lobby goes back to the room: nobody is ready, the host and the members stay.
- **Leaving.** A member who leaves, or whose connection is silent for 20 seconds, is removed and the others are told. If it was the host, the member who joined first becomes host. A lobby with no members is closed at once. A lobby sitting in the room for 30 minutes without a message closes. Closing sends the remaining members a "closed" and then ends their connection.
- **Limits.** At most 10 lobbies at once (more answers "the server is busy"), one lobby per connection, at most 5 lobbies created an hour from one address (the existing abuse code counts it), and at most 8 connections open per address.
- **A protocol number.** The first message on a socket is `hello` with the protocol number (1 for now); the server answers its own. A mismatch is answered "update the game" and the socket closes. A restart or deploy of the server closes every lobby (sent "closed"); nothing is kept across it.
- **Joining is guarded.** A failed join (unknown, closed or full code, or a started race) counts as an abuse hit against the address, as a failed PIN does, and an unknown and a closed code get the same answer, so a code cannot be searched for. Names are unverified labels: they carry no account and prove nothing.
- **A socket is checked.** The upgrade is refused for an `Origin` outside the CORS allow-list, and the client address is `CF-Connecting-IP` as elsewhere (an upgrade without it is refused when the server runs in Docker). At most 200 sockets are open on the server, 2 lobbies per address, and a lobby lives at most 2 hours; only `ready`, `start`, `finish` and track changes count as activity for the 30-minute room timeout.
- **A message is checked.** Nothing is accepted before the socket's first valid `create` or `join` (a 10-second handshake timeout closes it). Every field of every message is checked for type, whole numbers and size, and an invalid message is dropped without closing. A second `create` or `join` on one socket, a repeated `start`, and a position after the member's finish are ignored. A finish counts once, only during a race, as a non-negative whole number.
- **Nothing is stored.** No lobby, position or result is written to the database or the log; the log keeps its one line a call (address, route, status) for the connection, as [[spec-09-03-docker]] answer #56. A message is never logged.
- **Names** are shown as sent (the racer name, at most 24 characters, no control characters); two members with the same name are told apart by their member ID, never by the name.

## Decided by the agent
- A lobby code is 4 letters from a set with no I, O or Q (so no lookalikes), unique among open lobbies, and refused again for 10 minutes after its lobby closes.
- 8 members at most, 10 lobbies at most: the owner's box is small. Measured, not guessed: raise them with a number.
- 10 position messages a second per member, because a ghost sample is 30 a second and a phone cannot show more than the eye needs; the other phones draw the cars 150 ms behind and move them smoothly between two messages.
- The start is 4 seconds after the host taps, so a slow phone has time to show the lights; the lights themselves run as today.
- The first member to join after the host is the next host; no vote.
- Failed or silent connections are dropped after 20 seconds; no rejoin in a first pass.
- The live channel is `/api/v1/live`, an upgrade request on the existing server and port, JSON text messages with a `type`. The contract is written in `docs/current/multiplayer.md` (OpenAPI describes only the REST calls).
- `ws` is added to `dependencies` and installed in the server image ([[spec-09-03-docker]]); the Cloudflare Tunnel passes the upgrade as it is, and a ping every 25 seconds keeps a quiet room open.
- The server accepts guests; a guest's random racer name is shown like any other.
- From review round 1 (the owner took the reviewer's recommendations for all three questions): the origin check, the 200-socket and 2-lobbies-per-address caps, the 2-hour lobby life, the handshake timeout, ignoring repeated or late messages, checking every field, the address from `CF-Connecting-IP`, reusing the existing track-code check, a WebSocket ping frame as the keep-alive, and a clean "closed" on shutdown are decided as written in the business rules.
- From review round 2 (nothing open): the failed-join limit is 30 in 10 minutes with a 10-minute lockout and its own counter in `server/abuse.js`; the address comes from the existing `ipKeys` (IPv6 /64 grouping) and falls back to the socket address outside Docker; the server runs as a single instance (no coordination, said in `docs/current/multiplayer.md`) and one home address can hold one full lobby; a lobby code is drawn at random with a bounded retry and "busy" when none is free; a start is checked against the state at that moment, one message at a time; the 60-second finish timer is cleared when the race ends early or the lobby closes; a time reply with a negative or implausibly large round trip is ignored; closing a lobby twice sends nothing twice; a name is trimmed, stripped of control characters and defaults to "Racer"; member IDs are random values passed in as arguments.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | The server's first runtime package, `ws` (review round 1) | Yes, pinned: settled by [[epic-13]] owner answer #2 |
| 2 | A new live contract, `/api/v1/live`, holding lobbies in memory, with a protocol number and lobbies lost at a restart (round 1, 2026-12-18) | Yes |
| 3 | Who may join: guests with unverified names, failed joins rate-limited per address (round 1, 2026-12-18) | Yes |

## Acceptance scenarios
- **Create.** Given a valid lap track code, when a client creates a lobby, then it gets a 4-letter code and is host and not ready.
- **Bad track.** Given a code that is not a valid lap track, or laps of 9, when a client creates a lobby, then it is refused and no lobby exists.
- **Join.** Given an open lobby, when a second client joins by code, then both are told the member list and the joiner is not ready.
- **Full.** Given a lobby of 8, when a ninth joins, then it is refused and the others are not told.
- **Ready gate.** Given a host and one member not ready, when the host starts, then it is refused; when the member sets ready and the host starts, then both get one start with the same time.
- **Alone.** Given a lobby of only the host, when the host starts, then it is refused.
- **Only the host.** Given a ready member who is not the host, when it sends start, then it is refused.
- **No late joins.** Given a started race, when a client joins, then it is refused.
- **Clocks.** Given phones whose clocks differ by 5 seconds, when the host starts, then every phone turns the start into its own clock and starts within 100 ms of the others.
- **Relay.** Given 3 members racing, when one sends a position, then the other two get it tagged with the sender and the sender gets nothing back; and the relay of 8 members at 10 messages a second each takes under 50 ms a message.
- **Rate.** Given a member sending 40 positions in a second, then the excess is dropped and the connection stays open.
- **Finish order.** Given 3 racing, when two finish and the third never does, then 60 seconds after the first finish the results list two times and one did not finish, and the lobby is back in the room with nobody ready.
- **Host leaves.** Given 3 in the room, when the host leaves, then the member who joined first is told they are host; when the last leaves, then the lobby code is free.
- **Silent.** Given a member sending nothing for 20 seconds in a race, then it is removed and the others are told.
- **Limits.** Given 10 open lobbies, when an 11th is created, then the answer is "busy"; given 6 lobbies created from one address in an hour, then the 6th is refused.
- **Nothing kept.** Given a finished lobby, when the server's database and log are read, then they hold no lobby, position or result.
- **Rules are pure.** A test fails if `src/game/lobby.js` reaches the browser, clock, `Math.random` or an engine.

## Definition of done
- [ ] Each scenario passes as a test, written first (`tests/unit/lobby.test.js` for the rules, `tests/server/lobby.test.js` with real sockets for the rest)
- [ ] `docs/current/multiplayer.md` holds the live contract, and `docs/current/server.md` links to it
- [ ] `ws` is pinned in `package.json`, installed in the image, and the Docker run works through the tunnel's upgrade
- [ ] `make check` passes
