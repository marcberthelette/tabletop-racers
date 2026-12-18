---
type: spec
status: Complete
epic: "07"
updated: 2026-12-18
---
# Spec 07-04: nicer driving buttons

**Status:** Complete — 2026-12-13
**Epic:** [[epic-07]]
**Deliverable:** the look of the driving and pause buttons: SVG icons in `index.html`, and the world's `buttons` data (`glass`, `rim`, `icon`, `iconHeld`, `heldFill`, `brake`, `gas`) turned into CSS properties by `src/render/tiles.js`.
**Pass:** later

## Outcome
On a phone, the four driving buttons and the pause button look like toy controls that belong to the world: steering keys, a red brake pedal and a bigger green gas pedal. A thumb finds each one without looking, and a press shows clearly.

The approved look (owner answer #7), at Normal size on a landscape phone, today at the top:

![[spec-07-04-controls.png]]

## Out of scope
What any button does, where the pads sit, the size steps and the On-screen controls setting ([[settings]]), phone vibration, the keyboard, the menus (specs 07-01 to 07-03), other worlds' button looks (they come with each world).

## Contract
**Provides:** `World.buttons`, so a later world brings its own buttons as data.

**Needs:** [[spec-02-02-drive]] for the controls, [[spec-03-02-settings]] for their sizes and [[spec-07-01-menu-panel]] for the way a world's data becomes CSS. Written after the build, from the code as shipped.

## Business rules
- **The approved picture is the look** (owner answer #7): the build matches `spec-07-04-controls.png` in shape, colour, size and pressed look. It is not `guarded` and does not wait for a look on a phone; how it feels under a thumb is a later pass.
- **Shapes** (owner answer #1): left and right are rounded-square keys with drawn chevrons; brake and gas are pedals, rounded and taller than wide. The pause button is round, with a drawn pause icon (owner answer #6).
- **Colours** (owner answer #2): steering keys and pause are dark see-through glass with a white rim and white icon; brake is a red fill with a white bar; gas is a green fill with a white double chevron. Shape and icon also tell them apart, so colour is never the only cue. (Dark glass replaces the frosted white of the recommendation, which blended into the table; the owner approved the picture with it.)
- **Themed by the world** (owner answer #3): the button colours come from the world's data, beside its `panel` entry (A-025), so a later world brings its own buttons with no code change.
- **Gas is the big one** (owner answer #4): gas is 1.25 times the chosen size wide and about 1.55 times tall, at the outer edge; brake is the chosen size wide and 1.25 times tall, inside it; steering keys are the chosen size. The size setting scales all of them.
- **A press** (owner answer #5): a held steering key turns nearly white with a dark chevron; a held pedal shrinks to 92% and brightens. No phone vibration.
- **Everything works as today:** each button does the same thing, several can be held at once, the buttons are hidden on a PC as in [[driving]], and the pause button stays where it is.
- **Touch rules:** every button at least 44 by 44 pixels at every size, the left and right pads never overlap on a phone in landscape, all inside the safe area.

## Decided by the agent
- Icons are small SVG drawings inside `index.html`, not text characters, so they look the same on Android and iPhone; no new dependency.
- The world's data gets a `buttons` entry: `glass` (steering and pause fill, with alpha), `rim`, `icon`, `iconHeld`, `heldFill`, `brake`, `gas`. Breakfast: glass `0x161c26` at 55%, rim white at 80%, icon white, held fill white at 92% with icon `0x2b2118`, brake `0xcd3a30`, gas `0x269655`. `src/render/tiles.js` turns them into CSS custom properties, as for the panel.
- A unit test holds, for every world: each icon at least 3 to 1 against its button, held included, and the white rim at least 3 to 1 against the road. The first plan also held the pedal fills and the glass at 3 to 1 against the table, but the approved colours measure 1.8 (brake), 1.4 (gas), 2.7 (glass) and 2.5 (held key) there, so that rule is dropped rather than change the approved picture; shape, icon and the white rim tell the buttons apart.
- Corners: steering keys 18 pixels at Normal size, pedals 22 pixels at the top and 18 at the bottom, scaled with the size; a small solid shadow under each button gives the toy, pressable look.
- The pad gap stays as today; with gas bigger, the right pad is checked against the left pad at every size on the smallest landscape phone in the tests (568 by 320).
- With "reduce motion" on (the system's `prefers-reduced-motion`), a press only changes colour, with no shrink.
- The press look changes within one frame of the touch; the shrink takes 80 milliseconds.
- The Settings preview of the buttons uses the same look, so a size change shows the new buttons.
- Existing browser tests keep finding the buttons by their `data-control` names and labels; nothing about how they are found is weakened.
- A-026 in `docs/decisions/agent.md` records the button look as world data.
- The Settings screen's reserved space at the bottom follows the gas height, so the preview never covers the settings rows or Back at Large and Extra large.
- The pedals line up on their bottom edge; brake keeps its own height rather than stretching to gas's.
- A press shrinks an inner face, not the button itself, so the button's edge never moves away from a mouse pointer and lets go of gas.
- The SVG icons take no pointer events, so a touch always lands on the button.
- The white rim is held at 3 to 1 against the road, since the road passes under the buttons (see the unit test above).
- The pause button's press look is the steering key's: nearly white with a dark icon.
- Every shipped world must have a `buttons` entry, held by a unit test; a world without one falls back to the breakfast colours.
- Built after 07-01, as the epic orders it, since the world-colour path in `src/render/tiles.js` comes from there.
- 07-04 owns the preview buttons in Settings; 07-02 restyles the rest of Settings and leaves them alone.
- A keyboard press still does not light the on-screen button, as today.
- At Extra large on a 568 by 320 phone, gas reaches just above the middle of the screen at the right edge; this follows answer #4 (the size setting scales every button).

- The held look is a 92% shrink of the face; a held pedal is its colour mixed 18% with white; the face sits 4 pixels above the button's bottom edge for its small shadow.
- The pause button is 48 pixels, as before, and has no size setting.

## Answered by the owner (2026-12-13)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Shape | Toy-like: rounded-square steering keys with chevrons, gas and brake as pedals |
| 2 | Colours | Gas green, brake red, steering neutral; shape and icon differ too. Steering became dark glass in the approved picture |
| 3 | Themed by the world | Yes, from the world's data |
| 4 | Gas bigger than brake | Yes, about 1.25 times the chosen size and taller, at the outer edge |
| 5 | Press feedback | Shrink a little and light up; no vibration |
| 6 | Pause button | Restyled in the same style |
| 7 | Owner looks first | The owner approved the picture instead; it is the reference, and the build is not `guarded` |

## Acceptance scenarios
- **The look.** Given a race on both emulated phones at Normal size, when it starts, then the steering keys are rounded squares, brake and gas are taller than wide, gas is wider and taller than brake and sits at the outer edge, and each has its world colour (browser test).
- **Drawn icons.** Given a race, when the buttons show, then each driving button and the pause button hold an SVG icon and no text characters (browser test).
- **Readable.** Given every world, when its button colours are checked, then icons and the rim meet 3 to 1 as in "Decided by the agent" (unit test).
- **A test world themes them.** Given the test-only world with its own button colours, when a race starts, then the buttons use them (browser test).
- **A press.** Given a race, when gas and left are held, then the left key's fill is the held fill and gas is scaled below 1; when they are let go, both return (browser test).
- **Reduce motion.** Given "reduce motion" on, when gas is held, then its colour changes and its size does not (browser test).
- **Every size fits.** Given each of the four sizes on a 568 by 320 screen, when a race starts, then every button is at least 44 by 44 pixels, the pads do not overlap and all are inside the screen (browser test).
- **Works as before.** Given a race, when each button is held alone and together, then the car does what it did before, and on a PC the four buttons are hidden (existing browser tests pass).
- **Settings preview.** Given Settings, when a size is chosen, then the preview shows the new buttons at that size (browser test).

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] [[driving]], [[settings]] and [[look]] in `docs/current/` describe the new buttons
- [x] `make check` passes

## Status notes
- 2026-12-18: the owner accepted that how the buttons feel under a thumb stays a later pass, a new spec if they are ever retuned; the owner played the game and confirmed the manual checks are done.
