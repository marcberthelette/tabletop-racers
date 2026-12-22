---
type: current
updated: 2026-12-18
---
# Multiplayer: the live contract

How the game and the server talk for live play: lobbies, ready, start and ghost cars racing together. The rules (who is host, when a race starts, results): [[spec-14-01-lobby-rules]], in `src/game/lobby.js`. The socket: [[spec-14-02-lobby-server]], in `server/live.js`. OpenAPI describes only the REST calls; this page is the contract of the socket.

**Built:** the rules, the server side, the lobby screens ([[spec-14-03-lobby-screens]]) and the live race ([[spec-14-04-live-race]]). The menu's Multiplayer button shows for every player.

## The channel
- A WebSocket at `/api/v1/live` on the same server and port as the REST calls (through the Cloudflare Tunnel, which upgrades it). One JSON object per text frame, each with a string `type`, at most **256 bytes**; a bigger frame closes the socket (1009), binary frames and anything that is not an object with a `type` are dropped.
- **First frame:** `{ "type": "hello", "protocol": 1 }`. The server answers the same. A different number closes the socket with 4000 `update`. Nothing else is taken before the first valid `hello`, and a socket with no valid `hello` in 10 seconds closes with 4001 `handshake`.
- **Clock:** `{ "type": "time", "t": <client ms> }` is answered `{ "type": "time", "t": <the same>, "s": <server ms, whole> }`, on request only. The phone asks 3 times and takes the offset with `offsetFrom` in `src/game/lobby.js`.
- **Messages** (defined once, in [[spec-14-01-lobby-rules]]): client to server `create {name, track, laps, mode, look}`, `join {code, name, look, spectate}`, `spectate {on}`, `ready {ready}`, `track {track, laps}`, `start`, `pos {x, y, h, f, n}`, `finish {steps}`, `leave`, `suggest {track, laps}`, `accept {id}`, `decline {id}`; to one member only: `suggested {result}` and `suggestion {id, name, track, laps}`; server to client `state`, `start {at, members}`, `pos {id, x, y, h, f, n}`, `finished {id, steps}`, `results`, `refused {reason}`, `closed {reason}`. The reasons the rules use are `none, full, started, busy, bad_track, bad_laps, not_host, not_ready, alone, ignored`; the server adds `limit` (below). `closed` reasons are `empty`, `idle`, `expired` and, from the server, `shutdown`.
- **Looks** ([[spec-15-02-looks-in-lobby]]): `look` is `{primary, secondary, pattern}` in the words of [[look]]; missing or invalid reads as red, white, single. Each `state.members` item carries the `look` the lobby gave. No two cars in a lobby look the same (same body colour and pattern, and the same second colour unless the pattern is none): a joiner whose look is taken gets the next free second colour, else the next pattern, and a taken plain car gets a stripe. Members never change once in; a left member's look is free again, and no account is changed. `PROTOCOL` stays 1.
- **Map suggestions** ([[spec-15-05-map-suggestions-backend]]): a member who is not the host sends `suggest {track, laps}` in the room. Only the host gets `suggestion {id, name, track, laps}` (all four null: none is pending) and answers `accept {id}` or `decline {id}`; only the suggester gets `suggested {result}`: `pending`, `accepted`, `declined` or `replaced`. One is pending at a time and a new one replaces it under a new `id`. Accept does what the host's `track` does. It ends when its maker leaves, the race starts or the lobby closes, and passes to a new host unless they made it. One is taken from a member each 2 seconds. `state` does not carry it, and `PROTOCOL` stays 1. No screen sends these yet.
- **Spectators** ([[spec-15-08-spectators-backend]]): `spectate {on}` in the room makes a member a spectator (their ready is cleared) or a racer again; `join` with `spectate: true` joins as one, with any or no name ("Spectator", and "Racer" once racing). The host cannot spectate. Each `state.members` item carries `spectating`. A spectator counts toward the 8, needs no ready and is not counted for `start` (`alone` means fewer than two racers); `start` and `results` list racers only. They receive every `pos` and `finished`; their own `ready`, `pos` and `finish` are dropped. A new host is the first racer, a race and a countdown look at racers only, and a lobby with no racer left closes with `empty`. A spectator is dropped after 2 minutes with no message and no pong. `PROTOCOL` stays 1. No screen sends these yet.
- **A message before the first `create` or `join`, a wrong type, a repeat** is dropped and the socket stays open; only a `create`, `join` or `start` that is ignored gets a `refused`.

## Close codes
| Code | Reason | When |
| --- | --- | --- |
| 4000 | `update` | the `hello` protocol number is not 1 |
| 4001 | `handshake` | no valid `hello` in 10 seconds |
| 4002 | `origin` | the `Origin` is not in the CORS allow-list (the game's address, localhost on any port); a missing `Origin` is accepted, so this stops other websites, not scripts |
| 4003 | `busy` | 200 sockets are open, or 8 from this address |
| 4004 | `rate` | 30 failed joins from this address in 10 minutes; a new socket from it is refused for 10 minutes; PIN calls are not affected |

A closed lobby sends `closed` and then ends the socket (1000); a server that stops sends `closed` with `shutdown` and ends every socket (1001). A racer silent for 20 seconds (a spectator for 2 minutes) is dropped and its socket ends (1001).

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
- **Entry.** The Multiplayer button sits in the menu's action row, for every player. Tapping it opens the socket (`src/live.js`, address `ws`/`wss` of the Sync calls' host plus `/live`; under `?test` the `api=` override applies, to this computer only). Nothing opens on the menu or at load. Until the handshake is done the menu stays; a failure, or no answer in 8 seconds, shows "Not available right now" under the card and nothing else changes (4000 shows "Update the game", 4003 and 4004 "The server is busy").
- **Create** uses the menu's track and laps and the account's racer name ("Pick a lap track" when it is not a finished lap track). **Join** asks for the 4-letter code: the field upper-cases, keeps only the letters of the code set (no I, O or Q) and Join stays off until it holds four. A refusal says why on the Join screen: "No lobby with that code", "Lobby is full", "Race already started", "The server is busy" (`busy`, `limit`), else "Not available right now".
- **The room** shows the code large, the track and laps, a row per member in join order (name set as text, a Host mark, Ready or Not ready), Ready (members) or Start (the host), and Leave, which asks "Leave the lobby?". Start is off with "Waiting for <names>" (or "Waiting for someone to join") until the rules allow it. The host has Track and Laps steppers (the menu's lap tracks, 1 to 5 laps); any change clears everyone's ready. A track this game cannot read shows "Update the game to race this" and Ready is off. The room follows the server's `state`; nothing is guessed or stored on the phone.
- **Ends.** "The lobby closed" (a `closed` message) or "Connection lost" (the socket dropped, 4000 "Update the game", 4003 and 4004 "The server is busy", 4001 and 4002 "Not available right now") show in a panel with a Menu button, with no retry. Esc is Back (Leave in the room); a reload or leaving the page closes the socket, which the server counts as a leave.
- **Hooks for the live race.** `src/live.js` exports `connect`, `getClient`, `showRoom(state)` and `hooks.onStart`. When `start` arrives the screens hide, keep the socket and call `hooks.onStart(start, state)`, which the live race fills in; with none set the room shows "Starting...". `showRoom(state)` brings the room back. `client.offset` is the clock offset (null until known, after 4 rounds of 3 samples it is told ready anyway).
- Code: `src/live.js`, `src/ui/lobby.js`, the `#lobby` section of `index.html`. Tests: `tests/unit/live.test.js`, `e2e/lobby.spec.js` (real server for two and three phones, a fake server for an unreadable track, a closed lobby and each close code).

## The live race (spec 14-04)
- **The start.** `start.at` is when the lights go out. The lights begin 3 seconds earlier on the phone's clock (`lightsAt`, with `client.offset`); a phone that hears the start after that time starts its lights then, and the race still starts with them. A `start` that comes while the offset is not known makes the client measure again (`client.retime()`) and waits; a second `start` once a race is on does nothing. The race is the solo race on the lobby's track and laps (no ghost, no best time).
- **Positions.** About every 100 ms the phone sends `pos` (ghost units: hundredths of a tile, thousandths of a turn, fall scale in hundredths, the race time in steps) from the start of the countdown until it finishes or leaves. The other cars are see-through (60%) toy cars in the next free colour by join order, the player's own car shape, with the racer name over each (PixiJS text, 24 characters at most). A car is drawn 150 ms behind the time its messages reached the phone, between the two points around it, never past the last one; it is dimmed on its first message and after 2 seconds of silence, and gone when it leaves. Rules and numbers: `src/game/liverace.js`; drawing: `src/render/scene.js`.
- **The HUD** adds the place among those still racing beside the lap ("Lap 1/3 · 2 / 4").
- **The menu.** The pause button and Esc (one toggle) show the pause panel titled "Race is live" in the accent colour: the race and the other cars keep moving, the player's car gets no input while it is open, there is no Restart and no Leaderboard button. Settings returns to the panel. Menu asks "Leave the race?" and tells the server.
- **The finish.** The player's time is sent when they cross the line (the server trusts it: no board, best time or ghost is touched). The finish panel shows the time and "Waiting for others" until the server's `results`; then place, name and time for those who finished, "Did not finish" for the rest, the player's row marked, and Back to lobby (the room with the newest `state`, nobody ready) and Menu. Nothing is stored on the phone and no best time, try, Sync call or 8th-race count is made.
- **Endings.** "The lobby closed" or "Connection lost" (with the close code's own line) show in the lobby's panel with a Menu button, once, with no retry.
- Code: `src/live-race.js`, `src/game/liverace.js`, `src/render/scene.js`, `src/main.js`. Tests: `tests/unit/liverace.test.js`, `e2e/live-race.spec.js`.

## Code
`server/live.js` (sockets and limits), `server/abuse.js` (`LIVE`, `createJoinGuard`), `server/app.js` (the `upgrade` hook; `app.close` ends live sockets first), `src/game/lobby.js` (the rules). Tests: `tests/server/live.test.js`, `tests/unit/lobby.test.js`.
