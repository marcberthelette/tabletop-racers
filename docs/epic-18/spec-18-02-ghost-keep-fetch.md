---
type: spec
status: Complete
epic: "18"
updated: 2026-12-22
---
# Spec 18-02: the phone keeps more ghosts and, with Sync on, brings them up to date

**Status:** Complete — 2026-12-22
**Epic:** [[epic-18]]
**Pass:** later: changes the shipped ghosts
**Deliverable:** frontend: the ghost limit and eviction in `src/storage.js`, the check and download in `src/sync.js`, its use when a track is chosen, and the privacy page.

## Outcome
A player keeps far more ghosts on the phone. With Sync on, the phone is a cache of the server's ghosts: choosing a track gets its latest ghost if the phone lacks it.

## Out of scope
Downloading ghosts for tracks the player has not chosen, anything asked of the server with Sync off, ghosts in the builder's test drive or a live race, a message about eviction, moving storage to IndexedDB.

## Contract
**Needs:** [[spec-18-01-own-ghost-backend]] gives `GET /api/v1/players/<id>/ghosts/<fingerprint>/<laps>?have=<steps>` with the player's token: 200 `{ time, ghost, at }`, 204 (the phone's is up to date), 400, 401, 404 `no ghost` or `no player`, 405, 429.

**Provides:** None.

## Business rules
- **Space** (owner answers #2 and #7): all ghosts together are kept to 3,000,000 characters, counted as today. A new or downloaded ghost is saved first; then the ghosts raced longest ago are deleted until the total is under it, never the one just saved. The total may be over it for that moment.
- **Tracks and best times come first** ([[spec-04-01-ghost]], owner answer #4): when the browser refuses any write for lack of space, ghosts raced longest ago are deleted and the write is tried again.
- **Sync off** (a guest, or Pause): nothing is asked of the server; the phone's own ghosts are all there is.
- **When to check, with Sync on:** every time the player selects a track and laps, with the ghost not Off, once the choice has stayed for 1 second. Going back to a track checks it again. The phone asks with `have` set to its ghost's time, or without it when it has none. It never fetches for tracks not chosen.
- **A refused login** (401, or 404 `no player`) logs the phone out, as the other calls do.
- **What comes back:** 204, 404 `no ghost`, 400, 405 or 429 changes nothing. A 200 is saved as the player's ghost there, unless the phone holds a faster one by then.
- **The message:** when a download takes more than half a second, a small "Downloading latest ghost..." shows until it ends. Nothing shows for an answer within half a second, whatever it is; a check still waiting then shows it, since the phone cannot yet know that the answer will be 204.
- **The race never waits** (owner answer #3): Race works at once. A ghost that arrives before "Go" is drawn in that race; a later one from the next race on that track.
- A check that fails or cannot be read changes nothing; the phone's ghost is raced.
- The privacy page says that with Sync on the phone downloads the player's own ghosts.
- A race with a ghost keeps 60 frames per second on a mid-range phone, as today.

## Decided by the agent
- "3 MB" is 3,000,000 characters of ghost entries, the same count as today's "1 MB".
- "Chosen" means: the menu's track or laps settled (a slider let go, the choice shown at load), and a row tapped in Find a track.
- The message sits on the menu's message line, and over the race if the player has already started.
- A download is not needed to raise the phone's best time: the best time shown stays as today.

- Sync on means a token and Sync chosen, as for every other call.
- A 200 is checked as a leaderboard ghost is; a null `at` is saved without a place; an entry written by a newer version is never overwritten.
- A downloaded ghost counts as raced just now.
- One that arrives before "Go" is drawn only if the running race is for that track and laps; after "Go" it is only saved.
- An answer is dropped if the player or token changed, or Sync was turned off, since the request.
- The check does not queue behind run uploads. The message follows only the track now selected.
- A full browser: ghosts are deleted only on a quota error, one per retry, and it gives up quietly when none are left.
- Ghosts whose best time is not yet sent are deleted last.
- Turning the ghost on from the pause menu checks nothing until the track is next selected.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | What when the ghost space is full? | Delete the oldest and keep the ghost the player wants |
| 2 | How much space? | 3 MB |
| 3 | Does the race wait? | No |
| 4 | When is a ghost downloaded? | Not ahead of time: when the player chooses a track and the phone's ghost is missing or out of date (replaces answers 4, 5 and 7 of the epic) |
| 5 | And with Sync off? | Never: everything comes from the phone |
| 6 | Does the player see it? | A small "downloading latest ghost" message if it takes more than half a second |
| 7 | Delete before or after the download? | After: download first, then delete the oldest until under the limit; going over 3 MB for a moment is fine |
| 8 | How often is a track checked? | Every time it is selected; a UI overhaul comes next and will likely change both selection and download |
| 9 | What does the phone send? | The track, its best time and whose it is; the server says it is up to date or sends the faster ghost. No wider privacy text is wanted |
| 10 | A refused login on a check? | Log out, as the other calls do |

## Acceptance scenarios
- **The limit.** Given ghosts filling 3,000,000 characters, when a new one is saved, then the ones raced longest ago are gone and the rest and the new one stay (unit test).
- **Full browser.** Given storage that refuses writes below the limit, when a track, a best time or a ghost is saved, then old ghosts are deleted and it is saved (unit test).
- **It fits.** Given 3,000,000 characters of ghosts, when 50 tracks are saved, then all save, on Android and iPhone (browser test).
- **Missing ghost.** Given Sync on and a chosen track whose ghost was deleted, when the answer arrives, then it is on the phone and the next race shows it (browser test).
- **Out of date.** Given a phone ghost slower than the server's, when the track is chosen, then the server's replaces it (browser test).
- **Up to date.** Given the answer 204, then the phone's ghost is kept and no message shows (browser test).
- **Slow download.** Given an answer after 2 seconds, then the message shows after half a second and goes when it arrives; Race starts at once meanwhile (browser test).
- **Save, then trim.** Given full ghost space, when a larger ghost is saved, then it is stored and as many of the oldest as needed are deleted until the total is under the limit (unit test).
- **Sync off.** Given a guest or Pause, when a track is chosen and raced, then no ghost call is made (browser test).
- **Checked every time.** Given track A, then B, then A again, each held a second, then three checks are made (browser test).
- **Refused login.** Given a 401 on a check, then the phone is logged out (browser test).
- **Offline, or Ghost Off.** Then the race runs as today with no message, and with Off nothing is asked (browser test).

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] [[racing]], [[server]] and `public/privacy.html` say what the phone keeps and asks
- [x] `make check` passes
