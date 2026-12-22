---
type: epic
status: Specified
epic: "16"
updated: 2026-12-22
---
# Epic 16: computer opponents

**Status:** Specified — 2026-12-19
**Kind:** Feature

## Goal
A player can race against computer-driven cars of three skill levels, so a race has someone to beat besides the clock and the ghost.

## Specs, in build order
1. [[spec-16-01-opponents]]: the driver rules: up to three computer cars that follow the road with the player's own physics, at Easy, Medium or Hard, and the place of a finish.
2. [[spec-16-02-opponent-cars]]: the cars on the track and the player's place at the finish, from the stored choice.
3. [[spec-16-03-opponent-settings]]: the two sliders in Settings that make the choice.

A first pass: nothing like it is shipped.

## Out of scope
Collisions between cars, cars passing or avoiding each other, a live position during the race, cars that speed up or slow down to stay near the player, opponents in the builder's test drive, opponents on the leaderboard, opponents in a lobby race ([[epic-14]]), sound.
