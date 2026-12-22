---
type: spec
status: Specified
epic: "19"
updated: 2026-12-22
---
# Spec 19-04: the Track Builder section

**Status:** Specified — 2026-12-22
**Epic:** [[epic-19]]
**Pass:** later: changes something shipped
**Deliverable:** frontend: the builder screen and its track actions

## Outcome
The builder fits a small phone, opens any built-in or saved track itself, and is where Edit, Share and Publish happen.

## Out of scope
New tiles, A to B, undo.

## Contract
Needs: `openPicker` with tabs `["builtIn", "mine"]` and `allowUnfinished: true` of [[spec-19-01-track-picker]] (`laps` is the last raced count, `tab` is Mine for a saved track, else Built in, `chosen` the open track). A finished save still feeds `currentTrack()` of [[spec-19-02-race-screen]], which also gives `lastRaced()` and `dropRecord(code)`, called after a publish.
Changes: the Race screen's Change track no longer passes `allowUnfinished`, and its test for picking an unfinished track goes.

## Business rules
- The builder opens on the last track opened or saved in it, remembered on the phone across reloads, else an empty grid. This replaces [[spec-19-03-main-menu]]'s start on the last raced track.
- The builder has no header or action bar, so the grid gets the full height: palette left, grid, buttons right (`docs/ui-revamp/v5-sheet-builder.png`). It is the one exception to the frame.
- An Open button picks a track: a saved one opens as itself, a built-in one as an unsaved copy, as today. Unsaved changes ask first.
- Share shows for any valid grid, built-in copies included.
- Publish shows for a saved track under today's conditions, and is hidden while the track has unsaved changes. The leaderboard's own Publish stays.
- Race, Save and the way back are visible without scrolling on 568x320, saved or not.
- Race stays a test drive.

## Decided by the agent
- A successful publish is marked on the phone even when its message is dropped; the saved track is read again at the Publish tap.
- After returning from Account nothing is published by itself; the builder is inert while Account is open.
- Any choice closes More; Publish shows only when the grid has a saved `id`; a track from a link keeps that mark, so Publish stays hidden.
- A built-in card is outlined only while the grid still has its code; the last builder track is stored as its `id` or built-in code, the last write winning.
- Back with unsaved changes still asks "Discard changes?"; a new or generated grid never saved is not remembered.
- A last track that was deleted or cannot be read gives an empty grid; a built-in opened but never saved comes back as a fresh copy; a picked track that cannot be loaded leaves the grid as it was.
- A late publish result is dropped when the grid holds another `id` or code; a second Publish while one is sending, and double taps on Open and More, are ignored.
- A test holds the return from Account to the builder; the tests of the old Track Editor, Share and Publish buttons are rewritten.
- An online track cannot be copied or shared from the builder.
- Open asks about unsaved changes before the picker opens.
- More holds New track, Share, Publish and Delete track.
- Publish shows with Sync off too and opens Account, which returns to the builder with the track still loaded.
- The publish result shows under the grid and is dropped if another track is open by then.
- Back and Delete track go to the main menu.
- The layout test checks the More panel too; taps are ignored for 300 ms after More closes.
- "Last track edited" means the last opened or saved; after Delete track or New track the builder opens empty.
- `laps` is `lastRaced().laps`; `chosen` is null for an empty grid, a built-in by code and a saved track by id.
- A picked track loads from storage by `id` (an unfinished one has no code), or from the built-in list by `code`; Back from the picker leaves the builder as it was.
- Account opens from the builder and returns there.
- Problem messages wrap instead of being cut.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Does Share show for any valid grid? | Yes; Publish is for saved tracks only |
| 2 | What does Publish do with unsaved tile changes? | It is hidden until saved |
| 3 | Which track does the builder open from the main menu? | The last edited, not the last raced |
| 4 | Is it remembered after closing the game? | Yes |

## Acceptance scenarios
- **Share a copy.** Given an unchanged built-in copy, then Share shows under More.
- **Unsaved changes.** Given a saved track with a tile changed, then Publish is not offered.
- **Open.** Given a saved track, when it is picked with Open, then its tiles are on the grid.
- **Fits.** Given a saved track on 568x320, then every button is wholly on screen.
- **Publish.** Given Sync on and a finished saved track with a best time, when Publish is tapped, then it is published as today.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] The screens of this spec are in the layout test of [[spec-19-01-track-picker]] and pass it at all three sizes
- [ ] `docs/current/` says how these screens work now
- [ ] `make check` passes
- [x] The owner has approved a mockup of each screen (2026-12-22)