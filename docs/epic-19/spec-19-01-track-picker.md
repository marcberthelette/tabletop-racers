---
type: spec
status: Complete
epic: "19"
updated: 2026-12-22
---
# Spec 19-01: full-screen frame and track picker

**Status:** Complete — 2026-12-22
**Epic:** [[epic-19]]
**Pass:** later: changes something shipped
**Deliverable:** frontend: the frame every menu screen uses, the track drawings and the track picker

## Outcome
A player picks a track by looking at it. One full-screen picker shows drawings of built-in, saved and online tracks, and replaces the Find a track screen. Mockup: `spec-19-01-picker.png` (its online card titles are wrong: see Business rules).

## Out of scope
Any new server call or field, track names for online tracks ([[epic-20]]), best times on online tracks, more search options ([[ideas]]).

## Contract
Provides, for every later spec:
- **Frame:** a `.full` screen made of `.full-head` (48 px: back arrow top left, title, icons), `.full-body` and `.full-bar` (56 px action bar). Only `.full-body` scrolls, and it shows that it does.
- **Drawing:** `trackSvg(track, world)` in `src/render/tiles.js` returns the SVG of a whole layout cropped to its tiles, built from `tileSvg`.
- **Picker:** `openPicker({ tabs, tab, laps, chosen, allowUnfinished, resume, onPick, onBack })`. `tabs` is any of `"builtIn"`, `"mine"`, `"online"`; `tab` is the one it opens on; `laps` is the lap count the cards show bests for; `chosen` is the outlined card, `{ source, id, code, laps }`; `source` is `"builtIn"`, `"mine"` or `"online"`. `onPick` gets `{ code, id, name, mode, laps, source }`: `id` is the saved track's (null if not saved), `code` is null for an unfinished track, `name` is the card title, `laps` is null outside Online.
- **Close:** `closePicker()` closes an open picker without calling `onPick` or `onBack`.
- **Layout test:** an e2e test that takes a list of screens and fails if a button, input or select is partly outside the window without being in a scroll region, at 568x320, 750x340 and 863x360.

Takes: the existing `GET /api/v1/tracks` and `/tracks/authors`, unchanged.

## Business rules
- Built in and Mine cards show the drawing, the name and the phone's best for the chosen laps.
- Online cards show the drawing, a title, the laps and the author. The title is the phone's own name when it has this track, else the built-in name, else "<author>'s track". No best time, record or tries.
- Without Sync the Online tab is off and says why, as Find a track does today.
- Unfinished tracks show under Mine, marked, and can be picked only when the caller passes `allowUnfinished` (the builder).
- In the builder's picker, unfinished tracks come first, then unpublished ones, then published ones, each by name. Unfinished and unpublished tracks stay on the phone only.
- Online filters are laps and author, behind a Filter button, with today's behaviour.
- 20 online tracks a page, with More.

## Decided by the agent
- `chosen` may be `null`; a second `openPicker` while one is open is ignored; a refused token calls `onBack` after logging out.
- It opens on Built in when `tab` is not in `tabs`, or is Online with Sync off; a resumed picker drops kept online rows and filters if Sync is off or the account changed.
- Cards and More act on `click`; `trackSvg` returns one SVG string with each tile turned; a card with no best says "No best yet".
- Four cards across at 568 px, more on wider screens; the chosen card is outlined.
- Order: built-in as listed, Mine by name with unfinished last (the builder's order is under Business rules), Online most tried first.
- Until [[spec-19-02-race-screen]], the current menu's Find a track button opens the picker: on Online with Sync on, on Built in for a guest.
- After a race from an online card, the picker returns with its tab, filters and rows as they were.
- A to B tracks stay hidden, the built-in one included.
- A refused token closes the picker and logs out.
- An online row with no author is titled "former racer's track" or "Tabletop Racers' track"; a row whose code cannot be read is left out.
- The same track at different lap counts stays as separate online cards.
- The picker has no action bar, so `.full-bar` is optional in the frame.
- Double taps on a card, More or the opening button are ignored; a late list answer is dropped after a filter change or after the picker closes.
- Author names are set as text, never as HTML.
- The authors list is asked when Filter is first opened, not when the tab opens.
- `allowUnfinished: true` also gives the builder's order; both the order and picking an unfinished track get tests.
- "Published" means this phone holds the published mark for the code; every other saved track, shared-link ones included, sorts as unpublished.
- The picker is one instance that keeps its tab, filters and rows while a race runs and between tabs.
- An online race shows the card's title in place of "Shared track".
- Saved track names are set as text.
- Loading, empty, "Not available right now", Esc and Back behave as Find a track does today.
- A card with no author reads "by former racer" or "by Tabletop Racers".
- `e2e/find.spec.js` is rewritten; dropped tries and "Best time" checks are named in the pull request.
- `openPicker` takes an optional `resume`; without it every open is a fresh, unfiltered list on `tab`.
- A tap on a card or Back closes the picker, then calls `onPick` or `onBack`.
- An unfinished card without `allowUnfinished` is shown disabled.
- A built-in card gives `id` null and `chosen` matches it by `code`; saved cards match by `id`, online ones by `code` and `laps`.
- The Filter button shows only on Online; an empty Mine tab says "No saved tracks".
- The menu button keeps the label "Find a track" until [[spec-19-02-race-screen]].
- The layout test also fails on a control wholly outside the window; each entry in its list is a name and the steps that open the screen.
- The layout test is one shared helper with a list of screens that later specs add to.
- The picker's title is "Tracks", as the mockup has it; a built-in or saved card with a best shows only the time.
- A first page of online tracks that failed is asked again when the Online tab is next opened.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | What do Built in and Mine taps do before 19-02, and can a guest get in? | All three tabs; a Built in or Mine tap sets the menu's track; online taps race as today; guests open on Built in with Online off, and the button is not greyed |
| 2 | How does the builder open a saved or unfinished track? | As recommended (`id`, and `code` null when unfinished); unfinished and unpublished tracks stay on the phone and show first in the builder's picker |
| 4 | Where do the chosen laps and the outlined card come from? | `openPicker` takes `laps`, `chosen` and `tab` |
| 5 | Which tab does Find a track open before 19-02? | Online with Sync on; Built in for a guest |

## Acceptance scenarios
- **Drawing matches.** Given any built-in or saved track, when its card shows, then the drawing has the same tiles in the same places as the raced layout.
- **Online, no extra calls.** Given Sync on, when the Online tab opens, then only the track list call is made, and no card shows a time.
- **Unnamed online track.** Given a track the phone does not have, when it shows Online, then its title is "<author>'s track".
- **Without Sync.** Given a guest, when the picker opens, then Online is off and says why.
- **Fits.** Given 50 saved tracks with the longest names on 568x320, when Mine opens, then only the grid scrolls.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] The screens of this spec are in the layout test of this spec and pass it at all three sizes
- [x] `docs/current/` says how these screens work now
- [x] `make check` passes
