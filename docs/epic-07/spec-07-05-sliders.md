---
type: spec
status: Specified
epic: "07"
updated: 2026-12-13
---
# Spec 07-05: sliders for the menu and settings

**Status:** Specified — 2026-12-13
**Epic:** [[epic-07]]
**Pass:** later

## Outcome
The menu chooses a race with three sliders, Track type, Track name and Laps, instead of a list of rows and a row of laps buttons, so the panel is shorter. Settings sets Button size and Next tile with sliders, so it is more compact.

The approved look of the menu (owner answer #5):

![[spec-07-05-menu.png]]

The approved look of Settings; the top half of this picture shows an earlier menu, replaced by the one above:

![[spec-07-05-settings.png]]

## Out of scope
What a track, a lap, a size or a tint does; the On-screen controls switch's choices; the builder; track pictures; changing the order of saved tracks.

## Business rules
- **The approved pictures are the look** (owner answer #5): the build matches `spec-07-05-menu.png` and the Settings half of `spec-07-05-settings.png`. It is not `guarded`.
- **Track type** (owner answers #6 and #7): a slider with two stops, Loop and A to B.
- **Track name** (owner answers #6 and #7): a slider through every track of the chosen type: the built-in ones first (Short loop, Long loop; or A to B), then the player's saved tracks of that type, in today's list order. It snaps to each track; the chosen name shows in bold on the right. Tick marks show while the type has 10 tracks or fewer (owner answer #8).
- **Laps:** a slider from 1 to 5, snapping, with "3 laps" on the right. Under A to B it hides and its space stays empty, so the panel keeps its height (07-01 answer #8).
- **Button size** (owner answer #4): a slider that snaps to Small, Normal, Large and Extra large, with the name on the right.
- **Next tile** (owner answer #3): a slider from Off to 60% in steps of 10, with the value on the right. Saved values 20, 40 and 60 keep working; any other saved value reads as Off, as today.
- **On-screen controls stays a three-way switch** (owner answer #2): Auto, Always, Never, in the panel style.
- **Everything else works as today:** Edit and Delete track only on a saved track, Copy, New track, Race and its second line, the 300 ms tap guard, best times and ghosts per track, mode and laps, and every setting's effect.
- **Touch rules:** each slider can be dragged or tapped anywhere along its line, with a touch area at least 44 pixels high; the page never scrolls.

## Decided by the agent
- Sliders are native `<input type="range">` elements, styled to the pictures, so the keyboard (arrows, Home, End) and screen readers work for free; each has a visible name and an `aria-valuetext` (such as "Kitchen run" or "3 laps").
- A change applies live while dragging: the Race button's second line, the laps space, the button preview and the tint follow the handle.
- Changing Track type picks the first track of that type, unless the player chose a track of that type before in this visit, which is picked again; changing Track name keeps the laps.
- A saved track's type is the `mode` it is stored with in `src/storage.js` (the builder's Laps or A to B choice); the track check decides only when the mode is missing. An unfinished saved track is listed at the end of both types, its name followed by " · unfinished", so it can be edited from either; Race stays disabled for it, as today.
- After New track, Copy or a save in the builder, the menu shows the type and name of that track.
- With no saved tracks, Track name holds only the built-in tracks of the type (two stops for Loop, one for A to B); a one-stop slider shows its handle at the start and does nothing when moved.
- Long names are cut with "…" on the right of the slider, as A-020 does on Race.
- The slider's line is the panel border colour, filled with the accent up to the handle; the handle is white with an accent rim, 30 pixels across.
- Existing browser tests that pick a track or laps by their buttons are rewritten to set the sliders; what they check is not weakened.
- Built after 07-02, whose Settings panel the Settings picture shows.
- The 300 ms tap guard after the menu or Settings appears also covers the sliders, so a double tap on Menu cannot move one.
- Dragging applies live, but storage is written only when the handle is released (the `change` event), so the two-tab rule ("written from what is saved at that moment") still holds.
- Enter on a focused menu slider starts the chosen race; arrows, Home and End only move the slider.
- Deleting the chosen track picks the first track of the same type; a track deleted in another tab is handled as today.
- Track names are set as text, never as HTML, both beside the slider and in `aria-valuetext`.
- A saved Next tile value that is not 0 to 60 in steps of 10 reads as Off.
- The sliders' `min`, `max` and `step` are rebuilt from the track list each time the menu shows, so a list changed in another tab never leaves the handle on a missing stop.
- If the Settings panel does not fit at 640 by 320 with Extra large buttons, its rows scroll inside the panel, as today; the page never scrolls.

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

## Acceptance scenarios
- **Menu sliders.** Given the menu on both emulated phones, when it shows, then it has Track type, Track name and Laps sliders and no track rows or laps buttons, as in the picture (browser test).
- **Track type.** Given saved loops and A to B tracks, when Track type moves to A to B, then Track name holds the built-in A to B, then the saved A to B tracks, and Laps hides with its space kept (browser test).
- **Track name.** Given Loop, when Track name moves to a saved loop, then its name shows on the right, Race reads "<name> · <laps> laps", and Edit and Delete track work (browser test).
- **Many tracks.** Given 20 saved loops, when the menu shows, then Track name has no tick marks and still snaps to each track (browser test).
- **Unfinished track.** Given an unfinished saved track, when either type is chosen, then it is last in Track name with " · unfinished", and Race is disabled for it (browser test).
- **Keyboard.** Given a focused slider, when the arrow keys are pressed, then it moves one stop, and Enter on the menu still starts the chosen race (browser test).
- **Settings sliders.** Given Settings, when it shows, then Button size and Next tile are sliders and On-screen controls is a three-way switch, as in the picture (browser test).
- **Live change.** Given Settings, when Button size is dragged, then the preview buttons change size as the handle passes each stop; when Next tile is set to 30%, then the tint is 30% (browser test).
- **Saved values.** Given a saved Next tile of 40 and a saved size of Large, when Settings opens, then the sliders show 40% and Large (unit test of the settings read).
- **Works as before.** Given every menu and settings action, when used, then it does what it did before (existing browser tests pass, rewritten only to use the sliders).

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] [[racing]] and [[settings]] in `docs/current/` describe the sliders
- [ ] `make check` passes
