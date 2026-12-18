---
type: spec
status: Complete
epic: "03"
updated: 2026-12-18
---
# Spec 03-01: play with the keyboard

**Status:** Complete — 2026-12-13
**Epic:** [[epic-03]]
**Deliverable:** keyboard play in `src/input/controls.js`: WASD and arrows, Esc or P to pause, Enter to start, and no driving buttons when the main pointer is not a touch screen.
**Pass:** later

## Outcome
On a PC, a player drives with WASD or the arrows, pauses with Esc or P, starts the chosen race with Enter, and sees no on-screen driving buttons; the pause button stays. On a phone without a keyboard nothing changes.

## Out of scope
Remapping keys, gamepads, keyboard control of the builder or of its dialogs (only the delete question is in scope), the setting that overrides when the buttons show ([[spec-03-02-settings]]).

## Contract
**Provides:** the keys read by position (`KeyboardEvent.code`) and the rule that the driving buttons show only when `(pointer: coarse)` matches, read when a race starts. [[spec-03-02-settings]] can override that rule.

**Needs:** [[spec-02-02-drive]] for the controls and [[spec-02-03-race]] for the pause menu. Written after the build, from the code as shipped.

## Business rules
- **Driving keys** (owner answer #2): W or ↑ is gas, S or ↓ is brake, A or ← is left, D or → is right. Z (gas) and X (brake) keep working. Keys are matched by where they sit on the keyboard, not by their letter, so the same four keys work on any layout (ZQSD on a French keyboard).
- Keys and on-screen buttons can be used together; a control is held while any key or finger holds it, as today.
- **Pause:** Esc or P during a race pauses it, as the pause button does; on the pause menu, Esc or P resumes it.
- **Enter** on the menu starts the chosen race, as the Race button does (owner answer #10).
- **Tab and Enter** work every menu button, Delete track included: a button reached with Tab does its own action on Enter. A button that only has focus because it was clicked or tapped does not stop Enter from starting the race.
- **The pause and finish screens** (owner answer #12): Tab and Enter work their buttons the same way (Resume, Restart, Menu; Race again, Menu). Enter alone, with no button reached by Tab, does nothing there.
- **The delete question** (owner answer #13), opened by Delete track or by the saves notice's "Delete it": Tab and Enter work its Delete and Cancel buttons, and Esc means Cancel. Nothing is focused when it opens, so Enter alone deletes nothing.
- A driving key never scrolls the page or moves focus during a race.
- **Which controls show** (owner answer #3): the on-screen driving buttons show only when the device's main pointer is a touch screen. The pause button always shows.
- When the driving buttons are hidden, the countdown shows the hint "Arrows or WASD to drive · Esc to pause" (owner answer #11).
- On a phone, everything works and looks as before.

## Decided by the agent
- Keys are read from the key's position (`KeyboardEvent.code`): `KeyW`, `KeyA`, `KeyS`, `KeyD`, the four arrows, `KeyZ` and `KeyX`.
- "Main pointer is a touch screen" is the CSS media query `(pointer: coarse)`, read when a race starts; a touchscreen laptop counts as a PC (its main pointer is the trackpad), and [[spec-03-02-settings]] gives it a way to show the buttons.
- Esc or P resumes from the pause menu as well as pausing, because players expect the same key to toggle it.
- The hint is one line under the countdown and goes with "Go".
- Keys held while the race is paused or before "Go" do nothing, as the buttons do today.
- Driving keys, Esc and P act only on the race screen; the browser's own key behaviour is blocked only there, so typing in the track-name box works (today Z, X and the arrows are blocked everywhere, probably breaking that box: unconfirmed, fixed by this).
- Keys pressed with Ctrl, Alt or Meta are ignored, so Ctrl+P still prints and Ctrl+W still closes the tab.
- A held Esc, P or Enter that repeats is ignored, so it never flickers the pause or starts a race twice.
- Enter does nothing while the delete question or the saves notice is open, or when an unfinished track is chosen.
- Enter on a focused button is handled on key down, not with an extra click handler, so a tap never runs a button twice.
- All held keys are let go when the window loses focus, so the car is never left on gas; that alone does not pause (the race pauses only when the tab is hidden, as today).
- Esc or P during the countdown pauses, as the pause button does.
- Esc and P do nothing on the finish screen; in the builder none of these keys act (out of scope).
- Key-ups are always handled, on any screen, and every held key is cleared when a race starts, so a key released on another screen never leaves gas stuck on. Only key-downs and their `preventDefault` are limited to the race screen.
- A button counts as reached with Tab when it matches `:focus-visible`; a click or tap never makes it so.
- A button reached with Tab shows a visible focus ring in the game's style (today's CSS has none).
- Space on a button reached with Tab works like Enter, as buttons do everywhere.
- Enter and Space on a focused button call `preventDefault`, so the browser's own click never runs it a second time.
- The keys work on any device, a phone with a Bluetooth keyboard included; only whether the driving buttons show depends on the pointer.
- Key events sent while an input method is composing (`isComposing`) are ignored, so such typing never drives or pauses.
- Hidden driving buttons are hidden from the page (`display: none`), so Tab never lands on them.
- A-019 in `docs/decisions/agent.md` replaces A-008 with this key set.
- While the saves notice shows, only Enter with no button reached by Tab is stopped; buttons reached with Tab still work, the notice's OK and "Delete it" included, so a keyboard player can always dismiss it.
- Tab and Enter also work the pause button during a race.
- The pause and finish screens of a test drive from the builder follow the same rules; their button back to the builder counts like Menu.
- No key acts while "Turn your phone" shows, as today; a driving key is still noted as held, as the buttons are, so a control held through the pause stays held (an existing test needs it).
- One key-down handler decides from the screen showing when the key goes down and takes one action at most, so Enter on Menu never also starts a race on the menu it opens, and one Esc never pauses and resumes.
- Enter or Space acts only on a focused button that is visible on the current screen, so a button hidden after Tab reached it never runs on a stray Enter.
- A key going up always counts, whatever modifier is held and even while composing; only key-downs are filtered, so gas can never stay held.
- When Meta (Cmd) goes up, every held key is let go, because macOS sends no key-up for keys released while Cmd is down.
- Esc and P are matched by the key's letter, not its position, since P is chosen for its letter; driving keys stay matched by position.
- The desktop browser tests run under both Playwright projects (Chromium and WebKit, so desktop Safari is covered), with the configuration unchanged (A-018).
- Safari on a Mac skips buttons on Tab unless the player turns on "Press Tab to highlight each item"; the game leaves that setting alone and `docs/current/` says so (unconfirmed for current Safari).
- While the delete question is open, the menu and the saves notice behind it are `inert`, so Tab never reaches Race, Copy or Delete track behind it and a second question never stacks on the first.
- While the pause menu shows, the pause button and driving buttons behind it are `inert`.
- The driving buttons are never reached with Tab (`tabindex="-1"`) and no key presses them, so a key can never leave one held.
- Enter and Space call the button's action directly, never a made-up `pointerdown`.
- Enter and Space act only on a focused button that is visible and enabled.
- Every screen change drops focus, so each screen starts with nothing focused.
- When the delete question closes, focus returns to the button that opened it if it is still enabled, otherwise nowhere.
- The builder's "Discard changes?" question keeps working as today; only the delete question answers to keys.
- The one key-down handler that knows the screens lives in `src/main.js`; `src/input/controls.js` keeps the key map and the held keys.
- Pausing over and over to steady a lap is allowed: best times stay on this device, with no leaderboard.
- "Reached with Tab" is a focused button matching `:focus-visible` that was not the one last clicked or tapped, because Chromium makes any focused button match once a key is pressed.
- Keys are matched by position, so on a German keyboard the key labelled Y gives gas and the one labelled Z does not; W is the main gas key, so this is accepted.

## Answered by the owner (2026-12-13)
| # | Question | Answer |
| --- | --- | --- |
| 2 | PC keys | WASD and the arrows drive, by key position; Z and X stay; Esc or P pauses; Enter starts the race from the menu |
| 3 | PC or phone | The on-screen buttons hide when the main pointer is not a touch screen; Auto, Always, Never comes with settings |
| 9 | Does "the on-screen buttons hide" include the pause button? (review round 1) | No: only the driving buttons hide; the pause button stays |
| 10 | Should Tab and Enter work every menu button, Delete track included? (review round 1) | Yes, for a button reached with Tab; a button focused by a click or tap does not stop Enter from starting the race |
| 11 | Keep the countdown hint "Arrows or WASD to drive · Esc to pause"? (review round 1) | Yes, as written |
| 12 | Should Tab and Enter work the pause menu's buttons, and the finish screen's? (review round 2) | Yes, both, with the menu's rule; Enter alone does nothing there |
| 13 | Should the keyboard answer the "Delete …?" question that Tab and Enter can now open? (review round 3) | Yes: Tab and Enter work Delete and Cancel, Esc means Cancel, and nothing is focused when it opens |

## Acceptance scenarios
- **WASD drives.** Given a race after "Go", when W is held, then the car speeds up; when A or D is held as well, it turns left or right; when S is held, it slows (browser test).
- **Arrows still drive.** Given a race after "Go", when ↑ and ← are held, then the car speeds up and turns left (browser test).
- **Any layout.** Given the key in the W position reports the letter "z" (a French keyboard), when it is held, then the car speeds up (unit test on the key map).
- **Esc pauses and resumes.** Given a race, when Esc is pressed, then the pause menu shows; when Esc is pressed again, the race goes on. The same with P (browser test).
- **Tab and Enter.** Given the menu, when Tab reaches Copy and Enter is pressed, then Copy runs and no race starts (browser test).
- **Click then Enter.** Given a track was clicked on the menu, when Enter is pressed, then that race starts (browser test).
- **Typing a name.** Given the builder's Save dialog, when "Zax" is typed with the keyboard, then the name box reads "Zax" (browser test).
- **Browser keys kept.** Given a race, when Ctrl+P is pressed, then the race does not pause (browser test).
- **No double pause.** Given a race, when Esc is held down so it repeats, then the race is paused once and stays paused (browser test).
- **Let go on blur.** Given gas held with W, when the window loses focus, then gas is released and the race is not paused (browser test).
- **Pause screen by keyboard.** Given a paused race, when Tab reaches Restart and Enter is pressed, then the race restarts; when Enter alone is pressed on the pause menu, nothing happens (browser test).
- **Finish screen by keyboard.** Given the finish screen, when Tab reaches Race again and Enter is pressed, then a new race starts (browser test).
- **No stuck gas.** Given W was held when a race finished and released on the finish screen, when the next race reaches "Go", then the car does not move by itself (browser test).
- **Delete question by keyboard.** Given a saved track chosen, when Tab reaches Delete track and Enter is pressed, then the question shows with nothing focused; Enter alone deletes nothing; Esc closes it and the track is kept; Tab to Delete and Enter deletes it (browser test).
- **Cmd let go.** Given W held, when Meta goes down, W goes up and then Meta goes up, then gas is released (browser test).
- **Enter races.** Given the menu with a track chosen and no button focused, when Enter is pressed, then that race starts (browser test).
- **No scrolling.** Given a race, when the arrow keys are pressed, then the page does not scroll (browser test).
- **PC shows no driving buttons.** Given a desktop browser with a mouse and no touch screen, when a race starts, then the four driving buttons are hidden, the pause button shows, and the countdown shows the keyboard hint (browser test).
- **Phone unchanged.** Given the emulated Android and iPhone, when a race starts, then the four driving buttons show and there is no keyboard hint (browser test).

## Definition of done
- [x] Each scenario passes as a test, written first; the desktop browser is set inside the test file, so the Playwright configuration does not change
- [x] [[driving]] and [[racing]] in `docs/current/` describe the keys, the hint and when the buttons show
- [x] `make check` passes

## Status notes
- 2026-12-18: the owner played the game on real devices and confirmed the manual checks of this spec are done: Safari's Tab behaviour stays worded as in `docs/current/racing.md`, a note about a Safari setting the game leaves alone.
