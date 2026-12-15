---
type: spec
status: Specified
epic: "09"
updated: 2026-12-15
---
# Spec 09-01: the server, your racer name and sync

**Status:** Specified — 2026-12-13
**Epic:** [[epic-09]]
**Pass:** first

## Outcome
The game can talk to its own server. Each player has a random racer name such as "Crunchy Toaster", can change it at any time, and chooses whether their finished runs are sent (Sync), held back (Pause) or never sent (Opt out). Nothing is sent until the player turns Sync on. When the server is off, the game says so and plays as usual.

## Out of scope
The leaderboard and the cheat check ([[spec-09-02-leaderboard]]), sharing, accounts, email or passwords, free-text names, any analytics.

## Business rules
- **The server** (owner answers #3 and #9): a Node program in `server/` in this repository, run on the owner's machine with `make server` and reached through a Cloudflare Tunnel. It is deployed only by the owner: no agent, workflow or GitHub secret can start, update or reach it.
- **Not available is normal** (owner answer #4): every call can fail. The game then shows "Not available right now" where the server's answer would go, and every other part plays exactly as today.
- **A player is two things** (owner answer #5): a random ID (a UUID) made on the phone the first time the game opens, and a racer name. No email, no password, nothing else about the player.
- **Racer names** (owner answers #5, #7 and #12): an adjective and a noun (an object or an animal) from two lists kept in the repository, so a name can never be an insult or a slur. The player can swap their order ("Crunchy Toaster" or "Toaster Crunchy"). Names are unique among players; the first one is picked at random. The player can change it at any time in Settings.
- **Sync starts off** (owner answer #10): nothing is sent until the player turns it on. After the 8th finished race, a panel offers the racer name (change it or keep it) and Sync on or off. The same controls stay in Settings, so the player can turn Sync on at any time, before the panel too.
- **Three choices** (owner answers #4 and #11): **Sync**: after each finished race, the run is sent if the server is up. **Pause**: nothing is sent. **Opt out**: nothing is sent and the player's entries are deleted from the server. In every choice, runs stay on the phone as today (best times and ghosts), so when Sync is on and the server is back, everything not yet sent goes up.
- **Delete my times** (owner answer #8): Settings has a button that deletes the player's entries and ghosts from the server, and a short note saying what is kept: the racer name, times and ghosts, nothing else.
- **Nothing before Sync** (owner answer #16): the ID and the racer name are sent only once Sync is on. The name is claimed when Sync is first turned on; if it is taken, the panel shows a free one then.
- **Opt out deletes the player** (owner answer #17): Opt out deletes the player's ID, name, entries and ghosts from the server and frees the name. A player with no activity for 12 months is deleted the same way (to revisit).
- **No stored IPs** (owner answers #15 and #18): the server keeps no IP address on disk. Its logs name the ID only and are deleted after 30 days. Limits by IP are counted in memory only and reset when the server restarts.
- **Abuse limits** (owner answer #15): beyond 10 calls a minute per ID, each IP gets a cap on calls a minute and on new players a day, the database has a size cap past which new players are refused, and a free Cloudflare rate-limit rule sits in front.
- **A privacy page** (owner answer #19): one page on the site, linked from Settings and the 8th-race panel, says what is sent, where, for how long and how to delete it. No age check.
- **Code the server runs is reviewed** (owner answer #14): any pull request that changes code the server imports, `src/game/` included, is `guarded`. The server runs as its own user that can write only its database folder.
- **What crosses the network:** the ID, the racer name, and finished runs (the track as its code from [[spec-10-03-track-code]], mode, laps, time, ghost). Never saved tracks, settings or anything else.

## Decided by the agent
- The server uses Node (the version CI runs) and its built-in SQLite module, so `server/` adds no package; the game's rules in `src/game/` run on the server unchanged (09-02 needs them).
- The API is versioned under `/api/v1/` and written down in `docs/current/` as the contract: `PUT /players/<id>` (create or rename, answers the name or "taken" with a free suggestion), `DELETE /players/<id>/runs`, `POST /runs`. 09-02 adds the board calls.
- The game reaches the server at `https://api-tabletop-racers.marcberthelette.com`, a Cloudflare Tunnel hostname; the server accepts calls only from the game's address and `localhost` (CORS).
- The ID acts as the player's key: it is sent only to the server, never shown, and never appears on any board.
- A name is free when no other ID holds it; renaming frees the old one. When the chosen name is taken, the server answers with a free one and the panel shows it.
- The two lists hold about 100 adjectives and 100 nouns each, toy and kitchen themed, reviewed by the owner in the pull request.
- "After each finished race" means a finished run that is a new best for its track, mode and laps; only bests are sent, so nothing piles up.
- Unsent bests are found by comparing the phone's best times with a `synced` mark saved beside each; no separate queue.
- Each call waits at most 5 seconds; a failure is retried at the next finished race or when Settings opens, never in a loop.
- The server limits each ID to 10 calls a minute and each body to 256 KB, and answers 429 or 413 beyond that.
- Sync, the ID, the name and the `synced` marks are kept through `src/storage.js` under `tabletop-racers:` keys.
- The 8th-race panel shows once; closing it counts as keeping Sync off.
- With `?test`, the browser tests run the server locally on a free port.
- `make server` starts the server on a local port for the tunnel; `make check` runs the server's unit tests but never starts or deploys it.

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
| 18 | IPs and logs | No IPs stored; logs carry the ID only, kept 30 days; for now |
| 19 | A privacy note? | Yes: one page, linked from Settings and the 8th-race panel |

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
- **Only what is listed.** Given Sync on, when a run is sent, then the body holds only the ID, track code, mode, laps, time and ghost (browser test).
- **Limits.** Given one ID, when it makes 11 calls in a minute or sends a body over 256 KB, then the server answers 429 or 413 (unit test).

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] The API contract and how to run the server are in `docs/current/`
- [ ] The owner has reviewed the two name lists
- [ ] `make check` passes
