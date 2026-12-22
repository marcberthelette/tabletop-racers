---
type: spec
status: Specified
epic: "19"
updated: 2026-12-22
---
# Spec 19-01: full-screen frame and track picker

**Status:** Specified — 2026-12-22
**Epic:** [[epic-19]]
**Pass:** later: changes something shipped
**Deliverable:** frontend: the frame every menu screen uses, the track drawings and the track picker

## Outcome
A player picks a track by looking at it. One full-screen picker shows drawings of built-in, saved and online tracks, and replaces the Find a track screen. Mockup: `spec-19-01-picker.png` (its online card titles are wrong: see Business rules).

## Out of scope
Any new server call or field, track names for online tracks, best times on online tracks, more search options ([[ideas]]).

## Contract
Provides, for every later spec:
- **Frame:** a `.full` screen made of `.full-head` (48 px: back arrow top left, title, icons), `.full-body` and `.full-bar` (56 px action bar). Only `.full-body` scrolls, and it shows that it does.
- **Drawing:** `trackSvg(track, world)` in `src/render/tiles.js` returns the SVG of a whole layout cropped to its tiles, built from `tileSvg`.
- **Picker:** `openPicker({ tabs, onPick, onBack })`, where `tabs` is any of `"builtIn"`, `"mine"`, `"online"` and `onPick` gets `{ code, mode, laps, source }` (`laps` is null outside Online).
- **Layout test:** an e2e test that takes a list of screens and fails if a button, input or select is partly outside the window without being in a scroll region, at 568x320, 750x340 and 863x360.

Takes: the existing `GET /api/v1/tracks` and `/tracks/authors`, unchanged.

## Business rules
- Built in and Mine cards show the drawing, the name and the phone's best for the chosen laps.
- Online cards show the drawing, a title, the laps and the author. The server sends no name: the title is the phone's own name when it has this track, else "<author>'s track". No best time, record or tries.
- Without Sync the Online tab is off and says why, as Find a track does today.
- Unfinished tracks show under Mine, marked, and cannot be picked for a race.
- Online filters are laps and author, behind a Filter button, with today's behaviour.
- 20 online tracks a page, with More.

## Decided by the agent
- Four cards across at 568 px, more on wider screens; the chosen card is outlined.
- Order: built-in as listed, Mine by name with unfinished last, Online most tried first.
- Until [[spec-19-02-race-screen]], the current menu's Find a track button opens the picker on Online.

## Acceptance scenarios
- **Drawing matches.** Given any built-in or saved track, when its card shows, then the drawing has the same tiles in the same places as the raced layout.
- **Online, no extra calls.** Given Sync on, when the Online tab opens, then only the track list call is made, and no card shows a time.
- **Unnamed online track.** Given a track the phone does not have, when it shows Online, then its title is "<author>'s track".
- **Without Sync.** Given a guest, when the picker opens, then Online is off and says why.
- **Fits.** Given 50 saved tracks with the longest names on 568x320, when Mine opens, then only the grid scrolls.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] The screens of this spec are in the layout test of [[spec-19-01-track-picker]] and pass it at all three sizes
- [ ] `docs/current/` says how these screens work now
- [ ] `make check` passes
