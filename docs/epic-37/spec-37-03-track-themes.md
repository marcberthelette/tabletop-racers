---
type: spec
status: Complete
epic: "37"
updated: 2026-12-30
---
# Spec 37-03: track themes

**Status:** Complete — 2026-12-30
**Reviewed:** 2026-12-30 · Model: Sonnet · Effort: medium · Size: medium
**Epic:** [[epic-37]]
**Pass:** later: changes something shipped
**Deliverable:** frontend: the table and track drawn in the theme kept on the phone
**Guarded:** no (the size check it relies on changes in [[spec-37-02-car-themes]])

## Outcome
The floor, table, road, items and track pictures are drawn in any of the 11 track themes.

## Out of scope
The screen that picks a theme ([[spec-37-04-theme-screen]]), the themes' sample tracks, menus, buttons, start lights, confetti, track names and anything about driving.

## Contract
**Needs:** [[spec-37-02-car-themes]] gives the download check with a limit per themed folder.

**Provides:** to [[spec-37-04-theme-screen]]:
- `THEMES` in `src/game/worlds.js`: each theme's ID and name, `classic` first, then `cartoon`, `clay`, `comic`, `cyberpunk`, `pixel`, `realistic`, `retro`, `sketch`, `watercolour`, `wood`;
- the kept choice: `theme` in the phone's settings entry (no format change); missing or unknown reads as `classic`;
- `themedWorld(id)` in `src/game/worlds.js`: the world of a theme (an unknown ID gives Classic): the breakfast table with the theme's art folder and its colours (`table`, `rim`, `edge`, `shadow`, `floor`).

The files move from `themes/worlds/<id>/` to `src/assets/worlds/<id>/`, the same names as `worlds/breakfast`, which is Classic.

## Business rules
- A theme changes drawing only: grip, speeds, spills, hitboxes, props' places, times, track codes and boards are those of the breakfast table.
- The chosen theme is used by the race (solo, lobby and tournament), the builder, its test drive and every track picture.
- It is never sent to the server; each player in a lobby sees their own.
- The first load fetches no theme but the chosen one. Each themed folder is at most 60 KB gzipped.
- A chosen theme that cannot be loaded draws Classic, and the kept choice does not change.

## Decided by the agent
- A theme's colours live in `src/game/worlds.js`, the one place; its `theme.json` goes. Its `layout.json` stays in `themes/`, unused.
- The menu, buttons, start lights and confetti stay Classic in every theme: no theme has art or colours for them.
- A theme that fails to load falls back to Classic without a message.
- 60 KB gzipped per track theme.
- `THEMES` entries are `{ id, name }`, with each name from its `theme.json` and "Classic"; themed worlds stay out of `WORLDS`, which is loaded at start.
- The chosen theme is loaded before the first scene that uses it, files and colours together, and a failure is tried again at the next scene.
- Where the open table's course dots, the countdown text or the builder's grid are hard to see on a light theme, its `edge` colour is darkened or a shadow added: cartoon, clay, comic, retro, sketch, watercolour and wood take their road colour for the course dots.

## Acceptance scenarios
- **Themed race.** Given `theme: "pixel"`, when a race starts, then the floor, table, pieces and items are drawn from `worlds/pixel`.
- **Pictures and builder.** Given `pixel`, then the builder and the track pictures use its files and colours.
- **Same race.** Given the same track and inputs, then the car's positions and the time are the same in every theme.
- **Only when needed.** Given Classic, then no themed world file is requested.
- **Failed load.** Given the theme cannot be fetched, then the game plays in Classic and keeps the choice.
- **All themes.** Every theme's folder has the files the loader lists.

## Definition of done
- [x] each scenario passes as a test, written first
- [x] `docs/current/look.md` describes the themes
- [x] `make check` passes
