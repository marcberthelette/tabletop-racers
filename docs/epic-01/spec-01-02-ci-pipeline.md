---
type: spec
status: Complete
epic: "01"
updated: 2026-12-18
---
# Spec 01-02: CI Pipeline

**Status:** Complete — 2026-12-12
**Epic:** [[epic-01]]
**Pass:** first: it built the check before anything else shipped.
**Deliverable:** `make check` and the CI workflow that runs it, so one command decides whether a change is mergeable.

## Outcome
One command, `make check`, decides whether a change is mergeable, locally and in CI.

## Out of scope
Hosting and deployment: nothing deploys on merge.

## Contract
**Provides** (to every later spec): `make check` (docs check, rules check, guard check, secret scan, lint, format, types, then the browser tests on both phones) and its parts `make unit`, `make build`, `make budget`, `make e2e`. A spec's Definition of done ends with `make check` passing.

**Needs:** [[spec-01-01-file-architecture]] for the tree the checks run on. Written after the build, from the Makefile as shipped.

## Business rules
- CI calls `make` only.
- Both phones must pass; locally `E2E_ARGS=--project=pixel` runs one.

## Decided by the agent
- None recorded: the owner chose the checks. Written after the build.

## Acceptance scenarios
- **Fresh game.** Given a new scaffold, when `make setup check` runs, then it passes.
- **Too big.** Given the site over the gzip budget, when `make check` runs, then it fails.

## Definition of done
- [x] `make check` passes on a new scaffold, locally and in CI
- [x] It runs lint, format, types, unit tests with coverage, the size budget, Playwright, the secret and dependency scans, and the docs checks
- [x] A pull request touching the Makefile, scripts or `package.json` gets the `guarded` label
