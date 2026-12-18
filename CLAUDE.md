# CLAUDE.md

@docs/shared/agent-rules.md

## Commands
- `make setup` once, then `make check`: every check. It must pass before a task is done.
- `make start`: build and serve the game at http://localhost:8080.
- `make publish`: the owner's command; puts the built game on GitHub Pages. Run it only when the owner asks.
- `make unit`, `make e2e E2E_ARGS=--project=pixel`: one kind of test.
- `python3 docs/shared/docs_check.py docs`: links and status in the docs.

## How the game is built
- Plain ES modules and one static site, no bundler. PixiJS is copied from `node_modules` by `scripts/build.mjs`.
- `src/game/` is the rules: no browser, clock, `Math.random` or engine. Everything comes in as an argument. A test fails if that breaks.
- `src/render/` is the only place that imports PixiJS. `src/input/` turns touches into world positions. `src/ui/` holds the screens made of page elements, such as the builder and dialogs.
- Types are JSDoc on `src/`, checked by `tsc`. Unit tests (`tests/`) cover the rules; Playwright (`e2e/`) plays the real game on an emulated Android and iPhone.
- Add a rule in `src/game/` with a unit test first, then draw it in `src/render/`, then cover it in `e2e/`.

## Boundaries
- No secrets in the repo, ever.
- Agent rules, CI workflows and check configuration are the owner's to approve.
- A new runtime dependency, an ad or payment SDK, or anything that sends player data is guarded.

## Start here
- What the product is: `docs/product_overview.md`. How it works today: `docs/current/`.
- Decisions: `docs/decisions/`. Layout and status words: `docs/shared/docs-convention.md`.
- A new feature: `/design-epic`, then `/design-review`. An issue labelled `ready`: `/work-issue`.
- Standards: `docs/autoincluded/CODING_STANDARDS.md`; for touch and screen rules, `docs/autoincluded/STYLE_GUIDE.md`.
