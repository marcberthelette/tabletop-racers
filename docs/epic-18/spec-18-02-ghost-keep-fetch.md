---
type: spec
status: Specified
epic: "18"
updated: 2026-12-22
---
# Spec 18-02: the phone keeps more ghosts and downloads a missing one

**Status:** Specified — 2026-12-22
**Epic:** [[epic-18]]
**Pass:** later: changes the shipped ghosts
**Deliverable:** frontend: the ghost limit and eviction in `src/storage.js`, the download in `src/sync.js`, its use at race start, and the privacy page.

## Outcome
A player keeps far more ghosts on the phone, and a race whose ghost is not there gets one from the server.

## Out of scope
Downloading ghosts before a race is started, keeping other players' ghosts on the phone, ghosts in the builder's test drive or a live race, a message about eviction or a download, moving storage to IndexedDB.

## Contract
**Needs:** [[spec-18-01-own-ghost-backend]] gives `GET /api/v1/players/<id>/ghosts/<fingerprint>/<laps>`: 200 `{ time, ghost, at }`, 401, 404. Also, as shipped: `GET /api/v1/boards/<fingerprint>/<laps>` (`top[0].ghost` is an entry, `top[0].name` its racer) and `GET /api/v1/ghosts/<entry>` (`{ time, ghost, at }`).

**Provides:** None.

## Business rules
- **Space** (owner answer #2): all ghosts together get at most 3,000,000 characters, counted as today. When a new one does not fit, the ghosts raced longest ago are deleted until it does.
- **Tracks and best times come first** ([[spec-04-01-ghost]], owner answer #4): when the browser refuses any write for lack of space, ghosts raced longest ago are deleted and the write is tried again. This holds even where the browser gives less than the limit.
- **When to download:** at the start of a race that keeps ghosts, with the ghost not Off and no leaderboard ghost picked, if the phone has no ghost for that track, mode and laps, or its ghost is slower than the phone's best time there.
- **With Sync on:** the player's own ghost is asked for. A ghost that arrives is saved on the phone as their ghost, unless the phone holds a faster one by then. A 404 leaves the race as today.
- **With Sync off** (a guest, or Pause): if the phone has its own ghost, it is raced, slower or not, and nothing is asked. Else, on a built-in or published track, the leaderboard's fastest ghost is asked for, with no player ID and no token. It is drawn as a picked leaderboard ghost is (light blue, the racer's name on the Ghost button), kept in memory only, and never becomes the player's ghost.
- **The race never waits:** it starts at once. A ghost that arrives before "Go" is drawn in this race; one that arrives later, from the next race on that track (Restart and Race again included).
- A download that fails, is late, or cannot be read changes nothing and shows no message.
- Each track, mode and laps is asked for at most once while the page is open, unless the call did not get through.
- A run finished while the download is on its way is saved as today; the download replaces it only if faster.
- The privacy page says that a phone without Sync may ask the server for a track's fastest ghost when a race starts, sending no player ID, and that with Sync on it downloads the player's own ghosts.
- A race with a ghost keeps 60 frames per second on a mid-range phone, as today.

## Decided by the agent
- "3 MB" is 3,000,000 characters of ghost entries, the same count as today's "1 MB".
- A phone ghost slower than the phone's best time counts as missing when Sync is on, so a slow run finished while the server could not be reached does not hide the real best for good.
- Ghost Off downloads nothing.
- No "downloading" sign: the ghost just appears.
- On a phone with Sync off, a leaderboard ghost fetched this way behaves in the Ghost button like a picked one: its name, Personal best, Off.

## Answered by the owner (2026-12-22)
| # | Question | Answer |
| --- | --- | --- |
| 1 | What when the ghost space is full? | Delete the oldest and download the ghost the player wants |
| 2 | How much space? | 3 MB |
| 3 | Does the race wait? | No |
| 4 | With Sync off? | The phone's personal best, or else the fastest ghost from the server; a guest's ghosts become the player's at login |
| 5 | May a phone with Sync off ask the server for it by itself? | Yes, with no player ID, and the privacy page says so |

## Acceptance scenarios
- **The limit.** Given ghosts filling 3,000,000 characters, when a new one is saved, then the ones raced longest ago are gone and the rest and the new one stay (unit test).
- **Full browser.** Given storage that refuses writes below the limit, when a track, a best time or a new ghost is saved, then old ghosts are deleted and it is saved (unit test).
- **It fits.** Given 3,000,000 characters of ghosts, when 50 tracks are saved, then all save, on Android and iPhone (browser test).
- **Evicted ghost comes back.** Given Sync on and a track whose ghost was deleted from the phone, when the race starts and the answer arrives before "Go", then that ghost is raced and is on the phone again (browser test).
- **Late answer.** Given an answer after "Go", then this race has no ghost, and Race again has it (browser test).
- **Guest, no ghost.** Given a guest on a built-in track never raced, when the race starts, then the fastest ghost is drawn in light blue, the calls carry no ID, and nothing is saved (browser test).
- **Guest, own ghost.** Given a guest with a ghost on the phone, then it is raced and no call is made (browser test).
- **Guest, unpublished track.** Given a guest on an unpublished track with no ghost, then there is no ghost and no error (browser test).
- **Offline.** Given no server, then the race runs as today with no message (browser test).
- **Off.** Given Ghost: Off, then nothing is asked (browser test).

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] [[racing]], [[server]] and `public/privacy.html` say what the phone keeps and asks
- [ ] `make check` passes
