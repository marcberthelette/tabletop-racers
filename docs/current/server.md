---
type: current
updated: 2026-12-16
---
# Server and Sync

What the game and its server do today. The rules: [[spec-09-01-server]]. The API contract: `api/openapi.json`.

**Built so far:** the first part of spec 09-01: the server, racer names, Sync, Pause, Opt out and Delete my times. **Not built yet:** logging in with a PIN on another device (and the pepper), the privacy page, the cleanups (12 months, 7 days, 30-day logs), the server's log files, and the per-IP, new-player, database-size and per-player caps. Until they are, the server should not be opened to players. No best time is keyed by a track code until [[spec-10-03-track-code]] is built, so until then Sync claims the name and sends no run.

## In the game
- **Racer name:** the first time the game opens it makes a random player ID and a random name (an adjective and a noun from `src/game/names.js`) and keeps them on the phone under `tabletop-racers:account`. Nothing is sent until Sync is turned on.
- **Where:** Settings has a last row, Racer name, a button with the name and "Sync on", "Sync off" or "Opted out" beside it. It opens the Racer name panel: the name, two lists to pick the adjective and the noun, Swap, a joined switch of Sync, Pause and Opt out, a status line, Delete my times and a note on what is sent and kept. Back and Esc return to Settings.
- **After the 8th finished race** (test drives from the builder do not count) the same panel shows once over the finish panel, with a line asking whether to send best times. Back returns to the finish panel; closing it keeps Sync off.
- **Sync:** turning it on claims the name for the phone's ID; if the name is taken the server gives a free one, which the phone takes, and the panel says "<name> was taken: you are <new name>". Then every best time not yet sent goes up, split into calls under 256 KB. After each finished race, and when Settings opens, what is owed is sent again. A best is sent with its ghost only when the ghost is of that same time.
- **Pause** (the default) sends nothing; runs stay on the phone, and a later Sync sends every best not yet sent. A `tabletop-racers:synced:<track>:<mode>:<laps>` mark beside each best records the time the server confirmed.
- **Opt out** asks first if the server knows the player, then deletes the player on the server (ID, name, times and ghosts; the name is free again), forgets the token, takes a new ID and clears the marks; nothing is sent until Sync is turned on again.
- **Delete my times** asks first, then deletes the player's times and ghosts on the server; the marks stay, so only new bests go up after it. It is disabled until the name is claimed.
- **Rename and swap:** before the name is claimed they change it on the phone only. After, the server is asked first; a name taken by another player leaves the old one and says "<name> is taken. <free name> is free."
- **Not available right now:** when a call fails (no answer within 5 seconds, a 5xx or 429), the panel says so and the game plays as usual. A failed Opt out or Delete my times is remembered on the phone and retried until the server confirms it (a 404 or 401 counts as done).
- **Logged out:** a token the server no longer accepts is dropped; the phone shows Sync off and "Logged out on this phone: Sync is off".
- **The address** is fixed at build: `https://api-tabletop-racers.marcberthelette.com/api/v1`. Under `?test`, `api=http://localhost:<port>` (or 127.0.0.1) points the game at a local server; any other address is ignored.

## The server
- Node 24 with its built-in SQLite (`node:sqlite`), no package: `server/main.js` starts it, `server/app.js` answers the calls, `server/db.js` holds the tables (players, token hashes, runs) and the format version. An older server refuses a newer database.
- It listens on 127.0.0.1 only, port 8787 (`PORT` changes it), and is reached through the Cloudflare Tunnel. CORS allows the game's address and localhost on any port; CORS is not a security boundary: the token is.
- **Calls:** `PUT /api/v1/players/<id>` claims a name (201 with a token) or renames with the token; a name held by another player in either order answers 409 with a free one. `POST /api/v1/runs` keeps one entry per player, track fingerprint, mode and laps, the faster kept. `DELETE /api/v1/players/<id>/runs` and `DELETE /api/v1/players/<id>` (Opt out) need the token. A malformed call gets 400, a call without the player's token 401, an unknown player 404.
- **Tokens** are 32 random bytes; the database keeps only their SHA-256, at most 10 per player.
- **Limits:** 10 calls a minute per player ID (429), counted in memory only; bodies over 256 KB get 413. Nothing stores an IP address.
- Code the server runs (`server/` and `src/game/`) is `guarded` (owner answer #14). `.github/guard.py` does not flag those paths yet (it is a template file, changed in the template), so the agent labels such pull requests itself.

## Running it (the owner)
1. Install Node 24 on the machine; `make server` stops with a message on an older one.
2. Create a user for the server that can write only its data folder; start it as that user. `make server` never uses sudo.
3. The data folder defaults to `~/tabletop-racers-data` of that user (`TABLETOP_RACERS_DATA` changes it); it is made with mode 700, with the database in `db/players.sqlite`. Keep it outside the repository: `git clean -fdx` or a fresh clone must never be where it lives.
4. Clone the repository and run `make server` from it. Only one copy may run: a second stops because the port is in use.
5. Point the Cloudflare Tunnel's hostname `api-tabletop-racers.marcberthelette.com` at `http://127.0.0.1:8787`, run `cloudflared` without request logs (whether it logs IPs by default is unconfirmed), and add Cloudflare's free rate-limit rule in front.
6. A backup must use SQLite's backup or `VACUUM INTO`, never a plain file copy, because the database is in WAL mode.

Another local user on the machine could reach 127.0.0.1 directly; accepted (spec 09-01).
