---
type: spec
status: Complete
epic: "07"
updated: 2026-12-18
---
# Spec 07-05: sliders for the track and laps

**Status:** Complete — 2026-12-13
**Epic:** [[epic-07]]
**Deliverable:** the menu's three sliders (Track type, Track name, Laps) as native range inputs, styled in `src/style.css`, with the choice kept in `src/storage.js`.
**Pass:** later

## Outcome
The menu chooses a race with three sliders, Track type, Track name and Laps, instead of a list of rows and a row of laps buttons, so the panel is shorter. Settings gets its sliders in [[spec-07-06-settings-sliders]].

The approved look of the menu (owner answer #5):

![[spec-07-05-menu.png]]

## Out of scope
What a track or a lap does; Settings (spec 07-06); the builder; track pictures; changing the order of saved tracks.

## Contract
**Provides:** the slider style that [[spec-07-06-settings-sliders]] reuses, and a menu that shows the type and name of the track just made, copied or saved.

**Needs:** [[spec-02-03-race]] for the tracks and laps and [[spec-02-04-builder]] for saved tracks. Written after the build, from the code as shipped.

## Business rules
- **The approved pictures are the look** (owner answer #5): the build matches `spec-07-05-menu.png`. It is not `guarded`.
- **Track type** (owner answers #6 and #7): a slider with two stops, Loop and A to B.
- **Track name** (owner answers #6 and #7): a slider through every track of the chosen type: the built-in ones first (Short loop, Long loop; or A to B), then the player's saved tracks of that type, in today's list order. It snaps to each track; the chosen name shows in bold on the right. Tick marks show while the type has 10 tracks or fewer (owner answer #8).
- A saved track's type is the `mode` it is stored with in `src/storage.js` (the builder's Laps or A to B choice); a track without one is already read as broken and goes to the saves notice, as today.
- **Unfinished tracks** (owner answer #11): an unfinished saved track is listed at the end of both types, its name followed by " · unfinished", so it can be edited from either; Race stays disabled for it, as today.
- **Switching type** (owner answer #12): changing Track type picks the track last chosen under that type during this visit, or its first track if none; changing Track name keeps the laps.
- **The slider alone** (owner answer #10): Track name has no ‹ › buttons, even with 52 stops; the name updates live while dragging.
- **The table follows the name** (owner answer #13): while Track name is dragged, the track drawn on the table behind the menu changes at each stop, as tapping a row does today; it stays at 60 frames a second on the emulated Android, held by a test.
- **Laps:** a slider from 1 to 5, snapping, with "3 laps" on the right. Under A to B it hides and its space stays empty, so the panel keeps its height (07-01 answer #8).
- **Everything else works as today:** Edit and Delete track only on a saved track, Copy, New track, Race and its second line, the 300 ms tap guard, best times and ghosts per track, mode and laps.
- **Touch rules:** each slider can be dragged or tapped anywhere along its line, with a touch area at least 44 pixels high; the page never scrolls.

## Decided by the agent
- Sliders are native `<input type="range">` elements, styled to the pictures, so the keyboard (arrows, Home, End) and screen readers work for free; each has a visible name and an `aria-valuetext` (such as "Kitchen run" or "3 laps").
- A change applies live while dragging: the Race button's second line and the laps space follow the handle.
- After New track, Copy or a save in the builder, the menu shows the type and name of that track.
- With no saved tracks, Track name holds only the built-in tracks of the type (two stops for Loop, one for A to B); a one-stop slider shows its handle at the start and does nothing when moved.
- Long names are cut with "…" on the right of the slider, as A-020 does on Race.
- The slider's line is the panel border colour, filled with the accent up to the handle; the handle is white with an accent rim, 30 pixels across.
- Existing browser tests that pick a track or laps by their buttons are rewritten to set the sliders; what they check is not weakened.
- The menu sliders are built first; spec 07-06 reuses their slider style.
- iOS Safari's native slider moves only by dragging its handle, so a pointer handler makes a tap anywhere on the line work on both phones.
- On 640 by 320 and phones under 340 pixels high, the menu tightens its spacing so the page never scrolls; a browser test checks it.
- With an unfinished track chosen under Loop, the Laps slider stays shown and Race is disabled, as today.
- A drag that starts on a slider and ends on Race or another button does not press it.
- Holding Enter never starts a second race: the menu is gone once the first starts, as today.
- Under A to B, the hidden Laps slider is out of the Tab order and hidden from screen readers.
- When the track count crosses 10, the tick marks change the next time the menu shows.
- Track type shows "Loop" and "A to B" under its ends, as in the picture.
- A "visit" is one page load; the track last chosen under each type is held in memory only, never saved.
- The first visit opens on Loop, Short loop and 3 laps, as today.
- Changing Track type keeps the laps value, as changing Track name does.
- An unfinished track chosen under A to B hides Laps, since the type decides; Race stays disabled.
- The 10-track tick-mark limit counts every stop on the slider, unfinished tracks included.
- Several unfinished tracks keep today's list order at the end.
- Tab order: Track type, Track name, Laps, then the action row and Race, following 07-01's reading order.
- The value column on the right has a fixed width, so the sliders do not move when the name changes.
- A track the player names with " · unfinished" in it is shown as typed.
- The Laps slider shows 1 to 5 under its stops, as in the picture; one lap reads "1 lap", beside the slider and in `aria-valuetext`.
- One tap gives one change: the tap-anywhere handler and the native slider never both apply the same tap.
- The table behind is redrawn only when the slider lands on a new stop, not on every pointer move.
- The 60 fps test measures frame times during a scripted drag across the stops on the Android (Chromium) project with the CPU slowed; it is weaker evidence than a real phone (unconfirmed until tried on one).
- Coming back from a race shows the type, track and laps just raced, as today.
- If the track remembered for a type was deleted, switching to that type lands on its first track.
- The menu says "Loop" where the builder says "Laps" (owner answer #7); renaming the builder's choice is left for later.
- A-028 in `docs/decisions/agent.md` records the shared slider style.
- 07-01's "only the track list scrolls" becomes "nothing scrolls"; `docs/current/racing.md` says so once built.
- The 300 ms tap guard after the menu appears also covers the sliders, so a double tap on Menu cannot move one.
- Enter on a focused menu slider starts the chosen race; arrows, Home and End only move the slider.
- Deleting the chosen track picks the first track of the same type; a track deleted in another tab is handled as today.
- Track names are set as text, never as HTML, both beside the slider and in `aria-valuetext`.
- The sliders' `min`, `max` and `step` are rebuilt from the track list each time the menu shows, so a list changed in another tab never leaves the handle on a missing stop.

- The sliders' tick marks are drawn on the line by the page (not the browser's own), one dot per stop; a line with one stop shows its dot at the far end, as in the picture.
- Track name's list order inside a type is the saved tracks' order in storage (by name), as the old rows were.
- The 60 fps test uses a 2 times CPU slowdown, asks for a median frame under 20 ms and under 10% of frames over 34 ms; it runs on the Chromium project only.
- A touch on the handle is left to the slider (a drag); only a touch elsewhere on the line jumps, so a drag can never skip a stop.
- During the 300 ms menu guard a touch on a slider is cancelled before it moves anything.

## Answered by the owner (2026-12-13)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic | Epic 07, built after 07-02 |
| 2 | Which options become sliders | Laps, Button size and Next tile; On-screen controls stays a switch |
| 3 | Next tile steps | Off to 60% in steps of 10 |
| 4 | Button size: free or snapping | Snaps to the four sizes, name shown |
| 5 | How the look is checked | A mockup approved in the design; it is the reference and the build is not `guarded` |
| 6 | The tracks | Sliders too: Track type and Track name |
| 7 | Track type's stops | Loop and A to B; Track name goes through every track of that type, built-in first, then the player's |
| 8 | Track name with many tracks | Snaps, the name in bold on the right; tick marks only up to 10 tracks |
| 9 | One spec or two | Two: the menu here, Settings in 07-06 |
| 10 | ‹ › buttons for Track name with many tracks | No, the slider alone for now |
| 11 | Where an unfinished track shows | At the end of both types, with " · unfinished" |
| 12 | Which track a type change lands on | The one last chosen under that type this visit, else the first |
| 13 | The table behind while Track name is dragged | Changes live at each stop, kept at 60 fps |

## Acceptance scenarios
- **Menu sliders.** Given the menu on both emulated phones, when it shows, then it has Track type, Track name and Laps sliders and no track rows or laps buttons, as in the picture (browser test).
- **Track type.** Given saved loops and A to B tracks, when Track type moves to A to B, then Track name holds the built-in A to B, then the saved A to B tracks, and Laps hides with its space kept (browser test).
- **Table follows.** Given Loop with several tracks, when Track name is dragged across them, then the table behind shows each track as its name shows, at 60 frames a second on the emulated Android (browser test).
- **Track name.** Given Loop, when Track name moves to a saved loop, then its name shows on the right, Race reads "<name> · <laps> laps", and Edit and Delete track work (browser test).
- **Many tracks.** Given 20 saved loops, when the menu shows, then Track name has no tick marks and still snaps to each track (browser test).
- **Unfinished track.** Given an unfinished saved track, when either type is chosen, then it is last in Track name with " · unfinished", and Race is disabled for it (browser test).
- **Keyboard.** Given a focused slider, when the arrow keys are pressed, then it moves one stop, and Enter on the menu still starts the chosen race (browser test).
- **Works as before.** Given every menu action, when used, then it does what it did before (existing browser tests pass, rewritten only to use the sliders).

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] [[racing]] in `docs/current/` describes the sliders
- [x] `make check` passes

## Status notes
- 2026-12-18: the owner played the game and confirmed the manual checks are done, the frame rate on a real phone included.
