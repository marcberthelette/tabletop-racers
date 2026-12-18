---
type: current
updated: 2026-12-18
---
# Multiplayer: the live contract

How the game and the server talk for live play: lobbies, ready, start and ghost cars racing together. The rules (who is host, when a race starts, results): [[spec-14-01-lobby-rules]], in `src/game/lobby.js`. The socket: [[spec-14-02-lobby-server]], in `server/live.js`. OpenAPI describes only the REST calls; this page is the contract of the socket.

**Built:** the rules, the server side and the lobby screens ([[spec-14-03-lobby-screens]]). The live race ([[spec-14-04-live-race]]) is not built yet: until it is, the menu's Multiplayer button shows only under `?test`, and Start ends on a "Starting..." line.

## The channel
- A WebSocket at `/api/v1/live` on the same server and port as the REST calls (through the Cloudflare Tunnel, which upgrades it). One JSON object per text frame, each with a string `type`, at most **256 bytes**; a bigger frame closes the socket (1009), binary frames and anything that is not an object with a `type` are dropped.
- **First frame:** `{ "type": "hello", "protocol": 1 }`. The server answers the same. A different number closes the socket with 4000 `update`. Nothing else is taken before the first valid `hello`, and a socket with no valid `hello` in 10 seconds closes with 4001 `handshake`.
- **Clock:** `{ "type": "time", "t": <client ms> }` is answered `{ "type": "time", "t": <the same>, "s": <server ms, whole> }`, on request only. The phone asks 3 times and takes the offset with `offsetFrom` in `src/game/lobby.js`.
- **Messages** (defined once, in [[spec-14-01-lobby-rules]]): client to server `create {name, track, laps, mode}`, `join {code, name}`, `ready {ready}`, `track {track, laps}`, `start`, `pos {x, y, h, f, n}`, `finish {steps}`, `leave`; server to client `state`, `start {at, members}`, `pos {id, x, y, h, f, n}`, `finished {id, steps}`, `results`, `refused {reason}`, `closed {reason}`. The reasons the rules use are `none, full, started, busy, bad_track, bad_laps, not_host, not_ready, alone, ignored`; the server adds `limit` (below). `closed` reasons are `idle`, `expired` and, from the server, `shutdown`.
- **A message before the first `create` or `join`, a wrong type, a repeat** is dropped and the socket stays open; only a `create`, `join` or `start` that is ignored gets a `refused`.

## Close codes
| Code | Reason | When |
| --- | --- | --- |
| 4000 | `update` | the `hello` protocol number is not 1 |
| 4001 | `handshake` | no valid `hello` in 10 seconds |
| 4002 | `origin` | the `Origin` is not in the CORS allow-list (the game's address, localhost on any port); a missing `Origin` is accepted, so this stops other websites, not scripts |
| 4003 | `busy` | 200 sockets are open, or 8 from this address |
| 4004 | `rate` | 30 failed joins from this address in 10 minutes; a new socket from it is refused for 10 minutes; PIN calls are not affected |

A closed lobby sends `closed` and then ends the socket (1000); a server that stops sends `closed` with `shutdown` and ends every socket (1001). A member silent for 20 seconds is dropped and its socket ends (1001).

## Address and limits
- The address is `CF-Connecting-IP`, grouped by `ipKeys` (IPv6 by /64). It is trusted only when `NODE_ENV=production`, which the Docker image sets: there an upgrade without it is refused with plain HTTP 400. Elsewhere the socket's own address is used, so a local run cannot forge it.
- Checks run in this order: path, `Origin`, address, lockout, socket caps, then the socket opens. Refused sockets are opened and closed with their code so a browser can read it.
- At most 200 sockets, 8 per address, **10 lobbies** at once (the rules answer `refused` with `busy`), **2 open lobbies per address**, **5 created an hour per address** (these two answered `refused` with `limit`), one lobby per connection.
- Failed joins (`none`, `full`, `started`) count against the address in a counter of their own (`createJoinGuard`, `server/abuse.js`), apart from the PIN calls. An unknown and a closed code get the same answer. Names are unverified labels.
- The numbers are in `LIVE` in `server/abuse.js`.

## Timers
The server calls the rules' `tick` each second (the 20 s silence, the finish wait, the 30 minute room timeout, the 2 hour life). A WebSocket **ping every 10 seconds** keeps a quiet room open through the tunnel; a **pong**, like any message, counts as seen for the 20 second silence (not for the room timeout).

## What the server keeps
Lobbies, positions and results live **only in memory**: nothing is written to the database or the log, and a message is never logged. The log has one line per upgrade (address, route `GET /api/v1/live`, status). A restart or a deploy loses every lobby. The server must run as **one instance**; one home address can hold one full lobby (8 sockets).

## The screens (spec 14-03)
- **Entry.** The Multiplayer button sits in the menu's action row (hidden unless `?test`). Tapping it opens the socket (`src/live.js`, address `ws`/`wss` of the Sync calls' host plus `/live`; under `?test` the `api=` override applies, to this computer only). Nothing opens on the menu or at load. Until the handshake is done the menu stays; a failure, or no answer in 8 seconds, shows "Not available right now" under the card and nothing else changes (4000 shows "Update the game", 4003 and 4004 "The server is busy").
- **Create** uses the menu's track and laps and the account's racer name ("Pick a lap track" when it is not a finished lap track). **Join** asks for the 4-letter code: the field upper-cases, keeps only the letters of the code set (no I, O or Q) and Join stays off until it holds four. A refusal says why on the Join screen: "No lobby with that code", "Lobby is full", "Race already started", "The server is busy" (`busy`, `limit`), else "Not available right now".
- **The room** shows the code large, the track and laps, a row per member in join order (name set as text, a Host mark, Ready or Not ready), Ready (members) or Start (the host), and Leave, which asks "Leave the lobby?". Start is off with "Waiting for <names>" (or "Waiting for someone to join") until the rules allow it. The host has Track and Laps steppers (the menu's lap tracks, 1 to 5 laps); any change clears everyone's ready. A track this game cannot read shows "Update the game to race this" and Ready is off. The room follows the server's `state`; nothing is guessed or stored on the phone.
- **Ends.** "The lobby closed" (a `closed` message) or "Connection lost" (the socket dropped, 4000 "Update the game", 4003 and 4004 "The server is busy", 4001 and 4002 "Not available right now") show in a panel with a Menu button, with no retry. Esc is Back (Leave in the room); a reload or leaving the page closes the socket, which the server counts as a leave.
- **Hooks for the live race.** `src/live.js` exports `connect`, `getClient`, `showRoom(state)` and `hooks.onStart`. When `start` arrives the screens hide, keep the socket and call `hooks.onStart(start, state)` if it is set; `showRoom(state)` brings the room back. `client.offset` is the clock offset (null until known, after 4 rounds of 3 samples it is told ready anyway).
- Code: `src/live.js`, `src/ui/lobby.js`, the `#lobby` section of `index.html`. Tests: `tests/unit/live.test.js`, `e2e/lobby.spec.js` (real server for two and three phones, a fake server for an unreadable track, a closed lobby and each close code).

## Code
`server/live.js` (sockets and limits), `server/abuse.js` (`LIVE`, `createJoinGuard`), `server/app.js` (the `upgrade` hook; `app.close` ends live sockets first), `src/game/lobby.js` (the rules). Tests: `tests/server/live.test.js`, `tests/unit/lobby.test.js`.
