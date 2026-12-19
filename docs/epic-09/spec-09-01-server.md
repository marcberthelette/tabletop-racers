---
type: spec
status: Complete
epic: "09"
updated: 2026-12-19
---
# Spec 09-01: the server, your racer name and sync

**Status:** Complete — 2026-12-19
**Epic:** [[epic-09]]
**Deliverable:** the game's server and the account: `server/` (SQLite, racer names, PINs, sign-in and the Sync choice) and the phone side in `src/sync.js` and `src/storage.js`.
**Pass:** first

## Outcome
The game can talk to its own server. Each player has a random racer name such as "Crunchy Toaster", can change it at any time, and chooses whether their finished runs are sent (Sync), held back (Pause) or never sent (Opt out). Nothing is sent until the player turns Sync on. When the server is off, the game says so and plays as usual.

## Out of scope
The leaderboard and the cheat check ([[spec-09-02-leaderboard]]), sharing and publishing tracks, email, passwords other than the PIN, recovering a forgotten PIN (owner answer #23), changing the PIN (owner answer #30), handling deletion requests sent to the game's email address (owner answer #31), backups (owner answer #32), starting the server on its own after a reboot (owner answer #33), free-text names, any analytics.

## Contract
**Provides:** the REST calls under `/api/v1`: `PUT` and `DELETE /players/{id}`, `DELETE /players/{id}/token`, `DELETE /players/{id}/runs`, `POST /login` and `GET /version`; the account in `src/storage.js` (`createAccount`, with the choices `sync`, `pause` and `optout`, and `isGuest`); and `src/game/pin.js`. Nothing is sent until the player turns Sync on.

**Needs:** [[spec-02-06-go-live]] for the address and [[spec-08-01-version]] for the version the server reports. Written after the build, from the code as shipped; the exact calls are in `api/openapi.json`.

## Business rules
- **The server** (owner answers #3 and #9): a Node program in `server/` in this repository, run on the owner's machine with `make server` and reached through a Cloudflare Tunnel. It is deployed only by the owner: no agent, workflow or GitHub secret can start, update or reach it.
- **Not available is normal** (owner answer #4): every call can fail. The game then shows "Not available right now" where the server's answer would go, and every other part plays exactly as today.
- **A player is two things** (owner answer #5): a random ID (a UUID) made on the phone the first time the game opens, and a racer name. No email, no password, nothing else about the player.
- **Racer names** (owner answers #5, #7 and #12): an adjective and a noun (an object or an animal) from two lists kept in the repository, so a name can never be an insult or a slur. The player can swap their order ("Crunchy Toaster" or "Toaster Crunchy"). Names are unique among players; the first one is picked at random. The player can change it at any time in Settings.
- **The racer name is the username** (owner answer #20): two words, a noun and an adjective from the lists, in either order, as above.
- **Log in with a PIN** (owner answers #20 to #22): when Sync is first turned on, the player picks a 6-digit PIN with their name. On another device, Settings has Log in: the racer name (picked from the lists) and the PIN. Logged in, that device sends as the same player. The server keeps the PIN only as a slow hash (scrypt, built into Node), never as typed. 5 wrong PINs lock that name for 15 minutes, counted per name, whatever the IP. A forgotten PIN cannot be recovered (owner answer #23).
- **Tracks are sent as a fingerprint** (owner answer #4): a run names its track by a SHA-256 hash of its code from [[spec-10-03-track-code]], never the code. The same track gives the same fingerprint on every phone, and the server is not sent the track itself. Publishing a track (a later spec) sends the code, and the server checks it against the fingerprint.
- **A token on every write** (owner answer #24): the server issues a token at claim and at login; every write carries it. The server keeps tokens only hashed; log out and Opt out revoke them (there is no PIN change for now, owner answer #30). Logs may then name the ID, which is no key.
- **Stronger PIN limits** (owner answer #26): each new lock on a name lasts longer than the last (15 minutes, then 1 hour, then 24 hours), and the whole server allows a capped number of failed logins an hour. A lock blocks new logins only, never devices already logged in.
- **A pepper** (owner answer #27): PIN hashes also use a secret file on the owner's machine, made on the first `make server`, in the server's data folder outside the repo (owner answer #37), never copied by a backup. Losing it breaks every PIN, with no recovery.
- **Backups** are not built in this spec (owner answer #32). Any backup the owner keeps follows owner answer #28: 30 days at most, said on the privacy page.
- **A contact for deletion** (owner answer #29): the privacy page gives an email address made just for the game, not the owner's own. Making it is an owner step.
- **Sync starts off** (owner answer #10): nothing is sent until the player turns it on. After the 8th finished race, a panel offers the racer name (change it or keep it) and Sync on or off. The same controls stay in Settings, so the player can turn Sync on at any time, before the panel too.
- **Three choices** (owner answers #4 and #11): **Sync**: after each finished race, the run is sent if the server is up. **Pause**: nothing is sent. **Opt out**: nothing is sent and the player's entries are deleted from the server. In every choice, runs stay on the phone as today (best times and ghosts), so when Sync is on and the server is back, everything not yet sent goes up.
- **Delete my times** (owner answer #8): Settings has a button that deletes the player's entries and ghosts from the server, and a short note saying what is kept: the the ID, the racer name, the PIN and token hashes, times and ghosts, and that logs keep the ID 30 days.
- **Nothing before Sync** (owner answer #16): the ID and the racer name are sent only once Sync is on. The name is claimed when Sync is first turned on; if it is taken, the panel shows a free one then.
- **Opt out deletes the player** (owner answer #17): Opt out deletes the player's ID, name, entries and ghosts from the server and frees the name. A player with no activity for 12 months is deleted the same way (to revisit). A player who claimed a name but sent no run within 7 days is deleted the same way, freeing the name (owner answer #34).
- **No stored IPs** (owner answers #15 and #18; the log part is replaced by [[spec-09-03-docker]] owner answer #56: the log now holds the address and the ID, on standard output): the server keeps no IP address on disk. Its logs name the ID only and are deleted after 30 days. Limits by IP are counted in memory only and reset when the server restarts.
- **Abuse limits** (owner answer #15): beyond 10 calls a minute per ID, each IP gets a cap on calls a minute and on new players a day, the database has a size cap past which new players are refused, and a free Cloudflare rate-limit rule sits in front.
- **A privacy page** (owner answer #19): one page on the site, linked from Settings and the 8th-race panel, says what is sent, where, for how long and how to delete it. No age check. It names the role "the developer" and the game's email address as responsible, never the owner's name, and says the data is held in Ontario, Canada (owner answer #35), where federal privacy law (PIPEDA) applies to it (unconfirmed). Both web addresses keep the owner's domain, so they show the owner's name; the page does not repeat it (owner answer #36). It also covers players elsewhere, such as the EU (GDPR) and Quebec (Law 25), whether or not those laws apply (unconfirmed): consent is turning Sync on, the rights are deletion and Opt out, the contact is the game's email, and the traffic passes through Cloudflare, a US company (owner answer #38). The owner reviews its text, and the name lists, in this spec's pull request. It says the game is not aimed at children under 13, and that a parent can use Opt out or the game's email to delete a child's data; there is no age check (owner answer #39). This line is revisited when weapons come to the game.
- **Code the server runs is reviewed** (owner answer #14): any pull request that changes code the server imports, `src/game/` included, is `guarded`. The server runs as its own user that can write only its database folder. The owner creates that user and starts the server by hand for now (owner answer #33), following steps in `docs/current/`; `make server` never uses sudo.
- **What crosses the network:** the ID, the racer name, and finished runs (the track's fingerprint, mode, laps, time, ghost), and at login the name and PIN. Never saved tracks, settings or anything else.

## Decided by the agent
- **Log files** are capped in size per day, so a flood cannot fill the disk within 30 days. (Replaced by [[spec-09-03-docker]] answer #56: no files; Docker's capped log.)
- **Name locks** are counted in SQLite, so a restart does not reset them; the server-wide hourly cap and per-IP counts stay in memory.
- **PIN hashes:** scrypt with a salt per PIN plus the pepper, its parameters stored with each hash so they can be raised later.
- **The token is the proof:** a rename or an Opt out needs only the token, not the PIN. After Opt out, a run batch still on its way gets 401 and stops.
- **Accepted:** another local user on the owner's machine could reach 127.0.0.1 and fake `CF-Connecting-IP`; `docs/current/` says so, and says a backup must use SQLite's backup or `VACUUM INTO`, not a plain copy, because of WAL mode.
- **Built after spec 10-03** ([[spec-10-03-track-code]]): no track code exists in `src/` yet.
- **The fingerprint** hashes the code with its format version, so a later code format gives new fingerprints on purpose.
- **The data folder** defaults to a path in the server user's home, overridable by one environment variable. The pepper file is created only if it does not exist, so two first runs cannot write two peppers.
- **Logs** hold the ID, the route and the status only: never a PIN, token or request body. "Activity" for the 12-month deletion is any call carrying the player's token.
- **After "Delete my times"** the `synced` marks stay, so Sync does not send the deleted times again; only new bests go.
- **More caps:** about 2 MB per player on top of the 500 MB database cap; new players counted per IPv6 /48, and at most about 200 new players a day server-wide; about 5 renames a day per player; at most 4 scrypt hashes at once, the rest queued; at most 10 tokens per player, the oldest dropped past that. A locked name also blocks the claim retry. Whether Cloudflare's free rule counts IPv6 by address or by /64 is unconfirmed.
- **Logs:** the server writes its own daily log files in the data folder, deletes them after 30 days and prints nothing per request. (Replaced by [[spec-09-03-docker]] answer #56: a line a call on standard output.)
- **Database version:** the database records its format version; an older server refuses to start on a newer one.
- **Split batches:** each part marks its runs as sent only once the server confirms; a failed part is retried later. Two tabs claiming at once: the last write to storage wins and the other tab picks it up from the storage event.
- **The API contract** is `api/openapi.json`, created by this spec (nothing in the repo checks it for breaking changes yet); `docs/current/` links to it.
- **The guard:** `server/` and `src/game/` belong in the paths of `.github/guard.py` (owner answer #14), but that file is copied from the project template and `make check` refuses an edit here, so the owner adds them in the template; until then the agent labels such pull requests `guarded` itself.
- **Write caps:** each player holds at most the built-in tracks plus 50 saved tracks × modes × laps (A-009). Past the 500 MB cap every new write is refused, not only new players, and the screen says so with its own message.
- **Ghosts** have a strict format and a size limit well under 256 KB; anything else gets 400, since 09-02 shows them to other players.
- **IPv6** addresses are counted by their /64 for per-IP limits.
- **Retries end:** an Opt out or "Delete my times" retry that gets 404, or 401 for a revoked token, counts as done. A device whose token was revoked elsewhere drops it and shows itself logged out, with Sync off. A claim that gets 401 when the phone no longer has the PIN (the phone never stores it) starts again with a new ID; the old one falls to the 7-day cleanup.
- **Tokens** are 32 random bytes; the phone keeps the token itself through `src/storage.js` (it must send it), and the server keeps only its SHA-256.
- **Timing:** an unknown name still runs a dummy scrypt, so its answer takes as long as a wrong PIN; once the server-wide failure cap is hit, logins are refused before scrypt runs.
- **Cleanups** (12 months, 7 days, 30-day logs) run when the server starts and then hourly.
- **What is kept** is said accurately in the note and the privacy page: the ID, the name, the PIN hash, token hashes, entries and ghosts; logs keep the ID 30 days after Opt out. A small track might be found from its fingerprint by trying every code (unconfirmed), so the page does not promise it cannot.
- **Accepted for a first release:** one person on many IPv6 /48 ranges can use up the 200 new players a day; before 09-02's cheat check a fake run keeps a squatted name past the 7-day cleanup (09-02 keeps fake runs off the boards); anyone can lock a name's new logins for up to 24 hours, and 100 bad logins an hour block every new login; neither touches devices already logged in.
- **Server-wide failed-login cap:** 100 failures an hour, then new logins are refused until the hour ends; devices already logged in keep working. A name's growing lock goes back to 15 minutes after a successful login or 7 days with no failure.
- **Weak PINs** (000000, 123456, one digit repeated, straight runs) are refused when the PIN is set. An unknown name and a wrong PIN get the same answer, and both count toward the caps.
- **IDs:** `PUT /players/<id>` on an existing ID without its token gets 401. A claim retried after a lost reply, with the same ID and PIN, gets a new token instead of "taken", and counts toward the lock. A login retried gets a new token. Tokens never expire on their own; they end at log out, Opt out or the 12-month deletion.
- **Big backlog:** the batch sent when Sync turns on is split into calls under 256 KB.
- **Lost pepper:** if the pepper file is missing and the database holds PINs, the server refuses to start rather than make a new one.
- **One server:** `docs/current/` says only one copy runs per tunnel, warns that `git clean -fdx` or a fresh clone deletes the database, and says to run `cloudflared` without request logs (whether it logs IPs by default is unconfirmed).
- **Owner steps, not questions:** making the game's email address, setting up the tunnel and the free rate-limit rule, installing Node 24, creating the server's user.
- **Behind the tunnel:** the server listens only on 127.0.0.1 and takes the IP from Cloudflare's `CF-Connecting-IP` header, which is safe because nothing else can reach it.
- **Abuse numbers:** 60 calls a minute and 5 new players a day per IP; a 500 MB database cap; easy to change.
- **`make server` twice:** the second stops because the port is in use; SQLite runs in WAL mode with one writer. `make server` checks for Node 24, the version CI runs (built-in SQLite without a flag, unconfirmed).
- **Opt out, then Sync again:** the phone makes a new ID; a pending delete retry targets only the old ID.
- **Two logins** give two tokens; both work and each logs out on its own.
- **Logging in on a device with its own player:** that player is left alone and falls under the 12-month deletion; the screen says so.
- **The privacy page** says Cloudflare sees every request, IPs and the PIN in transit included, since its tunnel opens the encrypted connection.
- **Every run sends a fingerprint,** built-in tracks included, so there is one way to name a track; 09-02 knows the built-in tracks' fingerprints. The fingerprint is the SHA-256 of the code, in URL-safe base64.
- **Logged in:** the server answers a login with the player's ID and a token the phone keeps; calls carry the token. Logging out on a device forgets them there only. The phone's own unsent bests are sent after login, the faster kept; times on the server are not copied back to the phone.
- **Sending twice changes nothing:** `POST /runs` keeps one entry per player, track, mode and laps and keeps the faster time. When Sync turns on, unsent bests go up in one batched call.
- **A failed Opt out or "Delete my times"** is remembered on the phone and retried until the server confirms it.
- **Malformed calls** get 400: a bad ID, token, mode, laps, time, ghost or fingerprint.
- **Names:** uniqueness is a unique index in SQLite, so two players asking for one name at once get one each (the second a free suggestion); a name belongs to one player in both word orders; a name freed by a rename can be taken at once.
- **The address is fixed at build;** `?test` can point only to `localhost`.
- **The 8th-race panel flag** is saved on the phone; two open tabs may both show it once.
- **A send waits at most 5 seconds** (an abort timer); a failed send leaves the `synced` mark unset.
- **The data folder** (owner answer #37) is one folder outside the repo, owned by the server's user (mode 700): the database and logs in one subfolder, the pepper (mode 600) beside it; a backup copies only the database; `docs/current/` gives the steps. CORS is not a security boundary, and `docs/current/` says so.
- **Checks:** adding `server/` to lint, types and unit tests changes the check configuration, so it is in this spec's `guarded` pull request. Node's built-in SQLite may print an experimental warning (unconfirmed); accepted.
- The server uses Node (the version CI runs) and its built-in SQLite module, so `server/` adds no package; the game's rules in `src/game/` run on the server unchanged (09-02 needs them).
- The API is versioned under `/api/v1/` and written down in `docs/current/` as the contract: `PUT /players/<id>` (create or rename, answers the name or "taken" with a free suggestion), `POST /login`, `DELETE /players/<id>` (Opt out), `DELETE /players/<id>/runs`, `POST /runs`. 09-02 adds the board calls.
- The game reaches the server at `https://api-tabletop-racers.marcberthelette.com`, a Cloudflare Tunnel hostname; the server accepts calls only from the game's address and `localhost` (CORS).
- The ID is only a label: it is sent only to the server, never shown, and never appears on any board. What proves a call is the player's is the token (owner answer #24).
- A name is free when no other ID holds it; renaming frees the old one. When the chosen name is taken, the server answers with a free one and the panel shows it.
- The two lists aim for about 300 words each (prefixes and suffixes; nouns), toy and kitchen themed, reviewed by the owner in the pull request. A word later removed from a list leaves names already taken valid.
- "After each finished race" means a finished run that is a new best for its track, mode and laps; only bests are sent, so nothing piles up.
- Unsent bests are found by comparing the phone's best times with a `synced` mark saved beside each; no separate queue.
- Each call waits at most 5 seconds; a failure is retried at the next finished race or when Settings opens, never in a loop.
- The server limits each ID to 10 calls a minute and each body to 256 KB, and answers 429 or 413 beyond that.
- Sync, the ID, the name and the `synced` marks are kept through `src/storage.js` under `tabletop-racers:` keys.
- The 8th-race panel shows once; closing it counts as keeping Sync off.
- With `?test`, the browser tests run the server locally on a free port.
- `make server` starts the server on a local port for the tunnel; `make check` runs the server's unit tests but never starts or deploys it.

- **Built in parts** (owner, in the session, 2026-12-16): the first pull request holds the server, racer names, Sync, Pause, Opt out and Delete my times; PIN login, lockouts and the pepper, then the privacy page, cleanups, logs and the remaining caps, follow. It was built before spec 10-03: the game sends only bests keyed by a track code, so until 10-03 lands Sync claims the name and sends no run.
- **The Racer name panel:** Settings gets a last row with the name and "Sync on", "Sync off" or "Opted out"; it opens one panel (name, Swap, Sync / Pause / Opt out, a status line, Delete my times, the note) that is also the 8th-race panel, with an intro line. Pause is the "off" choice and the default.
- **Picking a name:** two native lists (adjective, noun) and a Swap button; a change applies at once. Before the claim it is the phone's only; after, a name taken by another player keeps the old and says which free one the server offered.
- **A taken name at claim** is replaced by the server's free suggestion at once, and the panel says so.
- **Opt out and Delete my times ask first** ("Opt out?", "Delete your times and ghosts from the server?"), since both delete server data; Opt out asks only once a name is claimed.
- **A token refused on a run** (401 or 404) logs the phone out with Sync off, as a revoked token does.
- **Laps:** the server takes 1 to 9 laps (1 for A to B), so a later laps choice up to 9 needs no server change. A run with no ghost (over 10 minutes) is kept with `ghost: null`.
- **IDs** are made with `crypto.getRandomValues`, and a phone on a plain http address (`make start WIFI=1`) cannot hash a fingerprint, so it sends no run there and says "Not available right now".
- **Part 2, the PIN** (2026-12-16): tapping Sync before the name is claimed shows a PIN field and Start Sync; Sync stays off until a strong PIN is picked, refused on the phone with a line saying why. The PIN stays in memory only until its claim succeeds, so after a reload the field shows again. The PIN rules live in `src/game/pin.js`, shared by the game and the server.
- **Log in** shows only while no name is claimed on this phone; a phone with its own claimed player logs out first, and the log out's question says its times stay on the server (this is how "that player is left alone" reads). The name is picked from the two lists, order ignored; the messages are "Wrong name or PIN", "Too many wrong PINs: try again later" and "Logged in as <name>".
- **Log out** is `DELETE /players/<id>/token`, revoking the token the call carries; the phone takes a new ID and a new random name, Sync off, the marks kept, and retries the call like a delete until the server confirms.
- **Answers:** a locked name gets 423 and the server-wide failure cap 503 (the game says "Not available right now" for it). The pepper is mixed in by HMAC-SHA-256 of the PIN before scrypt (N 16384, r 8, p 1, scrypt's interactive cost); the unknown-name dummy hash is waited for outside the 4-hash limit.
- **Database format 2** adds the PIN column and the locks table; a format 1 database is moved up at start, its players kept with no PIN, so they cannot log in elsewhere.
- **Part 3** (2026-12-16): cleanups, logs, caps and the privacy page, all as the rules above say. Choices made: an address's new players count only once the player is made, so a taken name or a bad claim never uses up the five; a rename counts only when it succeeds; the log folder is `logs/` beside `db/`, a day's file stops at 10 MB with one "log full" line, and a call's log line is the time, the ID (when the route has one), the route with the ID as `:id` and the status; the database size is the SQLite page count times the page size, checked on each write; a player's bytes are each ghost plus 100 for the row, and the row limit is (built-in tracks + 50) × 10, so every mode and lap count of each track fits; refusals are 429 (a limit), 503 "full today" (200 new players), 507 "database full" and 413 "player full". The phone says "The server is full right now" for a 507 and "Not available right now" for the others.
- **The in-memory test server** (the browser tests' port 4174) takes limits from `TABLETOP_RACERS_LIMITS`, which only an in-memory server reads, because every test plays from one address; the real server ignores it.
- **The privacy page** is `public/privacy.html`, linked as Privacy on the Racer name screen (what Settings opens, and the 8th-race panel). It has a marked blank where the game's email address goes until the owner makes it. It says PIPEDA applies "as far as the developer knows" (unconfirmed, as the spec says) and does not promise a track cannot be found from its fingerprint.
- **The browser tests** run the server on port 4174 with its database in memory (`TABLETOP_RACERS_DATA=:memory:`), and save bests under made-up track codes until spec 10-03 writes real ones.

## Answered by the owner (2026-12-13)
| # | Question | Answer |
| --- | --- | --- |
| 3 | Where the server runs | The owner's Unix machine through a Cloudflare Tunnel |
| 4 | Cost and limits | Free; "Not available right now" is assumed and normal. Players can Sync, Pause or Opt out |
| 5 | Who is a player | A UUID and a racer name: an object or animal and an adjective, unique, random at first, changeable any time; a panel after about the 8th race |
| 7 | Rude names | Impossible by design: names come only from the two lists |
| 8 | Player data | Settings shows the name, a "Delete my times" button and a note on what is kept |
| 9 | Deploying | The owner clones the repo on the machine and runs `make server`; nothing in GitHub |
| 10 | Sync at first | Off. The 8th-race panel asks for the name and Sync on or off; Settings can turn it on any time |
| 11 | The three choices | Sync sends after each race; Pause sends nothing but keeps runs on the phone; Opt out sends nothing and deletes entries. Runs always stay on the phone, so all unsent times go up when the server is back |
| 12 | Name order | The player can swap adjective and noun |
| 13 | The address: two levels below the domain may need a paid certificate (2026-12-15) | `api-tabletop-racers.marcberthelette.com` |
| 14 | Agent-merged changes to code the server runs? | Guarded |
| 15 | Limits beyond the per-ID one | Yes: per IP in memory only, caps on new players and database size, Cloudflare's free rule in front |
| 16 | Anything sent before Sync is on? | No: the name is claimed when Sync turns on |
| 17 | Can a player be fully deleted? | Yes: Opt out deletes the player and frees the name; inactive players are deleted after 12 months, to revisit |
| 18 | IPs and logs | No IPs stored; logs carry the ID only, kept 30 days; for now (replaced 2026-12-17 by 09-03 answer #56) |
| 19 | A privacy note? | Yes: one page, linked from Settings and the 8th-race panel |
| 4 | What names a track when its time is sent? | A fingerprint of its code, whatever is most effective; not the name, which is unique only on one phone |
| 20 | Logging in: is the username the racer name? | Yes: two words, a noun and a prefix or suffix; log in with the name and a PIN on another device |
| 21 | The PIN | 6 digits, kept only as a slow hash |
| 22 | Guessing a PIN | 5 wrong tries lock the name for 15 minutes |
| 23 | A forgotten PIN | Nothing for now |
| 24 | What proves a call is the player's? | A server-issued token on every write, kept hashed, revoked by log out, PIN change and Opt out; the ID is a label (no PIN change for now: #30) |
| 25 | Hash the ID in logs? | Not needed: with the token as key, logs can name the ID |
| 26 | Stronger PIN limits? | Yes: locks grow longer each round, plus a server-wide cap on failed logins an hour |
| 27 | A pepper for PIN hashes? | Yes: a secret file on the owner's machine, made on the first `make server`, outside the repo and backups |
| 28 | How long are backups kept? | 30 days at most; the privacy page says so |
| 30 | Changing the PIN | Not supported for now |
| 31 | Proof for a deletion asked by email | Out of scope for this spec |
| 32 | Where backups go and what makes them | Out of scope for this spec |
| 33 | Who creates the server's user and keeps it running | The owner, by hand for now |
| 34 | Delete a claimed name with no run sooner than 12 months? | Yes: after 7 days with no run |
| 35 | Who the privacy page names as responsible, and where | "The developer" and the game's email; Ontario, Canada |
| 36 | Both addresses contain the owner's name: keep them? | Yes, keep the domain |
| 39 | An age check? | No age check; the privacy page says the game is not aimed at children under 13 and how a parent deletes a child's data; revisit when weapons are added |
| 38 | Privacy page beyond Ontario? (2026-12-15) | Yes: EU and Quebec basics, and that Cloudflare, a US company, carries the traffic |
| 37 | Where the data and the pepper go | One folder outside the repo, owned by the server's user: database and logs in a subfolder, the pepper beside it |
| 29 | Contact for deletion | An email address made just for the game |

Design review: 7 rounds (2026-12-13 and 2026-12-15); the owner ended it with no question open.

## Acceptance scenarios
- **Nothing sent at first.** Given a new player, when they finish 7 races, then no call reaches the server (browser test).
- **The 8th-race panel.** Given a new player, when they finish the 8th race, then a panel shows their random name and Sync on or off; choosing on sends their bests (browser test).
- **Names from the lists.** Given the server, when a name not made of one adjective and one noun from the lists is sent, then it is refused (unit test).
- **Unique names.** Given a name already held, when another player picks it, then the server answers with a free one and the panel shows it (unit test and browser test).
- **Swap the order.** Given "Crunchy Toaster", when the player swaps it, then their name is "Toaster Crunchy" (browser test).
- **Pause keeps runs.** Given Pause, when the player finishes races and later turns Sync on, then every unsent best is sent (browser test).
- **Server off.** Given Sync on and the server unreachable, when a race finishes, then the game plays as usual, Settings says "Not available right now", and the run is sent once the server answers (browser test).
- **Opt out.** Given entries on the server, when the player opts out, then their ID, name, entries and ghosts are deleted, the name is free, and nothing more is sent (browser test).
- **Delete my times.** Given entries on the server, when "Delete my times" is pressed, then the server holds none for that ID (unit test).
- **Log in on another device.** Given a player with Sync on and a PIN, when they log in on a second phone with their racer name and PIN, then a run there is saved on the server under the same player (browser test).
- **Locked after 5 wrong PINs.** Given a racer name, when 5 wrong PINs are tried, then a 6th try, even with the right PIN, is refused for 15 minutes (unit test).
- **PIN never kept.** Given a player who set a PIN, when the database is read, then it holds a scrypt hash and not the PIN (unit test).
- **Same track, same fingerprint.** Given the same layout saved on two phones under different names, when a run is sent from each, then both are under one fingerprint, and the body holds no track code (unit test).
- **Only what is listed.** Given Sync on, when a run is sent, then the body holds only the ID, track fingerprint, mode, laps, time and ghost, and no track code (browser test).
- **Limits.** Given one ID, when it makes 11 calls in a minute or sends a body over 256 KB, then the server answers 429 or 413 (unit test).

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] The API contract and how to run the server are in `docs/current/`
- [x] The owner has reviewed the two name lists
- [x] `make check` passes

## Status notes
- 2026-12-19: the game's email address is `contact@marcberthelette.com`, set on the privacy page (`contact-address`). The test that the page never names the owner now allows that one address, since owner answer #36 keeps the domain.
- 2026-12-19: the owner dropped owner answer #14 (code the server runs is `guarded` by path): the server runs as a non-root user in a read-only container with only its data folder writable, so a change there is judged case by case like any other, and labelled `guarded` only when it meets the agent rules (authentication, secrets, personal data, the API contract, money, the guardrails). `.github/guard.py` stays as the template has it. The business rule and the guard note above describe the earlier rule.
