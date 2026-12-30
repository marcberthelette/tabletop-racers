---
type: spec
status: Complete
epic: "35"
updated: 2026-12-30
---
# Spec 35-02: cars drawn from the art files

**Status:** Complete — 2026-12-30
**Epic:** [[epic-35]]
**Pass:** later: changes something shipped
**Deliverable:** frontend
**Guarded:** no
**Reviewed:** 2026-12-30 · Model: Sonnet · Effort: medium · Size: medium

## Outcome
Every car in the game is drawn from the files of 35-01, so replacing a file changes the car with no code change.

## Out of scope
New or better art (a later epic), a theme picker, interface art (buttons, icons, start lights, menus: a later epic), and any change to driving, collisions or times. Track, table and items (35-04, 35-06).

## Contract
Needs: [[spec-35-01-car-art]] gives the files. Provides: [[spec-35-04-track-from-files]] and [[spec-35-06-table-items-from-files]] use the loader; [[spec-35-05-table-item-art]] counts toward the folder's size limit.

- A car's data names its art folder (`art: "toy"`); a world's data names its own (`art: "breakfast"`, under `src/assets/worlds/`). A `folder` below is the path under `src/assets/`: `cars/toy`, `worlds/breakfast`.
- One loader, `src/render/art.js`: `loadArt(folders)` fetches every file of those folders once, each address carrying the build's version; `artSvg(folder, name)` then returns a file's text at once. The file names of a folder are listed in code beside the loader, and a test compares each list with its folder.
- `artTexture(folder, name)`, in the same module, returns the race's texture of a file, made once at start at 512 pixels a tile with mipmaps on. [[spec-35-04-track-from-files]] and [[spec-35-06-table-items-from-files]] use it and make no textures their own way.
- The race (PixiJS) makes a texture from a file's text. The pictures put the text inside their own SVG, with the root's `x`, `y`, `width` and `height` set to its view box, in tiles. Every car texture, for every body and pattern colour, is made at start, so showing a scene waits for nothing. A recoloured file takes its colour in place of `#ffffff`.

## Business rules
- All art is loaded before the first screen that draws it. If a file fails to load, a message names it and offers a retry; nothing is drawn half.
- All 48 looks, the computer's cars, friends' cars, both ghosts, the Car screen and the car markers use the files, with the same opacities as today.
- Lamp positions stay in the car's data: brake and reversing glow and headlight beams are still drawn by code.
- No art is read or a texture made while a race runs; textures are shared between cars of one look.
- The build holds no code that draws the car's body, pattern, shadow or flame from shapes.

## Decided by the agent
- All art loads at start, not race by race: it is small, and no screen then waits.
- Art of one folder is limited to 300 KB in total, held by a unit test.
- The board ghost is one flat blue silhouette.
- Handling, hitbox `length` and `width` stay in the car's data; art never changes them.
- A recoloured file is one white texture tinted, with mipmaps on so a small car does not shimmer.
- A theme that moves the lamps also changes their positions in the car's data.
- A second load or a double tap on Retry fetches nothing twice; Retry fetches only the files that failed, and a fetch that hangs times out into the same message.
- The own ghost and friends' cars stay faded layer by layer, as today.
- Unit and browser tests that compare `parts` check the look and the files drawn instead; the car-against-road contrast check is kept.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Should there be one shared function that makes race textures (512 pixels a tile, mipmaps)? | Yes (epic review) |
| 2 | Should the specs list what they need from earlier ones? | Yes (epic review) |
| 3 | Who adds file names to the loader's list? | 35-04 the track files, 35-06 the rest; a test compares list and folder (epic review) |

## Acceptance scenarios
- **Same look.** Given the default look, when a race starts, then the car looks as before (before and after pictures in the pull request).
- **Looks.** Given green with a yellow cross, when the Car screen and a race are shown, then both show it.
- **Swap.** Given a changed `top.svg`, when the game is built, then the race and the Car screen show the change.
- **Failure.** Given one car file that does not load, when the game opens, then the message names it and Retry loads it.

## Accepted without formal verification
Accepted by the owner on 2026-12-30, when the epic closed.
- Same look: compared in Chromium only; no before and after pictures in the pull request.
