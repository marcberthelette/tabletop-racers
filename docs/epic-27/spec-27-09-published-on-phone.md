---
type: spec
status: Built
epic: "27"
updated: 2026-12-24
---
# Spec 27-09: publishing and racing surfaced tracks online

**Status:** Built — `make check` to pass in CI — 2026-12-24
**Epic:** [[epic-27]]
**Pass:** first: builds something not shipped yet
**Deliverable:** frontend: publish, lists and boards
**Guarded:** no

## Outcome
A player publishes a surfaced track, finds others' in Online, and sees each one's own leaderboard.

## Out of scope
Filtering the list by surface.

## Contract
Needs: [[spec-27-07-server]] gives `surfaces` in the body and answers; [[spec-27-05-keep-and-share]].
Provides: none.
- Needs also [[spec-27-01-surface-format]] and [[spec-27-04-drawing]].
- `surfaces=1` on the track list, authors and my tracks; publish and `ask` send the plain `code` and `surfaces`, with the id's fingerprint; `layers` is waypoints only.
- An answer's `code` and `surfaces` are joined into the id, through `readTrackId`, before anything is matched. Board answers carry neither.

## Business rules
- A surfaced track is published under its own name, never as a version of the plain one.
- A list row whose surfaces do not read says "Update the game to race this".

## Decided by the agent
- The card's picture showing the items is enough to tell the two apart; no extra badge.
- A surfaced track that differs from its published one drops `pub` and publishes as new, asking for a free name.
- A track from a link loses that mark once its items change.
- A row that does not read cannot be picked.

## Acceptance scenarios
- **Publish.** Given a surfaced track with a best and Sync on, when published, then its board shows that time and the plain layout's does not.
- **Online.** Given a published surfaced track, when picked on another phone, then it is raced with its items.

## Definition of done
- [x] Each scenario passes as a test, written first
- [ ] `make check` passes
