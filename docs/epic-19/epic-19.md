---
type: epic
status: Specified
epic: "19"
updated: 2026-12-22
---
# Epic 19: UI Revamp - December 2026

**Status:** Specified — 2026-12-22
**Kind:** Feature

## Goal
Menus that use the whole small screen: a main menu with three sections, each with its own screens, and tracks chosen by looking at them. Source: [[ui-revamp-brief]] and [[ui-revamp-direction]] (the second wins).

## Words
Main menu: Race (single player, offline), Multiplayer (online), Track Builder (editor). Account and Settings are global. See [[ui-revamp-direction]].

## Specs, in build order
0. [[spec-19-09-track-names-backend]]: the server keeps published tracks' names (`guarded`: an API contract and the database).
1. [[spec-19-01-track-picker]]: the full-screen frame, track drawings, the picker (replaces Find a track); sends and shows names (`guarded`: sends a new field).
2. [[spec-19-02-race-screen]]: the Race screen and Race against (`guarded`: a new automatic call).
3. [[spec-19-08-leaderboard]]: the leaderboard, full screen.
4. [[spec-19-03-main-menu]]: the three sections, with room for notifications.
5. [[spec-19-04-builder-section]]: the builder, with Open, Share and Publish.
6. [[spec-19-05-multiplayer-section]]: the lobby screens.
7. [[spec-19-06-global-menus]]: Account and Settings (`guarded`: the Sync and Opt out controls are about personal data).
8. [[spec-19-07-pause-finish]]: pause and finish.

All are later passes. Each leaves the game usable. Every screen has a mockup in `docs/ui-revamp/`; the owner approved them, the `v5-sheet-*` ones included, on 2026-12-22.

## Answered by the owner (2026-12-22)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic? | A new one |
| 2 | Layout? | Track and options on the left, drawing on the right; no swapping tracks from that list |
| 3 | Main screen? | Race, Multiplayer, Track Builder; Account and Settings global; more work on it later |
| 4 | Leaderboard? | Race only |
| 5 | Edit and Share? | Track Builder only |
| 6 | Opponents and ghost? | Their own menu, not called Rivals |
| 7 | Online tracks? | No best times, to avoid calls |
| 8 | Suggestions? | Show the laps |
| 9 | Race tile? | It also holds notifications, later with arrows to step through lost records |

Added at the design review (2026-12-22): online track names, as [[spec-19-09-track-names-backend]].

## Out of scope
Notifications, daily challenge, friends, tournament, mirror, reverse, weather, a new visual style, portrait menus.

## Definition of done
- [ ] All nine specs are built and their scenarios pass as tests, written first
- [ ] No screen has a control cut off at 568x320
- [ ] `docs/current/` describes the new screens
- [ ] `make check` passes
