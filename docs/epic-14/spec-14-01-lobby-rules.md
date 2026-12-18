---
type: spec
status: Complete
epic: "14"
updated: 2026-12-18
---
# Spec 14-01: the lobby rules

**Status:** Complete — 2026-12-18
**Epic:** [[epic-14]]
**Pass:** first: nothing like it is shipped.
**Deliverable:** the pure lobby rules, in `src/game/lobby.js`, with unit tests.

## Outcome
The rules of a live lobby exist as pure code with tests: who is in, who is host, who is ready, when the host may start, how a race ends and what the results are, and how a phone turns the server's start time into its own clock. Nothing runs yet: no socket and no screen. The server ([[spec-14-02-lobby-server]]) and the screens ([[spec-14-03-lobby-screens]], [[spec-14-04-live-race]]) are built on them.

## Out of scope
- Sockets, timers, the `ws` package, origin and address checks and the server's limits: [[spec-14-02-lobby-server]].
- Screens and drawing: [[spec-14-03-lobby-screens]].
- Checking that a position is possible, boards and best times, collision, chat, a list of lobbies, a join link, rejoining after a drop.
- Any change to the REST calls, the database or `RULES_VERSION`.

## Contract
**Provides** (to [[spec-14-02-lobby-server]], which calls it, and to [[spec-14-03-lobby-screens]] and [[spec-14-04-live-race]], which use `offsetFrom` and `toLocal`):
- **State** is one object, `{ lobbies, banned }` (`lobbies` the open lobbies keyed by code; `banned` the recently closed codes with their ban end). Every function takes it and returns it; `newLobby()` returns an empty one.
- `handle(state, from, message, now, random) -> { state, replies, closed }`: one message from one sender. `from` is an opaque connection key made by the server (a socket has no member ID before its first `create` or `join`); the rules map it to a member and mint the member ID. Actions are taken only for the `from` supplied, never for an ID in a message. `replies` is a list of `{ to, message }`, `to` being a connection key, using the messages below; `closed` lists the codes closed by the message.
- `tick(state, now) -> { state, replies, closed }` and `seen(state, from, now) -> state`, as in the rules.
- `offsetFrom(samples) -> number | null` (samples of `{ sent, server, received }`; null when none is usable) and `toLocal(serverMs, offset) -> number`.
- `offsetFrom` takes samples in whole milliseconds; the offset is `server - local` taken at the middle of the sample with the shortest round trip (a tie takes the earlier sample), rounded to a whole millisecond; `toLocal(serverMs, offset)` is `serverMs - offset`.
- Constants: `PROTOCOL = 1`, `MAX_MEMBERS = 8`, `MAX_LOBBIES = 10`, `CODE_LETTERS`, `START_DELAY = 4000`.

**Needs:** `readCode` and the track check of [[spec-10-03-track-code]] (`src/game/code.js`); nothing from the server, the screens or the clock: time and random values are arguments.

Any other ignored message gets no reply and changes nothing. Messages are plain objects with a `type` and these fields (the same names in every spec). A member ID (`id`) is a random 8-character string made by the rules; `steps` are race steps (60 a second); a position's units are the ghost's ([[spec-04-01-ghost]]).

| Message | From | Fields | Meaning |
| --- | --- | --- | --- |
| `create` | client | `name`, `track` (a track code, at most 39 characters), `laps` (1 to 5), `mode` (`"laps"`) | open a lobby; the sender is host |
| `join` | client | `code` (4 letters), `name` | join a lobby in the room |
| `ready` | client | `ready` (true or false) | set the sender's ready |
| `track` | client (host only) | `track`, `laps` | change the track; clears everyone's ready |
| `start` | client (host only) | none | start the race |
| `pos` | client | `x`, `y` (hundredths of a tile), `h` (0 to 999), `f` (0 to 300), `n` (steps) | the sender's car now |
| `finish` | client | `steps` (0 to 216000) | the sender crossed the line |
| `leave` | client | none | leave the lobby |
| `state` | server | `code`, `you`, `host`, `track`, `laps`, `phase` (`"room"`, `"countdown"` or `"race"`), `members` (a list of `{ id, name, ready }` in join order) | the whole lobby; sent to every member on every change |
| `start` | server | `at` (server milliseconds), `members` (the IDs racing) | the race starts at `at` |
| `pos` | server | `id`, `x`, `y`, `h`, `f`, `n` | another member's car; never sent back to its sender |
| `finished` | server | `id`, `steps` | a member finished |
| `results` | server | `results` (a list of `{ id, name, steps }` in order, `steps` null for did not finish) | the race is over; the room follows in a `state` |
| `refused` | server | `reason` (`"none"`, `"full"`, `"started"`, `"busy"`, `"bad_track"`, `"bad_laps"`, `"not_host"`, `"not_ready"`, `"alone"`, `"ignored"`, `"limit"`) | the last `create`, `join` or `start` was refused; `"busy"` comes from the rules (10 lobbies are open), `"ignored"` for a second `create` or `join` or a repeated `start`, `"limit"` from the server alone (a per-address cap, [[spec-14-02-lobby-server]]) |
| `closed` | server | `reason` (`"empty"`, `"idle"`, `"expired"`, `"shutdown"`) | the lobby is gone |

## Business rules
- **Pure.** The rules live in `src/game/lobby.js`: state in, message in, new state and replies out. No socket, clock, `Math.random` or engine; the time and random values (lobby codes, member IDs) come in as arguments, as the other rules do. A test fails if that breaks.
- **Create.** A lobby is created with the creator's racer name, a track code ([[spec-10-03-track-code]]), a lap count and the mode. It is refused for a code that does not read as a valid lap track under the existing code and track checks, a mode that is off (A to B) or laps outside 1 to 5. The creator is host and not ready.
- **Join.** A member joins a lobby in the room with its racer name; it is refused if the lobby is full (8) or its race has started. A joiner is not ready, and gets the members, host, track code and laps.
- **Ready.** A member (host included) sets ready or not ready any time before the start. A member who leaves is just removed. A change of track or laps by the host clears everyone's ready.
- **Start.** Only the host can start, and only with at least 2 members and every member other than the host ready; otherwise it is refused. A start gives every member the same reply: the start time (4 seconds after the host's message, by the time passed in) and the member list. After the start nobody joins.
- **Positions.** A position is whole numbers in ghost units ([[spec-04-01-ghost]]: x and y in hundredths of a tile, heading in 1/1000 of a turn, fall scale in hundredths) with the sender's race time in steps. The rules say who gets it: every other member, tagged with the sender, never the sender. A position over 128 bytes, beyond 15 in any sliding second from one member (the rules own this count; the phone sends about 10), sent outside the countdown and the race (a position is accepted from the start of the countdown, so clock skew never drops the first ones), or sent after the member's finish is dropped. Each field must be a whole number in a sane range (x from -300 to the lobby track's columns times 100 plus 300, y from -300 to its rows times 100 plus 300, since a car may leave the road and fall off the table; heading 0 to 999; fall scale 0 to 300), or the position is dropped.
- **Finish.** A member's finish time counts once, only during a race, as a whole number of steps from 0 to 1 hour. Equal times are ranked by the order the messages arrived. The race ends when every member has finished or left, or 60 seconds after the first finish (by the time passed in); members who have not finished are did not finish. A race with no finish ends 1 hour after the lights, so a lobby cannot be held by members who only answer pings. The results list the finished in time order, ties by who finished first, then everyone else who started, including those who left, as did not finish. The lobby then goes back to the room: nobody is ready, the host and members stay.
- **Leaving.** A member who leaves, or whose last message is older than 20 seconds, is removed and the others are told. If the host leaves, the member who joined first becomes host. A lobby with no members is closed. A lobby in the room is closed after 30 minutes without a `ready`, `start`, `finish` or track-change message, and any lobby after 2 hours.
- **Time passes.** `tick(state, now)` applies the 20-second silence, the 60-second finish timer, the 30-minute room timeout and the 2-hour life, and `seen(state, member, now)` records that a member is alive (any message, and the server's pong). Silence is judged in the room and in a race alike. The recently closed codes (the 10-minute ban) are `banned` in the state, passed in and returned like the rest. `tick` moves a lobby from `countdown` to `race` when `at` is reached; `ready`, `track` and a repeated `start` outside the room are ignored.
- **A member leaving in the countdown.** The race still starts for those left, and a host who leaves passes the role as usual; if fewer than 2 remain before the lights, the start is cancelled and the lobby goes back to the room with nobody ready.
- **Messages are checked.** Each message is checked for type, whole numbers and size. Messages are idempotent: a repeated `ready` with the same value, `leave` or `finish` changes nothing. An unknown field is ignored; a message that is not an object, or is over the size limit, is "ignored". An invalid one, a second `create` or `join` from one member, a repeated `start`, and anything sent before the first valid `create` or `join` change nothing; the rules answer "ignored", never an error that closes anything.
- **The clock.** A client takes the server's time 3 times and keeps the offset of the reply with the shortest round trip, ignoring a reply with a negative or implausibly large (over 2 seconds) round trip; the start time is turned into the phone's clock with it. If no reply is usable the client asks again and never starts a race on a guess.
- **Names** are trimmed, stripped of control, zero-width and direction-override characters, cut to 24 characters, and a name that `readName` ([[spec-09-01-server]], `src/game/names.js`) does not accept, an empty one included, becomes "Racer": a lobby shows only racer names made from the lists, never free text. Members are told apart by their member ID, never by the name; IDs are random values passed in and re-drawn on a clash inside the lobby, and are labels, not credentials (the socket is the identity). Screens show names as text, never as HTML ([[spec-14-03-lobby-screens]]).
- **Codes.** A lobby code is 4 letters from a set without I, O and Q, drawn from random values passed in, retried a bounded number of times; it is refused again for 10 minutes after its lobby closes.

## Decided by the agent
- 8 members at most; 4 seconds from start to lights, so a slow phone is ready; the next host is the member who joined first, no vote; a failed or silent member is dropped after 20 seconds, with no rejoin in a first pass.
- 10 position messages a second per member (a ghost sample is 30 a second and the eye needs no more); the other phones draw cars 150 ms behind and smooth them ([[spec-14-04-live-race]]).
- A start is checked against the state at that moment, one message at a time; a lobby closed twice sends nothing twice; the 60-second finish timer is cleared when the race ends early or the lobby closes (it is a time passed in, so the test needs no real wait).
- The numbers (8, 10, 15, 128, 60, 20, 30, 2 hours, 1 hour of finish steps and of a race with no finish) are guesses to raise with a measurement. From review round 3 (nothing open): the reviewer's own choices above (ranges on positions and finish, ties by arrival, `tick`, `seen`, the cancelled start, idempotent messages) are decided.

- The contract's message names and fields are set here once; [[spec-14-02-lobby-server]], [[spec-14-03-lobby-screens]] and [[spec-14-04-live-race]] repeat them unchanged. A member ID is 8 random characters; `phase` is `"countdown"` between the start and the lights, so a screen can show "Starting...".

- From review round 1 of the contract rewrite (0 questions): the state is `{ lobbies, banned }`; `from` is an opaque connection key and actions use only it; `"busy"` is the rules' (10 lobbies), `"limit"` the server's, and 4003 is only for a socket cap; the rules own the per-member position rate; the clock offset is `server - local` at the middle of the shortest round trip, ties to the earlier sample; position ranges come from the lobby's track grid with a 3-tile margin; the phase flips in `tick`; results include members who left; a race with no finish ends after 1 hour; names must pass `readName`; no kick in a first pass (the 30-minute room timeout bounds a stuck member).

- From the build: `random` is a function returning a number in [0, 1) each call; a `track` message that is invalid or not from the host in the room gets no reply; the flip from countdown to race sends no message (a client knows the phase from `at`); a valid message from a member counts as seen, an invalid frame does not; any message over 256 bytes is dropped, a position over 128; `ready`, `track`, `start` and `finish` (and the end of a race) count as activity for the room timeout and a join does not; a lobby with no free code after 20 draws is busy; a member ID that cannot be drawn without a clash falls back to `z` and seven digits; results order the finished by time then by who arrived first, then everyone who started and did not finish in join order.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | How does a lobby work? | [[epic-14]] owner answer #5: create, join, everyone ready, the host starts |
| 2 | Guests (review round 1, 2026-12-18) | Yes: names are unverified labels ([[spec-14-02-lobby-server]]) |

## Acceptance scenarios
- **Create.** Given a valid lap track code, when a lobby is created, then it has a 4-letter code, the creator is host and not ready.
- **Bad track.** Given a code that is not a valid lap track, a mode that is off or laps of 9, when a lobby is created, then it is refused and no lobby exists.
- **Join.** Given an open lobby, when a second member joins, then both are told the member list and the joiner is not ready.
- **Full.** Given a lobby of 8, when a ninth joins, then it is refused and the others are not told.
- **Ready gate.** Given a host and one member not ready, when the host starts, then it is refused; when the member sets ready and the host starts, then both get one start with the same time.
- **Alone.** Given a lobby of only the host, when the host starts, then it is refused.
- **Only the host.** Given a ready member who is not the host, when it starts, then it is refused.
- **No late joins.** Given a started race, when someone joins, then it is refused.
- **Track change.** Given ready members, when the host changes the laps, then nobody is ready.
- **Relay.** Given 3 members racing, when one sends a position, then the other two get it tagged with the sender and the sender gets nothing back.
- **Rate and size.** Given a member sending 40 positions in a second, or one over 128 bytes, then the excess is dropped and the lobby is unchanged.
- **Finish order.** Given 3 racing, when two finish and the third never does, then 60 seconds after the first finish the results list two times and one did not finish, and the lobby is back in the room with nobody ready.
- **One finish.** Given a finish already counted, then a second finish, a negative time or a finish in the room changes nothing.
- **Host leaves.** Given 3 in the room, when the host leaves, then the member who joined first is host; when the last leaves, then the lobby is closed and its code is free after 10 minutes.
- **Silent.** Given a member whose last message is 20 seconds old in a race, then it is removed and the others are told.
- **Timeouts.** Given a lobby in the room with no `ready`, `start`, `finish` or track-change message for 30 minutes, or any lobby open 2 hours, then it is closed.
- **Bad messages.** Given a wrong type, a second `create`, a repeated `start`, or a message before the first valid `create` or `join`, then nothing changes.
- **Clocks.** Given phones whose clocks differ by 5 seconds and 80 ms each way, when the host starts, then every phone turns the start into its own clock and the lights start within 100 ms of each other; a reply with a negative or 3-second round trip is ignored.
- **Names.** Given a name with control characters, spaces around it, or nothing, then it is cleaned or becomes "Racer", and two members with the same name are told apart by ID.
- **Countdown.** Given a start with 2 members, when one leaves before the lights, then the start is cancelled and the host is back in the room with nobody ready; with 3 members, the race starts for the 2 left.
- **Bad values.** Given a position with a huge, negative or non-whole number, or a finish time over 1 hour of steps, then it is dropped and the lobby is unchanged.
- **Ties.** Given two equal finish times, then the one that arrived first ranks higher.
- **No usable clock.** Given 3 time replies none of which is usable, then the client asks again and does not start.
- **Pure.** A test fails if `src/game/lobby.js` reaches the browser, clock, `Math.random` or an engine.

## Definition of done
- [x] Each scenario passes as a unit test, written first (`tests/unit/lobby.test.js`)
- [x] `make check` passes
