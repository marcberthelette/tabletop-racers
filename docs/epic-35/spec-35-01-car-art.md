---
type: spec
status: Specified
epic: "35"
updated: 2026-12-30
---
# Spec 35-01: car art files

**Status:** Specified — 2026-12-30
**Epic:** [[epic-35]]
**Pass:** later: changes something shipped
**Deliverable:** art assets
**Guarded:** no
**Reviewed:** 2026-12-30 · Model: Sonnet · Effort: medium · Size: small

## Outcome
The car exists as SVG files that look like today's code-drawn car. Nothing on screen changes yet.

## Out of scope
New or better art (a later epic), a theme picker, interface art (buttons, icons, start lights, menus: a later epic), and any change to driving, collisions or times.

## Contract
Provides: [[spec-35-02-car-from-files]] draws from these files; [[spec-35-03-track-art]] uses the plain-shapes test. Needs: none. Folder `src/assets/cars/toy/`.

Every file: `viewBox="-0.14 -0.18 0.28 0.36"` (tiles from the car's middle, nose up), `width="143.36" height="184.32"` (512 pixels a tile), except the flame.

| File | Holds | Recoloured |
| --- | --- | --- |
| `wheels.svg` | the four wheels | no |
| `body.svg` | the body, `#ffffff` | primary colour |
| `pattern-single.svg`, `pattern-double.svg`, `pattern-cross.svg` | that pattern, `#ffffff` | secondary colour |
| `top.svg` | windscreens, lamps and their rims | no |
| `silhouette.svg` | the car without lamps (wheels, body, windscreens), all `#ffffff` | board ghost colour |
| `shadow.svg` | the soft shadow, black with its opacities, not offset | no |
| `flame.svg` | one boost puff; `viewBox="-0.03 -0.04 0.06 0.08"`, `width="30.72" height="40.96"` | no |

Shapes and numbers are those of `TOY_CAR.parts`, `patternParts` (`src/game/cars.js`) and the shadow and flame in `src/render/scene.js`. Draw order: shadow, wheels, body, pattern, top.

## Business rules
- A file holds plain shapes only (`svg`, `g`, `rect`, `circle`, `ellipse`, `path`, `polygon`): no `id`, `style`, `text`, `script`, image or link to anything outside itself.
- In a recoloured file every fill and stroke is exactly `#ffffff`.
- Each file is at most 20 KB.

## Decided by the agent
- SVG, so it stays sharp at any zoom and a theme can replace it.
- One folder per car model, separate from the worlds' art.
- Files are written once from today's numbers and committed; they are edited as art afterwards, so no generator is kept.
- A unit test holds the file list, the view boxes and the rules above.
- The test allows only geometry and paint attributes, plus `xmlns`, so no event handler can get in.
- Every shape in a recoloured file states its `fill` (`#ffffff` or `none`); any line is a `path`.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Should the specs list what they need from earlier ones? | Yes (epic review) |

## Acceptance scenarios
- **Complete.** Given the car folder, when the test reads it, then every file in the table exists with its view box and size.
- **Plain.** Given a file with a `script`, `id` or outside link, when the test runs, then it fails and names the file.
