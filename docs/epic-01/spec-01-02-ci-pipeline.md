---
type: spec
status: Specified
epic: "01"
updated: 2026-12-11
---
# Spec 01-02: CI Pipeline

**Status:** Specified
**Epic:** [[epic-01]]

## Outcome
One command, `make check`, decides whether a change is mergeable, locally and in CI.

## Out of scope
Hosting and deployment: nothing deploys on merge.

## Business rules
- CI calls `make` only.
- Both phones must pass; locally `E2E_ARGS=--project=pixel` runs one.

## Acceptance scenarios
- **Fresh game.** Given a new scaffold, when `make setup check` runs, then it passes.
- **Too big.** Given the site over the gzip budget, when `make check` runs, then it fails.

## Definition of done
- [ ] `make check` passes on a new scaffold, locally and in CI
- [ ] It runs lint, format, types, unit tests with coverage, the size budget, Playwright, the secret and dependency scans, and the docs checks
- [ ] A pull request touching the Makefile, scripts or `package.json` gets the `guarded` label
