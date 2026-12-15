---
type: epic
status: Specified
epic: "08"
updated: 2026-12-13
---
# Epic 08: which version is running

**Status:** Specified — 2026-12-13
**Kind:** Operations

## Goal
The owner can see on any phone which build of the game is running and whether it is the latest one published, so a stale cache is spotted at once; players can see what each version added.

## Specs, in build order
1. [[spec-08-01-version]]: a "What's new" panel from Settings with the running build's git ref, checked against the live site, and a changelog made from the docs.

2. [[spec-08-02-update-notice]]: a notice with an Update button on the menu and finish card when a newer version is live, and versioned file addresses so a new publish always loads fresh files (bug #103).

Spec 08-01 is a first pass: nothing like it was shipped. Spec 08-02 is a later pass.

## Out of scope
Hand-written release notes, reloading by itself, analytics.
