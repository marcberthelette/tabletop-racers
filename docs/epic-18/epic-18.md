---
type: epic
status: Specified
epic: "18"
updated: 2026-12-22
---
# Epic 18: keep your ghosts

**Status:** Specified — 2026-12-22
**Kind:** Feature

## Goal
A player does not lose the ghost they want to race. The phone keeps more ghosts, keeps the ones raced most recently, and with Sync on brings a chosen track's ghost up to date from the server (issue #235).

## Specs, in build order
1. [[spec-18-01-own-ghost-backend]]: the server gives a logged-in player their own ghost on any track, published or not (`guarded`: an API contract).
2. [[spec-18-02-ghost-keep-fetch]]: the phone keeps 3 MB of ghosts and, with Sync on, downloads a missing or old one when the track is chosen (`guarded`: it sends the player's token on a new call).

Both are a later pass: ghosts are shipped.

## Answered by the owner (2026-12-22)
| # | Question | Answer |
| --- | --- | --- |
| 1 | What when the phone's ghost space is full? | Keep the ghosts used most recently: delete the oldest and download the ghost the player wants |
| 2 | How much space? | 3 MB |
| 3 | Does the race wait for a download? | No: it starts at once, and the ghost appears if it arrives before "Go", else from the next race |
| 4 | Which ghost is downloaded? | With Sync on, the server holds the same best as the phone. With Sync off, the phone's personal best, or else the fastest one on the server. A guest's ghosts become the player's when they log in, as today |
| 5 | Which epic? | A new epic: 18 |
| 6 | Unpublished tracks too? | Yes: add a server call for the player's own ghost |
| 7 | With Sync off and no ghost on the phone, fetch the leaderboard's fastest by itself at race start? | Yes; no player ID is sent, and the privacy page says so |
| 8 | When is a ghost downloaded, and with Sync off? (replaces answers 4 and 7) | When a track is chosen, if the phone's is missing or out of date; never with Sync off; a small message if it takes over half a second |

Answers from the design review are in each spec.

## Out of scope
Copying every ghost to a new phone in one go, keeping other players' ghosts on the phone, more than one ghost in a race, moving the phone's storage to another database, a screen to manage ghosts.

## Definition of done
- [ ] Both specs are built and their scenarios pass as tests, written first
- [ ] [[server]] and [[racing]] in `docs/current/` describe the call, the limit and the download
- [ ] `make check` passes
