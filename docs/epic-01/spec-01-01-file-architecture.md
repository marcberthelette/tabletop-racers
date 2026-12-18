---
type: spec
status: Complete
epic: "01"
updated: 2026-12-18
---
# Spec 01-01: File Architecture

**Status:** Complete — 2026-12-12
**Epic:** [[epic-01]]
**Pass:** first: it built the layout before anything else shipped.
**Deliverable:** the folder layout and the architecture gate that keep the rules, the drawing and the touch input apart.

## Outcome
A new game has a fixed layout in which the rules, the drawing and the touch input are separate, so each can be tested alone.

## Out of scope
Sound, saving progress, menus.

## Contract
**Provides** (to every later spec): the tree under "Layout", and the gate in `tests/gates/architecture.test.js` that fails when `src/game/` uses a clock, `Math.random`, a browser global or the engine, or when a file outside `src/render/` imports the engine.

**Needs:** nothing. Written after the build, from the code as shipped.

## Business rules
- `src/game/` imports only itself and uses no browser, clock or chance.
- Only `src/render/` imports the engine.
- The site is plain files: `make build` copies, nothing bundles.

## Decided by the agent
- None recorded: the owner chose the layout. Written after the build.

## Acceptance scenarios
- **Layout.** Given a fresh scaffold, when it is listed, then it has the tree below and `make check` passes.
- **Boundary.** Given `src/game/` using `Math.random`, when `make check` runs, then it fails.

## Definition of done
- [x] The tree below exists after scaffolding
- [x] The architecture gate fails on a banned import or global in `src/game/`

## Layout
```
index.html           importmap, viewport
src/
├── main.js          clock, screen, touch; test hook with ?test
├── style.css
├── game/            rules: game.js, world.js, rng.js, layout.js
├── input/           touch.js
└── render/          scene.js (the engine)
tests/unit/          node:test, rules
tests/gates/         architecture
e2e/                 Playwright on Pixel 7 and iPhone 14
scripts/             serve, build, budget, vendor
docs/                the usual hierarchy
```
