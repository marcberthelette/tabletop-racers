---
type: spec
status: Specified
epic: "03"
updated: 2026-12-13
---
# Spec 03-01: play with the keyboard

**Status:** Specified — 2026-12-13
**Epic:** [[epic-03]]
**Pass:** later

## Outcome
On a PC, a player drives with WASD or the arrows, pauses with Esc or P, starts the chosen race with Enter, and sees no on-screen buttons. On a phone nothing changes.

## Out of scope
Remapping keys, gamepads, keyboard control of the builder or of dialogs, the setting that overrides when the buttons show ([[spec-03-02-settings]]).

## Business rules
- **Driving keys** (owner answer #2): W or ↑ is gas, S or ↓ is brake, A or ← is left, D or → is right. Z (gas) and X (brake) keep working. Keys are matched by where they sit on the keyboard, not by their letter, so the same four keys work on any layout (ZQSD on a French keyboard).
- Keys and on-screen buttons can be used together; a control is held while any key or finger holds it, as today.
- **Pause:** Esc or P during a race pauses it, as the pause button does; on the pause menu, Esc or P resumes it.
- **Enter** on the menu starts the chosen race, as the Race button does. When a button has the keyboard focus, Enter does what that button does instead.
- A driving key never scrolls the page or moves focus during a race.
- **Which controls show** (owner answer #3): the on-screen driving buttons show only when the device's main pointer is a touch screen. The pause button always shows.
- When the driving buttons are hidden, the countdown shows the hint "Arrows or WASD to drive · Esc to pause".
- On a phone, everything works and looks as before.

## Decided by the agent
- Keys are read from the key's position (`KeyboardEvent.code`): `KeyW`, `KeyA`, `KeyS`, `KeyD`, the four arrows, `KeyZ` and `KeyX`.
- "Main pointer is a touch screen" is the CSS media query `(pointer: coarse)`, read when a race starts; a touchscreen laptop counts as a PC (its main pointer is the trackpad), and [[spec-03-02-settings]] gives it a way to show the buttons.
- Esc or P resumes from the pause menu as well as pausing, because players expect the same key to toggle it.
- The hint is one line under the countdown and goes with "Go".
- Keys held while the race is paused or before "Go" do nothing, as the buttons do today.

## Answered by the owner (2026-12-13)
| # | Question | Answer |
| --- | --- | --- |
| 2 | PC keys | WASD and the arrows drive, by key position; Z and X stay; Esc or P pauses; Enter starts the race from the menu |
| 3 | PC or phone | The on-screen buttons hide when the main pointer is not a touch screen; Auto, Always, Never comes with settings |

## Acceptance scenarios
- **WASD drives.** Given a race after "Go", when W is held, then the car speeds up; when A or D is held as well, it turns left or right; when S is held, it slows (browser test).
- **Arrows still drive.** Given a race after "Go", when ↑ and ← are held, then the car speeds up and turns left (browser test).
- **Any layout.** Given the key in the W position reports the letter "z" (a French keyboard), when it is held, then the car speeds up (unit test on the key map).
- **Esc pauses and resumes.** Given a race, when Esc is pressed, then the pause menu shows; when Esc is pressed again, the race goes on. The same with P (browser test).
- **Enter races.** Given the menu with a track chosen and no button focused, when Enter is pressed, then that race starts (browser test).
- **No scrolling.** Given a race, when the arrow keys are pressed, then the page does not scroll (browser test).
- **PC shows no driving buttons.** Given a desktop browser with a mouse and no touch screen, when a race starts, then the four driving buttons are hidden, the pause button shows, and the countdown shows the keyboard hint (browser test).
- **Phone unchanged.** Given the emulated Android and iPhone, when a race starts, then the four driving buttons show and there is no keyboard hint (browser test).

## Definition of done
- [ ] Each scenario passes as a test, written first; the desktop browser is set inside the test file, so the Playwright configuration does not change
- [ ] [[driving]] and [[racing]] in `docs/current/` describe the keys, the hint and when the buttons show
- [ ] `make check` passes
