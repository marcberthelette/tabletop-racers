---
type: spec
status: Specified
epic: "07"
updated: 2026-12-13
---
# Spec 07-06: sliders in Settings

**Status:** Specified — 2026-12-13
**Epic:** [[epic-07]]
**Pass:** later

## Outcome
Settings sets Button size and Next tile with sliders, so its panel is more compact; On-screen controls stays a three-way switch.

The approved look (owner answer #5 of [[spec-07-05-sliders]]); only the bottom half, Settings, applies here; the top half shows an earlier menu, replaced by 07-05's picture:

![[spec-07-06-settings.png]]

## Out of scope
What a size or a tint does, the On-screen controls switch's choices, the button preview's look (spec 07-04), the menu (spec 07-05).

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
- A saved Next tile value that is not 0 to 60 in steps of 10 reads as Off; an older copy of the game reads the new 10, 30 and 50 as Off, which is harmless.
- The 300 ms tap guard after Settings appears also covers the sliders.
- If the Settings panel does not fit at 640 by 320 with Extra large buttons, its rows scroll inside the panel, as today; the page never scrolls.
- Existing browser tests that set a size or tint by their buttons are rewritten to set the sliders; what they check is not weakened.

## Acceptance scenarios
- **Settings sliders.** Given Settings on both emulated phones, when it shows, then Button size and Next tile are sliders and On-screen controls is a three-way switch, as in the picture (browser test).
- **Live change.** Given Settings, when Button size is dragged, then the preview buttons change size as the handle passes each stop; when Next tile is set to 30%, then the tint is 30% (browser test).
- **Saved values.** Given a saved Next tile of 40 and a saved size of Large, when Settings opens, then the sliders show 40% and Large; given a saved Next tile of 35, it reads as Off (unit test of the settings read).
- **Works as before.** Given every Settings action, when used, then it does what it did before (existing browser tests pass, rewritten only to use the sliders).

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] [[settings]] in `docs/current/` describes the sliders
- [ ] `make check` passes
