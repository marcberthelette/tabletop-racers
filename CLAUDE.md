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

## Delivering work
The owner's CI server runs one job at a time and is the bottleneck. These rules are for this project and come before `/work-issue` where they differ (such as "commit and push often").
- Every change leaves a trace, written before the work: a spec with its issue, or, for the smallest unit of work, an issue labelled `bug`. When the owner asks for a change in a session and no issue covers it, file one first (`bug`, not `ready`, so no unattended run takes it), and put `Closes #NN` in its pull request.
- One code pull request in flight at a time. Push only what has to be checked.
- Build the issue, test it here, push it, open the pull request. Wait for its checks with one `scripts/wait-checks.sh` in the background.
- While they run, build the next issue on disk only: no commit, no push, at most one issue ahead. The owner accepts that a lost session loses it.
- Green and not `guarded`: merge it, then commit and push the next one.
- Green and `guarded`: send the owner a push notification. Commit and push nothing more until they merge it.
- A red check or a conflict is fixed on that same branch first.
- Design work that touches only documentation (`docs/`, `.claude/`, `*.md`) can run in parallel: CI does not use the server for it.

## Boundaries
- No secrets in the repo, ever.
- Agent rules, CI workflows and check configuration are the owner's to approve.
- A new runtime dependency, an ad or payment SDK, or anything that sends player data is guarded.

## Start here
- What the product is: `docs/product_overview.md`. How it works today: `docs/current/`.
- Decisions: `docs/decisions/`. Layout and status words: `docs/shared/docs-convention.md`.
- A new feature: `/design-epic`, then `/design-review`. An issue labelled `ready`: `/work-issue`.
- Standards: `docs/autoincluded/CODING_STANDARDS.md`; for touch and screen rules, `docs/autoincluded/STYLE_GUIDE.md`.
