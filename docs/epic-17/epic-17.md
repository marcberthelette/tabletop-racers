---
type: epic
status: Specified
epic: "17"
updated: 2026-12-20
---
# Epic 17: find a track

**Status:** Specified — 2026-12-20
**Kind:** Feature

## Goal
A player with Sync on can find published tracks by other players, see how often each has been tried and whether they have a best time on it, and race one from the list.

## Specs, in build order
1. [[spec-17-01-find-backend]]: the server lists published tracks, filtered by laps, mode and author, most tried first (`guarded`: an API contract).
2. [[spec-17-02-find-screen]]: the "Find a track" screen on the phone, opened from the menu, built on the list.

Both are a first pass: nothing like them is shipped.

## Answered by the owner (2026-12-20)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic? | A new epic: 17, "find a track" |
| 2 | What can a player search by? | Read as: the list is ordered by the number of total tries. Track names are not sent to the server ([[spec-09-06-shared-boards]], answer 10), so search by name is not part of this epic |
| 3 | Which tracks appear? | Published tracks only |
| 4 | Where does search live? | Its own screen, opened from the menu |
| 5 | Does a guest get search? | No: the button is greyed out, and a message says that Sync must be on to find tracks |
| 6 | What does a row show? | Whether the player has a best time on the track, as well as the track's details |
| 7 | First or later pass? | First |

## Out of scope
Search by track name (names are not sent to the server; a later epic if the owner wants names sent), unpublished tracks, best times or the board in the list (the board is one tap away), ratings and favourites, friends' tracks, unpublishing, sorting by anything but tries.

## Definition of done
- [ ] Both specs are built and their scenarios pass as tests, written first
- [ ] [[server]] and [[racing]] in `docs/current/` describe the list and the screen
- [ ] `make check` passes
- [ ] `docs/ideas.md` line "All the online tracks & search" removed once both specs ship
