---
type: epic
status: Complete
epic: "09"
updated: 2026-12-19
---
# Epic 09: a server, a leaderboard and sharing

**Status:** Complete — 2026-12-19
**Kind:** Feature

## Goal
The game gets its own server, on the owner's machine behind a Cloudflare Tunnel, as the middle man for everything between players: a leaderboard with ghosts first, then sharing tracks and ghosts. The game always plays fully without it.

## Specs, in build order
1. [[spec-09-01-server]]: the server, a racer name, and sync that players turn on and off.
2. [[spec-09-02-leaderboard]]: top times and their ghosts for every built-in track, checked by the server; players' own tracks get boards once published.
3. [[spec-09-03-docker]]: the server runs in Docker Compose on the owner's box, in place of `make server`.
4. [[spec-09-04-pause-menu]]: the pause menu asks before Restart and Menu, opens the track's board and switches the ghost.
5. [[spec-09-05-share-link]]: share a track by a link: the code in the address, no server.
6. [[spec-09-06-shared-boards]]: the server stores tracks and each player's results on them; a Publish button gives a track a board naming its author, so friends can challenge each other.
7. [[spec-09-07-light-check]]: the server only checks that a run passed every tile in order and that its ghost is as long as its time, and Gandalf resets a player's times by a command (a later pass).
8. Sharing ghosts: covered today through the leaderboard, whose ghosts a player picks on the pause menu; a UX pass on it is a line in `docs/ideas.md`.

A first pass: nothing like it is shipped. Every pull request in this epic is `guarded`: a new service, player data, and a new owner command.

## Answered by the owner (2026-12-13)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic | A new epic: server, leaderboard and sharing; built before other work, so the server is always the middle man |
| 2 | First delivery | The server and a leaderboard for the three built-in tracks, with ghosts; share links later |
| 3 | Where it runs | The owner's Unix machine, reached through a Cloudflare Tunnel |
| 40 | Which tracks get boards, now that there are nine built-in (2026-12-15) | Every built-in track; players' own tracks once published (#41) |
| 80 | Sharing (2026-12-17): which epic, how many specs, the link and when a board exists | Epic 09; two specs; the link is `<site>/#t=<code>` with no server copy; Share is a link only; Publish is its own button, asked after the first best time; a track keeps its author; a tracks table and a player × track table on the server |
| 81 | Light check (2026-12-18): which epic, how players report, what is valid, how to reset, and the order with the drift boost | Epic 09; no report button (players write to the game's email address); valid is every tile in order and the ghost as long as the time; `make reset-player PLAYER=<name>`; this before spec 06-02 |
| 9 | Who deploys | The owner, by cloning the repo on the machine and running `make server`; no key in GitHub |

## Out of scope
Email, passwords other than the PIN (spec 09-01), chat, friends, boards for players' own tracks until they are published (they come with sharing), paid hosting.
