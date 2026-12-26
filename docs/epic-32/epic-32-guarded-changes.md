---
type: notes
updated: 2026-12-26
---
# Epic 32: guarded changes

The changes the guard flags, issue by issue, for the owner's review.

## #447
- `api/openapi.json`, "architecture: a breaking API change": the `maxLength` of `layers` rises from 18 to 28 and of `surfaces` from 224 to 284 ([[spec-32-06-cross-format]]), because a cross is two places in the race order. Version 1.12.0. Every request that was accepted still is. A longer answer comes only with a `T5` track, which an older game does not read and skips.
