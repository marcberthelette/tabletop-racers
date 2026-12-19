---
type: spec
status: Complete
epic: "14"
updated: 2026-12-19
---
# Spec 14-02: the live server

**Status:** Complete — 2026-12-19
**Epic:** [[epic-14]]
**Pass:** first: nothing like it is shipped.
**Deliverable:** the live server: the socket channel, its limits and timers, built on [[spec-14-01-lobby-rules]].

## Outcome
A client can open a socket to the server, create a lobby and get a code, others join with it, and the host starts a race; the server relays each member's car position to the others until the race ends. It is built on the pure rules of [[spec-14-01-lobby-rules]]: this spec is the sockets, the timers and the limits. Nothing is saved: a lobby lives only in the server's memory. No screen yet: [[spec-14-03-lobby-screens]] and [[spec-14-04-live-race]].

## Out of scope
- The lobby rules themselves ([[spec-14-01-lobby-rules]]) and any screen.
- Checking that a position is possible, putting a lobby time on a board or in best times.
- A list of open lobbies, rejoining after a drop, more than one server instance.
- Any change to the REST calls, the database or `RULES_VERSION`.

## Contract
**Provides** (to [[spec-14-03-lobby-screens]] and [[spec-14-04-live-race]]): a WebSocket at `/api/v1/live` speaking the messages of [[spec-14-01-lobby-rules]] as JSON text frames, one object per frame, at most 256 bytes. Beyond those messages:
- **First frame:** `{ type: "hello", protocol: 1 }` from the client; the server answers `{ type: "hello", protocol: 1 }`. A different number closes the socket with code 4000 and reason `update`.
- **Clock:** the client sends `{ type: "time", t }` (its milliseconds); the server answers `{ type: "time", t, s }` with the same `t` and its own whole milliseconds `s`.
- **Close codes:** 4000 `update` (protocol mismatch), 4001 `handshake` (nothing valid in 10 seconds), 4002 `origin`, 4003 `busy` (the 200-socket or 8-per-address cap was hit; the socket closes), 4004 `rate` (too many failed joins from this address).
- **Keep-alive:** a WebSocket ping frame every 10 seconds; a pong counts as seen.
- **Address and origin:** as in the rules below; no message carries either.

**Needs:** `handle`, `tick` and `seen` of [[spec-14-01-lobby-rules]] (nothing else from the game); `ws`; the CORS allow-list and `ipKeys` of the existing server; the abuse counters of `server/abuse.js`.

## Business rules
- **The channel.** `/api/v1/live` is an upgrade request on the existing server and port, with JSON text messages that each carry a `type`. `ws` (pinned) is the one new runtime package, installed in the server image ([[spec-09-03-docker]]). `server/live.js` only joins sockets to `src/game/lobby.js`: it opens sockets, reads the clock, draws random values and sets timers, and gives the rules everything as arguments.
- **A protocol number.** The first message is `hello` with the protocol number (1 for now); the server answers its own. A mismatch is answered "update the game" and the socket closes. Nothing is accepted before the first valid `hello`, then the first valid `create` or `join`, and a socket with none of them for 10 seconds is closed.
- **A socket is checked.** The upgrade is refused for an `Origin` outside the CORS allow-list. The client address is `CF-Connecting-IP`, as the REST calls take it (`ipKeys`, IPv6 grouped by /64); an upgrade without it is refused when the server runs in Docker, and falls back to the socket address outside it.
- **Limits.** At most 200 sockets open on the server, 8 per address, 10 lobbies at once (the rules answer `refused` with `busy`), 2 open lobbies per address and 5 lobbies created an hour from one address (these two the server answers itself with `refused` and `limit`), and one lobby per connection.
- **Joining is guarded.** A failed join (unknown, closed or full code, or a started race) counts against the address with its own counter in `server/abuse.js`: 30 in 10 minutes, then the socket closes with 4004 and a new socket from that address is refused for 10 minutes; PIN calls are not affected. An unknown and a closed code get the same answer, so a code cannot be searched for. Names are unverified labels: they carry no account and prove nothing.
- **Timers.** The server calls the rules' tick with the clock each second, so the finish timer, the 20-second silence, the 30-minute room timeout and the 2-hour life run from the rules' own numbers. A ping frame every 10 seconds keeps a quiet room open through the Cloudflare Tunnel; a pong, like any message, refreshes the member's last seen for the 20-second silence, and does not count for the 30-minute room timeout.
- **Relay.** Positions go to the other members in the order received, as the rules say; the relay of 8 members at 10 messages a second each takes under 50 ms a message on the owner's box.
- **Closing.** When a lobby closes, or the server stops, every member is sent "closed" and then its socket ends; a restart or deploy loses every lobby, and nothing is kept across it.
- **Nothing is stored.** No lobby, position or result is written to the database or the log. The log keeps its one line a call (address, route, status) for the upgrade, as [[spec-09-03-docker]] answer #56. A message is never logged.
- **A single instance.** The server holds lobbies in memory, so it must run as one instance; `docs/current/multiplayer.md` says so, and one home address can hold one full lobby.
- **The contract** (messages, fields, the protocol number) is written in `docs/current/multiplayer.md`, which `docs/current/server.md` links to; OpenAPI describes only the REST calls.

## Decided by the agent
- `/api/v1/live` and JSON text messages: simple to test and to read in a trace.
- A `time` reply is sent on request only; the phone asks 3 times to take its samples ([[spec-14-01-lobby-rules]]).
- The numbers (200, 8, 10, 2, 5, 30 in 10 minutes, 10 s ping, 10 s handshake) are guesses for the owner's small box: raise them with a measurement.
- The failed-join lockout is 10 minutes, matching the code's reuse delay.
- Cloudflare's free rate-limit rule is checked against long connections before publishing; if it cuts one, the answer is a rule exception, not a code change.

- From review round 3 (nothing open): `maxPayload` on `ws` is 256 bytes and the server only caps the size of a frame, the position rate (15 in a sliding second) being the rules' ([[spec-14-01-lobby-rules]]); a missing `Origin` is accepted (it stops other websites, not scripts; said in `multiplayer.md`); the order on an upgrade is Origin, address, socket cap, then 101; outside Docker `CF-Connecting-IP` is ignored so a local run cannot forge it; the per-address counters live in memory, reset at restart, decrement on every close path (error, timeout, shutdown) and release a lobby slot when it closes; the deploy stops the old container before starting the new one (two instances would split lobbies); the time reply is whole milliseconds; close codes and reasons come from one small table; the log holds only the upgrade line; tests use an injected clock and random source, so 30-minute and 2-hour cases need no wait.

- From the contract rewrite: frames are at most 256 bytes; the extra messages (`hello`, `time`) and the close codes 4000 to 4004 are listed in the contract above and are the only ones.

- From review round 1 of the contract rewrite (0 questions): the `closed` replies for a shutdown are built by the server for the members of every open lobby, since the rules have no shutdown call; the server keeps which lobbies each address owns from `state` and the `closed` list after each `handle` call; a failed-join lockout closes the socket with 4004 and a new socket from that address is refused for 10 minutes; "in Docker" means `NODE_ENV=production`, which the image sets, so `CF-Connecting-IP` is trusted only there.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | The server's first runtime package, `ws` (review round 1) | Yes, pinned: settled by [[epic-14]] owner answer #2 |
| 2 | A new live contract, `/api/v1/live`, holding lobbies in memory, with a protocol number and lobbies lost at a restart (2026-12-18) | Yes |
| 3 | Who may join: guests with unverified names, failed joins rate-limited per address (2026-12-18) | Yes |

- From the build (2026-12-18): a refused socket (origin, lockout, caps) is upgraded and then closed with its code, so a browser can read it; only a missing address in Docker gets plain HTTP 400. A socket that sends a valid `hello` is no longer on the 10 second handshake clock (a room screen may sit idle before a code is typed); a hello-only socket still counts toward the 8 per address. A member silent for 20 seconds has its socket ended (1001). A lobby counts against the address that created it until it closes. The image installs `ws` with `npm install --omit=dev --ignore-scripts --no-package-lock` from the pinned `package.json` (the game's own PixiJS comes along unused), so no lockfile or gate change was needed. The numbers live in `LIVE` (`server/abuse.js`).

## Acceptance scenarios
- **Create and join.** Given a real socket, when a client creates a lobby and a second joins by code, then both are told the members and the code.
- **Protocol.** Given a `hello` with a protocol number the server does not know, then the client is told "update the game" and the socket closes; given no valid first message for 10 seconds, then the socket closes.
- **Wrong origin.** Given an upgrade from an origin outside the allow-list, then it is refused.
- **Address.** Given no `CF-Connecting-IP` with the server in Docker, then the upgrade is refused; outside Docker, the socket address is used.
- **Guessing codes.** Given a client that makes 30 failed joins in 10 minutes, then its socket closes with 4004 and a new socket from its address is refused for 10 minutes, PIN calls still work, and an unknown and a closed code get the same answer.
- **Limits.** Given 10 open lobbies, when an 11th is created, then the answer is `refused` with `busy`; given 6 lobbies created from one address in an hour, then the 6th gets `refused` with `limit`; given 3 open lobbies from one address, then the 3rd gets `refused` with `limit`; given 201 sockets, then the 201st is refused.
- **Relay.** Given 3 members racing, when one sends a position, then the other two get it tagged with the sender and the sender gets nothing; the relay of 8 members at 10 messages a second each takes under 50 ms a message.
- **Rate.** Given a member sending 40 positions in a second, then the rules drop the excess and the socket stays open.
- **Bad messages.** Given a wrong type, a second `create`, a repeated `start` or a message before the first valid `create` or `join`, then it is dropped and the socket stays open.
- **Silent.** Given a member whose socket is silent for 20 seconds in a race, then it is removed and the others are told; a pong counts as a message.
- **Timers.** Given a lobby in the room with no `ready`, `start`, `finish` or track-change message for 30 minutes, then it closes (a test passes the clock in).
- **Shutdown.** Given open lobbies, when the server stops, then every member is sent "closed" before its socket ends.
- **Counters.** Given sockets that close by error, timeout and shutdown, and a lobby that closes, then the open-socket and open-lobby counters return to zero.
- **Nothing kept.** Given a finished lobby, when the database and log are read, then they hold no lobby, position or result, and a message is never logged.
- **Through the tunnel.** Given the Docker run, then a socket opened through the Cloudflare Tunnel's address upgrades and relays as locally.

## Definition of done
- [x] Each scenario passes (including "Through the tunnel", run by the owner) as a test, written first (`tests/server/live.test.js` with real sockets against `server/live.js`)
- [x] `ws` is pinned in `package.json`, installed in the image, and the Docker run works through the tunnel's upgrade
- [x] `docs/current/multiplayer.md` holds the live contract and `docs/current/server.md` links to it
- [x] `make check` passes

## Status notes
- 2026-12-19: the owner ran the new image with docker compose, the server and the Cloudflare Tunnel together, and confirmed that a socket works through the tunnel. The server could not be run in Docker in the container where this spec was built, so this was the one step owed.
