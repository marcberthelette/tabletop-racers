---
type: spec
status: Complete
epic: "01"
updated: 2026-12-12
---
# Spec 01-02: CI Pipeline

**Status:** Complete — 2026-12-12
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
- [x] `make check` passes on a new scaffold, locally and in CI
- [x] It runs lint, format, types, unit tests with coverage, the size budget, Playwright, the secret and dependency scans, and the docs checks
- [x] A pull request touching the Makefile, scripts or `package.json` gets the `guarded` label
