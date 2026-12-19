---
type: epic
status: Complete
epic: "14"
updated: 2026-12-19
---
# Epic 14: live multiplayer

**Status:** Complete — 2026-12-19
**Kind:** Feature

## Goal
Friends race the same track at the same time on their own phones. One player creates a lobby and gets a code, the others join with it, everyone taps Ready, and the host starts the race. Each player sees the others as live cars (no collision) and a finishing order at the end. The solo game, its boards and best times are untouched.

## Specs, in build order
1. [[spec-14-01-lobby-rules]]: the pure lobby rules (who is in, who is host, who is ready, when the host may start, how a race ends, the clock offset), with unit tests. No socket, no screen.
2. [[spec-14-02-lobby-server]]: the server's live channel on those rules: `ws`, the limits, the timers and the relay of positions.
3. [[spec-14-03-lobby-screens]]: the socket client and the Multiplayer, Create, Join and lobby screens; the button shows only under `?test` until [[spec-14-04-live-race]] turns it on for everyone.
4. [[spec-14-04-live-race]]: the start lights, other players' cars, the menu during a live race, the results, and the button turned on for everyone.

A first pass: nothing like it is shipped. Every pull request in this epic is `guarded`: a new runtime dependency (`ws`), a new live contract on the server, and player names shown to other players.

**Template 1.6 (2026-12-18):** each spec now names its deliverable and has a `## Contract`. The messages are defined once in [[spec-14-01-lobby-rules]] and the socket in [[spec-14-02-lobby-server]]; the two screen specs build against them with the other side mocked. Build order: rules, server, lobby screens, live race.

## Answered by the owner (2026-12-17)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic? | A new epic: live multiplayer (not epic 09: that one is plain HTTP calls) |
| 2 | A new runtime dependency, `ws`, for the server? | Yes, pinned, in the existing server image |
| 3 | Who can play, and what do others see? | Guests too. Each player shows under their racer name. Lobbies and positions live only in the server's memory. The privacy page says names and live positions go to the players in the lobby |
| 4 | What does the menu do in a live race? | The race keeps running behind the panel; the panel says the race is live. The car gets no input while it is open. Resume closes it. Settings works. Restart is gone. Menu asks "Leave the race?" and leaves the lobby |
| 5 | How does a lobby work? | Someone creates a lobby; people join; each member shows they are ready; the host decides when to start, once everyone is ready |
| 6 | Redo the design for the new spec template (2026-12-18) | Edit this epic in place, not a new epic: it is only a design document, so the cost of the merged files changing is accepted |

## Out of scope
- Collision between cars: its own epic later (`docs/ideas.md`). The messages carry what collision would need (player, time, position, heading, speed), but nothing is built for it.
- Computer opponents, shared ghosts, boards or best times from lobby races, a public list of lobbies, chat, voice, a join link or QR code, rejoining after a drop.
