---
type: current
updated: 2026-12-16
---
# Server and Sync

What the game and its server do today. The rules: [[spec-09-01-server]]. The API contract: `api/openapi.json`.

**Built so far:** the first two parts of spec 09-01: the server, racer names, Sync, Pause, Opt out and Delete my times; then the PIN, logging in and out on another device, the name locks and the pepper. **Not built yet:** the privacy page, the cleanups (12 months, 7 days, 30-day logs), the server's log files, and the per-IP, new-player, database-size and per-player caps. Until they are, the server should not be opened to players. Best times are keyed by track code ([[spec-10-03-track-code]]), and each run names its track by the fingerprint of that code.

## In the game
- **Racer name:** the first time the game opens it makes a random player ID and a random name (an adjective and a noun from `src/game/names.js`) and keeps them on the phone under `tabletop-racers:account`. Nothing is sent until Sync is turned on.
- **Where:** Settings has a last row, Racer name, a button with the name and "Sync on", "Sync off" or "Opted out" beside it. It opens the Racer name panel: the name, two lists to pick the adjective and the noun, Swap, a joined switch of Sync, Pause and Opt out, the PIN field when Sync first starts, a status line, Log in or Log out, Delete my times and a note on what is sent and kept. Back and Esc return to Settings.
- **After the 8th finished race** (test drives from the builder do not count) the same panel shows once over the finish panel, with a line asking whether to send best times. Back returns to the finish panel; closing it keeps Sync off.
- **The PIN:** tapping Sync before the name is claimed shows a field: "Pick a 6-digit PIN" and Start Sync. A PIN that is not 6 digits, or one digit repeated or a straight run (123456, 987654), is refused on the phone with a line saying why; Sync stays off until a PIN is picked. The PIN is never written to the phone: it stays in memory only until the claim succeeds, so a claim the server could not take is retried while the page is open, and after a reload Sync shows the field again.
- **Sync:** once the PIN is picked, Sync claims the name for the phone's ID with it; if the name is taken the server gives a free one, which the phone takes, and the panel says "<name> was taken: you are <new name>". Then every best time not yet sent goes up, split into calls under 256 KB. After each finished race, and when Settings opens, what is owed is sent again. A best is sent with its ghost only when the ghost is of that same time.
- **Pause** (the default) sends nothing; runs stay on the phone, and a later Sync sends every best not yet sent. A `tabletop-racers:synced:<track>:<mode>:<laps>` mark beside each best records the time the server confirmed.
- **Opt out** asks first if the server knows the player, then deletes the player on the server (ID, name, times and ghosts; the name is free again), forgets the token, takes a new ID and clears the marks; nothing is sent until Sync is turned on again.
- **Delete my times** asks first, then deletes the player's times and ghosts on the server; the marks stay, so only new bests go up after it. It is disabled until the name is claimed.
- **Rename and swap:** before the name is claimed they change it on the phone only. After, the server is asked first; a name taken by another player leaves the old one and says "<name> is taken. <free name> is free."
- **Not available right now:** when a call fails (no answer within 5 seconds, a 5xx or 429), the panel says so and the game plays as usual. A failed Opt out or Delete my times is remembered on the phone and retried until the server confirms it (a 404 or 401 counts as done).
- **Log in:** while the name is not claimed on this phone, the panel has Log in: two lists for the name's adjective and noun (the order does not matter), the PIN and Log in. It says "Wrong name or PIN" (the same for an unknown name), "Too many wrong PINs: try again later" when the name is locked, or "Logged in as <name>". Logged in, the phone takes that player's ID, name and a token of its own, with Sync on, and sends its own unsent bests; times on the server are not copied back to the phone.
- **Log out** (shown while the name is claimed) asks first, then revokes this phone's token on the server, takes a new ID and a new random name, and turns Sync off; other devices of the player keep working. The marks stay. A log out the server did not hear is retried like a delete.
- **Logged out:** a token the server no longer accepts is dropped; the phone shows Sync off and "Logged out on this phone: Sync is off".
- **The address** is fixed at build: `https://api-tabletop-racers.marcberthelette.com/api/v1`. Under `?test`, `api=http://localhost:<port>` (or 127.0.0.1) points the game at a local server; any other address is ignored.

## The server
- Node 24 with its built-in SQLite (`node:sqlite`), no package: `server/main.js` starts it, `server/app.js` answers the calls, `server/db.js` holds the tables (players with their PIN hashes, token hashes, runs, name locks) and the format version, now 2: a format 1 database gains the PIN column when the server starts, its players with no PIN (they cannot log in elsewhere). An older server refuses a newer database.
- It listens on 127.0.0.1 only, port 8787 (`PORT` changes it), and is reached through the Cloudflare Tunnel. CORS allows the game's address and localhost on any port; CORS is not a security boundary: the token is.
- **Calls:** `PUT /api/v1/players/<id>` claims a name with a PIN (201 with a token), renames with the token, or, without a token, claims again with the same PIN after a lost reply (200 with a new token); a name held by another player in either order answers 409 with a free one. `POST /api/v1/runs` keeps one entry per player, track fingerprint, mode and laps, the faster kept. `POST /api/v1/login` takes the name (either order) and PIN and answers the player's ID, name and a new token. `DELETE /api/v1/players/<id>/token` logs that device out, `DELETE /api/v1/players/<id>/runs` and `DELETE /api/v1/players/<id>` (Opt out) need the token. A malformed call gets 400, a call without the player's token 401, an unknown player 404.
- **Tokens** are 32 random bytes; the database keeps only their SHA-256, at most 10 per player. They never expire on their own: they end at log out, Opt out or the 12-month deletion (not built yet).
- **PINs** are kept only as scrypt (N 16384, r 8, p 1) of the PIN mixed with the pepper by HMAC-SHA-256, with a salt per PIN; the parameters are stored with each hash, so they can be raised later. At most 4 hashes run at once, the rest wait. An unknown name is checked against a dummy hash, so it answers as slowly as a wrong PIN.
- **Locks:** 5 wrong PINs for a name (an unknown name too) lock its new logins and claims again for 15 minutes (423); each next lock lasts 1 hour, then 24 hours. A success, or 7 days with no failure, starts again at 15 minutes. Locks are kept in the database, so a restart does not reset them. After 100 failed logins in an hour, server-wide and counted in memory, every new login gets 503 before scrypt runs, until the hour ends. Neither ever stops a device already logged in.
- **The pepper** is a 32-byte secret file, `pepper` in the data folder beside the `db/` subfolder (mode 600), made on the first start and never written over. If it is missing while the database holds PINs, the server refuses to start: a new one would break every PIN. Losing it breaks every PIN with no recovery, so keep a copy somewhere safe, apart from any database backup.
- **Limits:** 10 calls a minute per player ID (429), counted in memory only; bodies over 256 KB get 413. Nothing stores an IP address.
- Code the server runs (`server/` and `src/game/`) is `guarded` (owner answer #14). `.github/guard.py` does not flag those paths yet (it is a template file, changed in the template), so the agent labels such pull requests itself.

## Running it (the owner)
1. Install Node 24 on the machine; `make server` stops with a message on an older one.
2. Create a user for the server that can write only its data folder; start it as that user. `make server` never uses sudo.
3. The data folder defaults to `~/tabletop-racers-data` of that user (`TABLETOP_RACERS_DATA` changes it); it is made with mode 700, with the database in `db/players.sqlite`. Keep it outside the repository: `git clean -fdx` or a fresh clone must never be where it lives.
4. Clone the repository and run `make server` from it. Only one copy may run: a second stops because the port is in use.
5. Point the Cloudflare Tunnel's hostname `api-tabletop-racers.marcberthelette.com` at `http://127.0.0.1:8787`, run `cloudflared` without request logs (whether it logs IPs by default is unconfirmed), and add Cloudflare's free rate-limit rule in front.
6. A backup must use SQLite's backup or `VACUUM INTO`, never a plain file copy, because the database is in WAL mode. A backup copies only `db/`, never the pepper.
7. Keep a copy of the `pepper` file apart from the machine (it is not in the repository); if it is lost, every PIN stops working and players must make new ones.

Another local user on the machine could reach 127.0.0.1 directly; accepted (spec 09-01).
