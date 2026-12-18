---
type: spec
status: Complete
epic: "07"
updated: 2026-12-18
---
# Spec 07-06: sliders in Settings

**Status:** Complete — 2026-12-15
**Epic:** [[epic-07]]
**Deliverable:** the Settings sliders for Button size and Next tile: `src/ui/slider.js`, `src/ui/settings.js` and the settings entry in `src/storage.js`.
**Pass:** later

## Outcome
Settings sets Button size and Next tile with sliders, so its panel is more compact; On-screen controls stays a three-way switch.

The approved look (owner answer #5 of [[spec-07-05-sliders]]); only the bottom half, Settings, applies here; the top half shows an earlier menu, replaced by 07-05's picture:

![[spec-07-06-settings.png]]

## Out of scope
What a size or a tint does, the On-screen controls switch's choices, the button preview's look (spec 07-04), the menu (spec 07-05).

## Contract
**Provides:** `src/ui/slider.js`, which [[spec-05-02-dim-next-tile]] extends to the left half; storage is written only when the handle is released.

**Needs:** [[spec-03-02-settings]] for the settings, [[spec-05-01-next-tile]] for the tint, [[spec-07-02-pause-finish-settings]] for the panel and [[spec-07-05-sliders]] for the style. Written after the build, from the code as shipped.

## Business rules
- **The approved picture is the look:** the build matches the Settings half of `spec-07-06-settings.png`. It is not `guarded`.
- **Button size** (07-05 owner answer #4): a slider that snaps to Small, Normal, Large and Extra large, with the name on the right.
- **Next tile** (07-05 owner answer #3): a slider from Off to 60% in steps of 10, with the value on the right. Saved values 20, 40 and 60 keep working.
- **On-screen controls stays a three-way switch** (07-05 owner answer #2): Auto, Always, Never, in the panel style.
- **Everything else works as today:** every setting's effect, the preview, Back, the 300 ms tap guard, and the saved entry `{ v: 1, size, controls, nextTile }`.
- **Touch rules:** each slider can be dragged or tapped anywhere along its line, with a touch area at least 44 pixels high; the page never scrolls.

## Decided by the agent
- Built after 07-02 (the Settings panel) and 07-05 (the slider style it reuses).
- Sliders are native `<input type="range">` elements with a visible name and an `aria-valuetext` (such as "Large" or "30%").
- A change applies live while dragging: the button preview and the tint follow the handle.
- Dragging applies live, but storage is written only when the handle is released (the `change` event), so the two-tab rule ("written from what is saved at that moment") still holds.
- A saved Next tile value that is not 0 to 60 in steps of 10 reads as Off; an older copy of the game reads the new 10, 30 and 50 as Off; a tab left open across a publish can write Off back over them if another setting is changed there, a small one-time loss (there is no service worker, so only such a tab can).
- The 300 ms tap guard after Settings appears also covers the sliders: the touch is cancelled (`preventDefault`) and the handle put back, since stopping the event alone does not stop a native slider.
- If the Settings panel does not fit at 640 by 320 with Extra large buttons, its rows scroll inside the panel, as today; the page never scrolls.
- Arrow keys on a focused slider move only the slider, never the car, even when Settings opened from a paused race; a browser test holds it.
- Each arrow-key step saves at once, since `change` fires on every key step.
- A drag cancelled by the browser, or a page closed mid-drag, keeps the last saved value.
- Below 700 pixels wide, each row's name takes the full width over its slider, as the rows do today.
- Next tile's value reads "Off" at 0 and "10%" to "60%" otherwise; `aria-valuetext` matches, set as text.
- Both sliders show tick marks at every stop, without number labels, as in the picture.
- Button size keeps storing today's four values; only the control changes.
- 10, 30 and 50 join the allowed Next tile steps in `src/storage.js`, with a unit test written first.
- While Button size is dragged, the panel's layout is held fixed until the handle is let go, so the slider does not move under the finger as the preview grows.
- The tap-anywhere handler from 07-05 is reused, not written again.
- Slider positions map to saved values through the shared lists in `src/storage.js` (the sizes and `NEXT_TILE_STEPS`), so the slider and storage cannot disagree.
- A test checks that Next tile's value reads "Off" at 0 and "10%" to "60%" at each step.
- Rows keep the picture's order: Button size, On-screen controls, Next tile.
- The preview buttons use 07-04's look, not the round ones in the picture, which predates 07-04.
- Existing browser tests that set a size or tint by their buttons are rewritten to set the sliders; what they check is not weakened.
- The panel is 640 pixels wide (the menu card's width) and the names take a 160-pixel column, so the three rows line up as in the picture; below 700 pixels wide each name sits over its slider.
- On-screen controls is drawn as one joined switch, as in the picture; its taps and the saved entry are unchanged.
- The tap-anywhere handler and the tick marks moved to `src/ui/slider.js`, shared by the menu and Settings; a tap on a line now also fires `change`, so Settings saves it.
- A handle put back by the tap guard, or let go where it already was, writes nothing.

## Acceptance scenarios
- **Settings sliders.** Given Settings on both emulated phones, when it shows, then Button size and Next tile are sliders and On-screen controls is a three-way switch, as in the picture (browser test).
- **Live change.** Given Settings, when Button size is dragged, then the preview buttons change size as the handle passes each stop; when Next tile is set to 30%, then the tint is 30% (browser test).
- **Saved values.** Given a saved Next tile of 40 and a saved size of Large, when Settings opens, then the sliders show 40% and Large; given a saved Next tile of 35, it reads as Off (unit test of the settings read).
- **Works as before.** Given every Settings action, when used, then it does what it did before (existing browser tests pass, rewritten only to use the sliders).

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] [[settings]] in `docs/current/` describes the sliders
- [x] `make check` passes
