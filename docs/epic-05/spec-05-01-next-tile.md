---
type: spec
status: Complete
epic: "05"
updated: 2026-12-18
---
# Spec 05-01: tint the next tile

**Status:** Complete — 2026-12-13
**Epic:** [[epic-05]]
**Deliverable:** the Next tile setting: `nextTile` in the settings entry (`src/storage.js`, `src/ui/settings.js`) and the yellow tint drawn on the next tile in `src/render/scene.js`.
**Pass:** first

## Outcome
With the new setting turned up, the tile the race is waiting for next is tinted on the track, so the player always sees where to go and, after "Missed a tile", which tile was missed.

## Out of scope
Tinting more than one tile, arrows or a route line, a gate drawn across the road, any change to how tiles count ([[racing]]), a tint in the builder's grid.

## Contract
**Provides:** `nextTile` in the settings entry (`0 | 20 | 40 | 60`, any other value reads as 0), kept on this device. [[spec-05-02-dim-next-tile]] extends its range below zero.

**Needs:** `nextTile({ mode, path, state })` of [[spec-02-03-race]] for which tile is next, and [[spec-03-02-settings]] for the screen. Written after the build, from the code as shipped.

## Business rules
- **What counts today, unchanged:** a tile counts when the middle of the car enters its square, and only the next tile in race order can count. The lap counts when the line is crossed with every tile counted.
- **What is shown** (owner answer #1): the next tile the race is waiting for is tinted, the whole square. Once every tile of the lap (or of the A to B run) is counted, the tinted tile is the one with the line: the start/finish or finish tile.
- **The setting** (owner answer #2): a new row in Settings, "Next tile", chooses how strong the tint is as a percentage. 0% is the default and reads "Off": no tint at all.
- After "Missed a tile", the tint stays on the missed tile until it is passed.
- The tint never changes the race: times, laps, best times and ghosts are the same at every setting.
- It shows in every race, the builder's test drive included, from the countdown on; it is hidden while the car is falling.
- A change shows at once, also from the pause menu, and is kept on this device like the other settings.

## Decided by the agent
- The steps are Off, 20%, 40% and 60%, as a row of choice buttons like the other settings (easier to hit than a slider); above 60% the tint would hide the road's markings.
- The tint is yellow (`0xffd166`, the game's focus colour), drawn over the tile's square above the track and below the props, the ghost and the car, at the chosen opacity.
- Saved in the existing settings entry as `nextTile: 0 | 20 | 40 | 60`; an entry without it, or with any other value, reads as 0. No format version change: an unknown or missing value already falls back to its default (A-016).
- Which tile is tinted comes from a pure function in `src/game/` (the race state in, a tile or none out), so unit tests cover it; `src/render/` draws one rectangle, moved when the tile changes, creating nothing new each frame.
- During the countdown the tint is on the first tile to pass (the one after the start).
- `window.__game` (under `?test`) reports the tinted tile, or none.
- `set()` in `src/storage.js` skips a write when nothing changed; that check compares `nextTile` too, so changing only the tint is saved.
- A tab still running the older game drops `nextTile` on its next write, so the tint goes back to Off; accepted, since it fails safe.
- The scene redraws when the tinted tile or the opacity changes, as well as the car's pose or the screen (A-014), so a change from the pause menu shows at once.
- No tint on the finish screen; while paused the tint stays, as part of the frozen race.
- After a fall the tint returns with the car on the next tile to pass; on an A to B track that is the finish tile even if the car fell just before it.
- Which tile follows the race's own count: in a lap race the start/finish tile once every other tile is passed; in A to B the finish tile once it is the one left.
- A tinted run saves its best time like any other: the tint shows the way, it adds no shortcut.
- With a third row the Settings screen needs the room: Back moves to the bottom middle, between the two preview pads (found while building).
- `docs/current/settings.md` gets the row and the saved entry `{ v: 1, size, controls, nextTile }`; `docs/current/racing.md` gets the tint.

## Answered by the owner (2026-12-13)
| # | Question | Answer |
| --- | --- | --- |
| 1 | What is shown? | The next tile the race is waiting for is tinted |
| 2 | How is it chosen? | A setting: how strong the tint is, as a percentage; 0 means off, is the default and reads "Off" |

## Acceptance scenarios
- **Off by default.** Given settings never changed, when a race starts, then no tile is tinted and Settings shows "Off" chosen in the Next tile row (browser test).
- **Follows the race.** Given a lap race, when each tile is counted in turn, then the tinted tile is always the next one in race order, and after the last tile it is the start/finish tile (unit test).
- **A to B.** Given an A to B race, when every tile before the finish is counted, then the finish tile is tinted (unit test).
- **Shows the missed tile.** Given a lap where a tile is skipped, when "Missed a tile" shows, then the skipped tile is the tinted one (unit test).
- **None while falling.** Given a car falling off the table, when it falls, then no tile is tinted until it is back (unit test).
- **Seen on a phone.** Given Next tile at 40%, when a race starts on both emulated phones, then one tile is tinted at 40% and it moves on as the car passes it (browser test).
- **From the pause menu.** Given a paused race, when Next tile is set to 60% and the race resumes, then the tint is at 60% at once (browser test).
- **Kept.** Given 20% chosen, when the game is reloaded, then Settings shows 20% and races tint at 20% (browser test).
- **Bad saved value.** Given a saved settings entry with no `nextTile` or a value such as 35, when the game opens, then Next tile is Off and the other settings are kept (unit test).
- **Never changes the race.** Given the same controls, when a race is run at Off and at 60%, then the times are the same (unit test).

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] [[settings]] and [[racing]] in `docs/current/` describe the setting and the tint
- [x] `make check` passes
