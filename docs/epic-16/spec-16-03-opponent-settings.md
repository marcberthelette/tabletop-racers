---
type: spec
status: Specified
epic: "16"
updated: 2026-12-22
---
# Spec 16-03: opponent sliders

**Status:** Specified — 2026-12-22
**Epic:** [[epic-16]]
**Pass:** first
**Deliverable:** frontend: two sliders on the Settings screen

## Outcome
A player can choose in [[settings]] to race against 1 to 3 computer cars, at Easy, Medium or Hard.

## Out of scope
Storing the values, their defaults and what they do in a race ([[spec-16-02-opponent-cars]]), a choice on the menu, different levels in one race.

## Contract
Needs: [[spec-16-02-opponent-cars]] gives `opponents` (0, 1, 2 or 3; default 0) and `level` (`"easy"`, `"medium"`, `"hard"`; default `"medium"`) from `createSettings().get()`, written with `set({ opponents })` and `set({ level })`; a race that reads the choice from the settings held in memory; and the test hook `window.__game.opponents()`. The stops follow `MAX_OPPONENTS` and `OPPONENT_LEVELS` of [[spec-16-01-opponents]].

Provides: two range inputs, `#slide-opponents` in `#row-opponents` with its value in `#opponents-value`, and `#slide-level` in `#row-level` with its value in `#level-value`. No other spec builds on them.

## Business rules
- **Opponents** has four stops, shown as None, 1, 2, 3. **Opponent level** has three: Easy, Medium, Hard.
- Both behave as the other sliders ([[spec-07-06-settings-sliders]]): the name on the left, a tick at every stop, the value in bold on the right and spoken to a screen reader, a tap anywhere on the line, arrow keys, saved when the handle is let go, and the same 300 ms tap guard.
- The choice is kept across races and reloads; with storage off it applies until the game closes, with no error.

## Decided by the agent
- **The choice lives in Settings,** as two sliders like the others, not on the menu: the card has no room left (nothing in it scrolls) and the Race button's second line is already cut for long names. Easy to move to the menu later if you want it one tap away.
- **They come last,** after Next tile. On a short phone the rows scroll inside the panel, as they do today.
- **Opponent level always shows,** also with Opponents at None.
- **No note about a paused race:** a change there applies at the next start ([[spec-16-02-opponent-cars]]).
- **A tab still on the old version** may drop the two values when it saves another setting; accepted, as for Next tile.
- **A swipe that starts on a slider line** behaves as on the other sliders.
- **The existing test** that counts two sliders in Settings (`e2e/settings-sliders.spec.js`) counts four.

## Acceptance scenarios
All are browser tests.
- **Defaults.** Given nothing stored, when Settings opens, then Opponents reads None and Opponent level reads Medium.
- **Choosing.** Given Opponents 2 and level Hard chosen, when the game is reloaded, then both are still chosen, and the next race has 2 opponents.
- **Keyboard.** Given a focused Opponents slider, when an arrow key is pressed, then it moves one stop and the choice is saved.
- **Storage off.** Given storage off and Opponents 2 chosen, when a race starts, then it has 2 opponents.
- **Short phone.** Given a 640 by 320 phone, when Settings opens, then both rows can be scrolled to and used, and the page does not scroll.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] [[settings]] in `docs/current/` describes the two sliders, and `docs/product_overview.md` no longer lists computer opponents as not yet
- [ ] `make check` passes
