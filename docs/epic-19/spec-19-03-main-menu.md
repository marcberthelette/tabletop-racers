---
type: spec
status: Specified
epic: "19"
updated: 2026-12-22
---
# Spec 19-03: the main menu

**Status:** Specified — 2026-12-22
**Epic:** [[epic-19]]
**Pass:** later: changes something shipped
**Deliverable:** frontend: the first screen

## Outcome
The game opens on three sections, Race, Multiplayer and Track Builder, with Account and Settings. Mockup: `spec-19-03-main-menu.png` (its two notifications are future content).

## Out of scope
Notifications themselves, the daily challenge, the leaderboard on this screen.

## Contract
Needs: `openRace` and `lastRaced()` (`{ code, mode, laps, name }`) of [[spec-19-02-race-screen]]. Opens the builder and the lobby as they open today.
Provides: `#home-notices`, a list inside the Race tile, empty and taking no room until a later epic fills it. Each entry there will have its own button.

## Business rules
- Race is the large tile; Multiplayer and Track Builder are beside it. Header: the title, Account, Settings.
- Back from any section returns here.
- A shared link, the update notice, the renamed-tracks and unreadable-save notices still show, over this screen.

## Decided by the agent
- Tapping anywhere on the Race tile outside a notification opens the Race screen on the last track raced.
- With no notifications the Race tile shows only its label and the last track's name.
- The live table is no longer shown behind the menus.

## Acceptance scenarios
- **Three sections.** Given the game opens, then Race, Multiplayer and Track Builder show, and no Leaderboard icon.
- **Race.** Given a last raced track, when Race is tapped, then the Race screen shows it.
- **Back.** Given any section's first screen, when Back is tapped, then the main menu shows.
- **Empty notices.** Given none, then the list takes no room.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] The screens of this spec are in the layout test of [[spec-19-01-track-picker]] and pass it at all three sizes
- [ ] `docs/current/` says how these screens work now
- [ ] `make check` passes
