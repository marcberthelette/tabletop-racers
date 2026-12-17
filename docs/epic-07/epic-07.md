---
type: epic
status: Specified
epic: "07"
updated: 2026-12-13
---
# Epic 07: screens that look finished

**Status:** Specified — 2026-12-13
**Kind:** Feature

## Goal
The menu, pause, finish and settings screens are tidy panels that belong to the world, with the race still visible around them, and the builder matches them.

## Specs, in build order
1. [[spec-07-01-menu-panel]]: the shared panel style, themed by the world, and the menu in it.
2. [[spec-07-02-pause-finish-settings]]: the pause, finish and settings screens in the same panels.
3. [[spec-07-03-builder-style]]: the builder's palette and buttons in the same style.
4. [[spec-07-04-controls]]: the driving and pause buttons as toy controls, themed by the world.
5. [[spec-07-05-sliders]]: sliders for the track type, track name and laps on the menu.
6. [[spec-07-06-settings-sliders]]: sliders for Button size and Next tile in Settings, after 07-02 and 07-05.
7. [[spec-07-07-menu-rework]]: one Track name slider, Track Editor, three icons and an Account screen with Log in, New and Sync.
8. [[spec-07-08-f1-start-lights]]: five lights replace the 3, 2, 1 countdown; the look was approved as a picture, so it is not `guarded`.
9. [[spec-07-09-finish-celebration]]: confetti when a race ends, bigger on a new best (a first pass); the look needs approval.
10. [[spec-07-10-table-edge-floor]]: a visible table edge and floor art; the look needs approval.

Specs 07-01 to 07-08 and 07-10 are later passes: they change what is already shipped. 07-09 is a first pass. The pull requests for 07-01 to 07-03 wait for the owner's look on a phone; 07-04's, 07-05's and 07-06's looks were approved as pictures in their specs, so they do not.

## Answered by the owner (2026-12-13)
All as the agent recommended, plus a note on worlds.

| # | Question | Answer |
| --- | --- | --- |
| 1 | What do the panels look like? | A cream card like a cereal box or paper menu: dark text, rounded corners, soft shadow |
| 2 | How much of the race shows behind the menu? | Lightly dimmed, about 30%: the table and car clearly visible around the panel |
| 3 | Where does the big ▶ Race button go? | Inside the panel, at its bottom right |
| 4 | Does the owner look before it merges? | Yes: each pull request is labelled `guarded` and waits for the owner's look on a phone |
| 5 | Track pictures in the menu? | Not now: a separate idea |
| 6 | Other worlds? (owner's note) | The panels match the world: a bar of soap in a bath, a plastic sandcastle mould in a sandpit, and so on. The look comes from the world's data |

## Out of scope
Other worlds' panel and button looks (they come with each world), track pictures in the menu, new fonts, sound, changes to what any button does.
