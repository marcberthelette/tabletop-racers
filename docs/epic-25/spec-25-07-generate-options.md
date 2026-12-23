---
type: spec
status: Specified
epic: "25"
updated: 2026-12-23
---
# Spec 25-07: generate options

**Status:** Specified — 2026-12-23
**Epic:** [[epic-25]]
**Pass:** later: changes the shipped Generate button
**Deliverable:** the frontend: the panel behind Generate and remembering the choices
**Guarded:** no

## Outcome
Tapping Generate shows Length and Road; the player picks and gets that kind of track.

## Out of scope
A seed to type or share, more settings, options anywhere but the builder.

## Contract
Needs: [[spec-25-06-generator-rules]] gives `generateLap(seed, current, { length, road })`; [[spec-25-05-builder-pieces]] so the result can be edited.
The settings entry `tabletop-racers:settings` gains `genLength` (`small`, `medium`, `long`) and `genRoad` (`skinny`, `wide`, `both`). Additive.

## Business rules
- Generate opens a panel: **Length** (Small, Medium, Long), **Road** (Skinny, Wide, Both), a Generate button and a way to close it. Closing changes nothing.
- The first time, Medium and Both are picked; a missing or unknown saved value reads as these.
- The choices are kept when the panel's Generate is tapped, also if the player then keeps editing.
- "Replace the tiles on the grid?" is asked after the panel's Generate, as today's rule says.
- The panel fits 568 by 320 with buttons at least 44 pixels.

## Decided by the agent
- The panel is a small card like More, shut by its close button or a tap outside.
- Under `?test`, `window.__game.generate(seed)` skips the panel and uses the saved choices.
- `genLength` and `genRoad` are written only once chosen, are read one by one, and count in the settings' "changed" check.
- Taps are ignored for 300 ms after the panel opens or closes, and Esc closes it.
- The panel closes before "Replace the tiles?" is asked. Flip and waypoint modes turn off only when a track is generated.
- Browser tests that tap Generate go through the panel.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Where do the options show? | A panel on tapping Generate, remembering the last picks |
| 2 | What is picked the first time? | Medium and both |

## Acceptance scenarios
- **First time.** Given no saved choice, when Generate is tapped, then Medium and Both are picked.
- **Generate.** Given Small and Wide, when generated, then a small all-wide lap is on the grid and Race is enabled.
- **Remembered.** Given a choice, when the page reloads, then the panel shows it.
- **Close.** Given the panel, when closed, then the grid is unchanged.
- **Edited grid.** Given placed tiles, when the panel's Generate is tapped, then it asks before replacing them.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] [[builder]] and [[settings]] in `docs/current/` describe it
- [ ] `make check` passes
