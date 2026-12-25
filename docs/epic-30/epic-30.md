---
type: epic
status: Specified
epic: "30"
updated: 2026-12-24
---
# Epic 30: open table and free spills

**Status:** Specified — 2026-12-24
**Kind:** Feature

## Goal
The items of [[epic-27]] and [[epic-28]] no longer fill the road: spills are puddles placed anywhere on the table, and a track can be an open table where cereal marks the course and players pick their own line, as in Micro Machines.

## Specs, in build order
1. [[spec-30-01-format]]: the saved format.
2. [[spec-30-02-driving]]: open table, placed items, cereal edges.
3. [[spec-30-03-random-boosts]]: boosts that come and go.
4. [[spec-30-04-drawing]]: seeing it.
5. [[spec-30-05-builder]]: placing it: you can try the feel from here.
6. [[spec-30-06-server]]: publishing and boards; unpublishes old item tracks (`guarded`).
7. [[spec-30-07-lobby-server]]: multiplayer (`guarded`).
8. [[spec-30-08-phone]]: old tracks, links, online and multiplayer.

The server is updated before the game is published. Back up its database first.

## Answered by the owner (2026-12-24)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic? | A new one |
| 2 | Is the open table for every track? | No: it is a property of a track. The tiles stay the same and look and behave differently, as a later sandbox theme would |
| 3 | What stops big shortcuts? | Waypoints stay as they are |
| 4 | What does the cereal edge do? | Lines both sides automatically; a hit knocks a piece away and slows a little. Players knocking away the whole path is possible and funny |
| 5 | How are spills placed, and how big? | Anywhere on the table. Each kind has several sizes and shapes, changed by tapping, like turning a piece. Milk and honey are spills over the table and part of the track; juice is much bigger, about a 2 by 2 circle |
| 6 | How big is a power up, and where is it? | About the size of the small juice cup, so it can be missed. It appears at random on the track, blinks, then disappears |
| 7 | Do random boosts repeat? | Yes: each track has the same places and times every race |
| 8 | Which tracks get them? | A switch per track, off by default; placed pads keep working and are no longer offered |
| 9 | Gone for the others once taken? | Against the computer yes; in multiplayer each phone keeps its own |
| 10 | Tracks made with today's items? | Invalid, and unpublished |

## Out of scope
Other themes such as a sandbox (in [[ideas]]).
