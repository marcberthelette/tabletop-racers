---
type: epic
status: Built
epic: "20"
updated: 2026-12-23
---
# Epic 20: track names and versions

**Status:** Built — iPhone tests still to pass in CI — 2026-12-23
**Kind:** Feature

## Goal
A published track has a unique name owned by its author, and versions under that name. Others see the name. The owner's model and example: [[track-versions-direction]].

## Specs, in build order
1. [[spec-20-01-names-database]]: the database holds names and versions (`guarded`: the data model).
2. [[spec-20-02-names-server]]: publish, new version and rename (`guarded`: the API contract).
3. [[spec-20-03-show-names]]: published names in the game.
4. [[spec-20-04-author-actions]]: Publish, Publish as and Rename (`guarded`: publishing sends the name).
5. [[spec-20-05-my-tracks-server]]: the server answers my published tracks (`guarded`: the API contract).
6. [[spec-20-06-my-tracks-builder]]: they come back in the builder on any device.

The server is updated before the game is published.

## Answered by the owner (2026-12-22)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Unique across all players? | Yes. After a rename the old name is free, since every version takes the new one |
| 2 | One layout under two names? | No. An unpublished track may take any name; it is checked when published |
| 3 | Which versions do others see online? | Only the newest; a filter for older ones is not part of this |
| 4 | Rename a published track offline or with Sync off? | No |
| 5 | What can an author do with a changed track? | Publish (same name, new version, original author only), Publish as (new name, unrelated track) or Rename (all versions) |
| 6 | Tracks already published? | A random free name each; the author can rename |
| 7 | Saved under your own name? | The published name shows everywhere |
| 8 | Do others' copies follow a rename? | Yes, when their phone next sees it |
| 9 | May a non-author rename it? | No; changed tiles make it their own new track |
| 10 | Version numbers? | Not now, future work |
| 11 | Old versions' times? | Stay with the old layout |
| 12 | Does a new version need a best time? | No |
| 13 | The author leaves? | The name stays; nobody reuses it or adds versions |
| 14 | A new phone or a second device? | Published tracks come back in the builder, at their latest version, loaded when the builder loads them |

## Out of scope
Showing older versions online, any history of names.
Version numbers, unpublishing, search by name, syncing unpublished tracks.

## Definition of done
- [ ] All six specs are built and their scenarios pass as tests, written first
- [x] `docs/current/` describes names and versions
- [ ] `make check` passes
