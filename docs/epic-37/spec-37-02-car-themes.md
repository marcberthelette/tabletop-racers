---
type: spec
status: Complete
epic: "37"
updated: 2026-12-30
---
# Spec 37-02: car themes

**Status:** Complete — 2026-12-30
**Reviewed:** 2026-12-30 · Model: Sonnet · Effort: medium · Size: medium
**Epic:** [[epic-37]]
**Pass:** later: changes something shipped
**Deliverable:** frontend: the car drawn in the theme its look names, and the look's theme kept and sent
**Guarded:** yes, the guardrails: the download size check (`scripts/budget.mjs`) changes

## Outcome
A car is drawn in any of the 21 car themes, in races and pictures, for the player and their friends. A phone downloads a theme only when it needs it.

## Out of scope
The screen that picks a theme ([[spec-37-04-theme-screen]]), new art, and handling.

## Contract
**Needs:** [[spec-37-01-style-server]] gives `STYLES` and `look.style`.

**Provides:** to [[spec-37-04-theme-screen]]:
- the look kept on the phone (the settings entry's `look`) has `style`; a missing or unknown one reads as `classic`;
- `carSvg(car)` draws any theme, once `loadArt([folder])` (`src/render/art.js`, which rejects on failure) has loaded its folder; `loadArtOrAsk`, which asks to retry until it works, stays for Classic only;
- a theme's art folder: `cars/toy` for Classic, else `cars/<style>`.

**Provides:** to [[spec-37-03-track-themes]]: `scripts/budget.mjs` with both themed limits, 15 KB per car folder and 60 KB per world folder under `src/assets/worlds/` other than `breakfast`.

The files move from `themes/cars/<style>/` to `src/assets/cars/<style>/`: those of `cars/toy`, with one `livery.svg` (tinted the second colour) in place of the three pattern files.

## Business rules
- A theme changes drawing only: size, hitbox, lamp positions, handling and times are today's.
- On a themed car, `pattern: "none"` draws no livery; any other pattern draws it. The pattern word is kept, so Classic shows it again.
- The first load fetches no themed car but the player's own. The download check counts everything but the themed folders against today's 500 KB, and each themed folder against its own limit, gzipped: 15 KB for a car, 60 KB for a track.
- Nothing is drawn with a file missing. A theme that cannot be loaded draws Classic for that scene, and the kept choice does not change.
- The player's theme is loaded before their car is drawn; a lobby member's when the lobby gives the look. One not loaded when the scene is built is Classic for that race.
- Every theme's lamps are painted where the glow and beams come from.
- The account rules of [[spec-13-02-look-on-account]] cover `style`; a `classic` chosen on the phone is sent.

## Decided by the agent
- Computer cars take the player's theme with their own three colours, so the grid matches.
- The player's own ghost takes their theme; a board ghost stays the flat blue shape.
- A theme that fails to load falls back to Classic without a message, so a race never waits on an optional file.
- 15 KB gzipped per car theme.
- `makeCar(look)` picks the folder, and Classic when it is not loaded; a failed theme is tried again at the next scene.
- The stored-look comparison includes `style`, so a theme-only change is saved.
- A login to an account whose look has no `style` gives Classic.
- Flames come from the car's theme; the board ghost keeps the Classic silhouette.
- A theme is loaded at the start of the game, when it is chosen or comes with a login, and for lobby members in the room; the start waits for it, at most the 15 s a file may take.

## Acceptance scenarios
- **Themed race.** Given a kept look with `pixel`, when a race starts, then the car, the own ghost and computer cars are drawn from `cars/pixel`.
- **Design off.** Given `pixel` and pattern none, then no livery is drawn.
- **Only when needed.** Given a Classic look, when the game loads and a race starts, then no themed car file is requested.
- **Friend.** Given a lobby member with `candy`, when the race is drawn, then their car is from `cars/candy`.
- **Failed load.** Given the theme's files cannot be fetched, when a race starts, then the car is Classic and the kept look still says the theme.
- **Account.** Given a logged-in player with `pixel` kept, then the server holds `pixel`, and another phone logging in shows it.
- **All themes.** Every theme's folder has the files the loader lists and lamps at the car's positions.
- **Size.** `make check` fails when a themed folder or the rest of the site passes its limit.

## Definition of done
- [x] each scenario passes as a test, written first
- [x] `docs/current/look.md` describes the themes
- [x] `make check` passes
