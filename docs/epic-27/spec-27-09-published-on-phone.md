---
type: spec
status: Specified
epic: "27"
updated: 2026-12-24
---
# Spec 27-09: publishing and racing surfaced tracks online

**Status:** Specified — 2026-12-24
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

## Business rules
- A surfaced track is published under its own name, never as a version of the plain one.
- A list or board answer with surfaces that do not read says "Update the game to race this".

## Decided by the agent
- The card's picture showing the items is enough to tell the two apart; no extra badge.

## Acceptance scenarios
- **Publish.** Given a surfaced track with a best and Sync on, when published, then its board shows that time and the plain layout's does not.
- **Online.** Given a published surfaced track, when picked on another phone, then it is raced with its items.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `make check` passes
