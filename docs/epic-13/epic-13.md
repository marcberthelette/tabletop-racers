---
type: epic
status: Specified
epic: "13"
updated: 2026-12-18
---
# Epic 13: car looks

**Status:** Specified — 2026-12-18
**Kind:** Feature

## Goal
A player makes the toy car their own: a primary colour, a secondary colour and a pattern, seen in every race, in the menu and on their own ghost. The look is saved with the account, so it follows the player to another phone; a guest keeps it on the phone.

## Specs, in build order
1. [[spec-13-01-car-look]]: the 48 looks, drawing them and keeping the look on the phone.
2. [[spec-13-03-car-screen]]: the Car screen where a player picks the look.
3. [[spec-13-02-look-on-account]]: the look is kept on the server with the account (`guarded`: an API contract). Numbered before the split of 13-01, so it is built third.

A later pass for the look (13-01): the car is shipped, red with a white stripe, and that stays the default.

## Answered by the owner (2026-12-18)
1. A new epic, "car looks".
2. The look is saved at the account level on the server; someone not logged in can still change it, and it stays on the phone.
3. All 48 looks are free from the start, nothing is unlocked.
4. Only the player sees their look, in their race and on their own ghost (the best-time ghost, dimmed as today); other players' board ghosts are unchanged.

## Out of scope
Unlocking looks, other players seeing a look, more cars or shapes (`docs/ideas.md`).
