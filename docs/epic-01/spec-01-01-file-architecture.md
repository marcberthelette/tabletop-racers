---
type: spec
status: Specified
epic: "01"
updated: 2026-12-11
---
# Spec 01-01: File Architecture

**Status:** Specified
**Epic:** [[epic-01]]

## Outcome
A new game has a fixed layout in which the rules, the drawing and the touch input are separate, so each can be tested alone.

## Out of scope
Sound, saving progress, menus.

## Business rules
- `src/game/` imports only itself and uses no browser, clock or chance.
- Only `src/render/` imports the engine.
- The site is plain files: `make build` copies, nothing bundles.

## Acceptance scenarios
- **Layout.** Given a fresh scaffold, when it is listed, then it has the tree below and `make check` passes.
- **Boundary.** Given `src/game/` using `Math.random`, when `make check` runs, then it fails.

## Definition of done
- [ ] The tree below exists after scaffolding
- [ ] The architecture gate fails on a banned import or global in `src/game/`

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
api/                 not used: there is no server
docs/                the usual hierarchy
```
