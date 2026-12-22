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
Needs: `openRace` (with `message` for the shared-link lines) and `lastRaced()` and `currentTrack()` (both `{ code, mode, laps, name }`) of [[spec-19-02-race-screen]], and the frame and layout test of [[spec-19-01-track-picker]]. It also shows the Race screen's back arrow, takes Multiplayer and Track Builder off its action bar, and moves the update line to the main menu. Opens the builder and the lobby as they open today.
Provides: `#home-notices`, a list inside the Race tile, empty and taking no room until a later epic fills it. Each entry there will have its own button.

## Business rules
- `public/privacy.html` says the record request is sent when the Race screen shows a track; opening the game no longer sends it.
- Race is the large tile; Multiplayer and Track Builder are beside it. Header: the title, Account, Settings.
- Back from any section returns here.
- A shared link, the update notice, the renamed-tracks and unreadable-save notices still show, over this screen.

## Decided by the agent
- A shared link also waits while a lobby is connecting, and opens the Race screen with the last raced laps.
- The tile calls `openRace(currentTrack())`; the lobby's track list and the builder's saved-track lookup are built from saved and built-in tracks and matched by `code`.
- The main menu has its own line for the lobby's failure messages.
- The main menu makes no record request or ghost download; the shared-link lines show on the Race screen's message line.
- A dropped lobby connection is closed and Multiplayer works again at once; an old attempt's answer changes nothing.
- A held or repeated Enter does not also start a race; with two tabs a tap opens what `currentTrack()` gives then.
- Create's fallback to Short loop keeps the last raced laps; an online last track the phone lacks opens in the builder as an unsaved copy.
- The main menu has no What's new button; it stays in Settings.
- A built-in track counts as saved for Create; a deleted track on the tile falls back to the last raced, then Short loop.
- Opening Account or Settings while a lobby connects drops the connection.
- Saved-track notices make the screen behind them inert; a shared link waits while any dialog is open.
- Account and Settings return to the screen that opened them; the builder's Menu and Delete track, Back from a lobby entry and Menu after a live race go to the main menu; solo races return to the Race screen.
- Double taps on tiles and header buttons are ignored; Back means the arrow and Esc; Enter opens the Race screen.
- A lobby that connects after the player left is dropped; a shared link waits for the main menu or the Race screen; the lobby's "Not available right now" shows on the main menu.
- The tile's name is read each time the menu shows, set as text and cut when long.
- The Race tile is a container with its own tap area, so notification buttons are not inside a button.
- Tapping anywhere on the Race tile outside a notification opens the Race screen on `currentTrack()`, and the tile shows its name.
- Track Builder (until [[spec-19-04-builder-section]]) and Multiplayer's Create start with the last raced track and laps; Create uses Short loop when that track is not saved.
- A track added from a shared link opens the Race screen; so does a link to a track the phone already has, with the "You already have ..." line.
- After a finished track is saved in the builder, the tile shows and opens it.
- With no notifications the Race tile shows only its label and the last track's name.
- The live table is no longer shown behind the menus.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Which track do Track Builder and Create start with? | The last raced; Short loop for Create if it is not saved |
| 2 | What happens after adding a shared link? | The Race screen opens on it |
| 3 | Which track opens after picking one without racing it? | The picked one for the rest of the visit, then the last raced |
| 4 | A shared link for a track already on the phone? | The Race screen opens on it |
| 5 | Which track does the tile show after a save in the builder? | The saved one |
| 6 | Correct the privacy sentence about opening the game? | Yes, in this spec |

## Acceptance scenarios
- **Picked, not raced.** Given a track picked but not raced, when Back and then Race are tapped, then that track shows.
- **Shared link.** Given the main menu, when a shared link is added, then the Race screen shows that track.
- **Three sections.** Given the game opens, then Race, Multiplayer and Track Builder show, and no Leaderboard icon.
- **Race.** Given a last raced track and nothing picked since, when Race is tapped, then the Race screen shows it.
- **Back.** Given any section's first screen, when Back is tapped, then the main menu shows.
- **Empty notices.** Given none, then the list takes no room.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] The screens of this spec are in the layout test of [[spec-19-01-track-picker]] and pass it at all three sizes
- [ ] `docs/current/` says how these screens work now
- [ ] `public/privacy.html` matches when the record request is sent
- [ ] `make check` passes
