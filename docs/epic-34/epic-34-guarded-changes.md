---
type: notes
updated: 2026-12-29
title: "Epic 34: guarded changes"
---
# Epic 34: guarded changes

The changes the guard flags, issue by issue, for the owner's review.

## #472
- `api/openapi.json`, "architecture: a breaking API change": the `maxLength` of `layers` rises from 28 to 48, of `code` from 102 to 166 and of `surfaces` from 284 to 400, and a run's `table` takes up to 16 by 10 instead of 12 by 8 ([[spec-34-01-table-size-format]], [[spec-34-02-table-size-server]]), because a Large table holds more road. Version 1.14.0. Every request that was accepted still is. A longer answer comes only with a `T7` track, which an older game does not read and skips. The server is updated (`make server`, the owner's command) before the game that sends these is published.
