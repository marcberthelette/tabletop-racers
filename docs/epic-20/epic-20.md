---
type: epic
status: Planned
epic: "20"
updated: 2026-12-22
---
# Epic 20: track names and versions

**Status:** Planned — 2026-12-22
**Kind:** Feature

## Goal
A published track has a unique name owned by its author, and versions under that name. Others see the name. The owner's model and example: [[track-versions-direction]].

## Specs, in build order
Not designed yet (`/design-epic 20`).

## Answered by the owner (2026-12-22)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Unique across all players? | Yes. After a rename the old name is free, since every version takes the new one |
| 2 | One layout under two names? | No. An unpublished track may take any name; it is checked when published |
| 3 | Which versions do others see online? | Only the newest; a filter for older ones is not part of this |
| 4 | Rename a published track offline or with Sync off? | No |
| 5 | What can an author do with a changed track? | Publish (same name, new version, original author only), Publish as (new name, unrelated track) or Rename (all versions) |

## For the design to take up
- Only names made from the word lists are accepted (`readTrackName`): no free text.
- `public/privacy.html` says publishing sends "no name"; it must change.
- A database upgrade must add a column only if it is not there.
- Today's server refuses an extra field on publish: update the server before the game.
- Tracks published before this have no name.
- What happens to a name when its author opts out or is cleaned up.

## Out of scope
Showing older versions online, any history of names.
