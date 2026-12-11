---
type: standard
updated: 2026-12-11
---
# Coding Standards

> Applies to every contributor, human or AI. Auto-included in every prompt.

## Status: Starting point. Edit as the game grows.

## 1. Principles
- Plain ES modules, no framework and no bundler. Add a dependency only when the game needs it.
- Rules are deterministic: the same seed and inputs give the same game. Time, chance and input are arguments.

## 2. Layout
- `src/game/`: rules only. `src/render/`: the engine. `src/input/`: touches. `src/main.js`: wiring.
- Types are JSDoc comments checked by `tsc`; no TypeScript files, no build step.

## 3. Testing
- A rule gets a unit test first (`tests/unit/`, `node:test`, 90% lines on `src/game/`).
- What a player does gets a Playwright test (`e2e/`) on both phones.
- Tests use `?test&seed=N` and `window.__game`; never wait with a fixed sleep, poll a condition.

## 4. Performance
- The site stays under the gzip budget in `scripts/budget.mjs`. Cap the pixel ratio at 2.
- Never allocate in the per-frame path when a pooled object will do.

## 5. Naming and docs
- Short, plain names. Comments say why, not what.
