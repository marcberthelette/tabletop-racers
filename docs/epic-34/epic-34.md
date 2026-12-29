---
type: epic
status: Built
epic: "34"
updated: 2026-12-29
---
# Epic 34: builder menu

**Status:** Built — every spec is built; the iPhone check in CI is still owed
**Epic review:** done 2026-12-29
**Kind:** Feature

## Goal
The builder is no longer crowded: a builder menu leads to separate screens for building by hand, choosing tiles, generating, waypoints and obstacles, on a Small, Medium or Large table.

## Specs, in build order
1. [[spec-34-01-table-size-format]]: a track has a table size.
2. [[spec-34-02-table-size-server]]: the server and the lobby accept it.
3. [[spec-34-03-tile-rules]]: Generate and Step by step keep to the tiles that are on.
4. [[spec-34-04-builder-menu]]: the builder menu.
5. [[spec-34-05-manual-builder]]: the manual builder with recent tiles.
6. [[spec-34-06-layer-editors]]: the waypoint and obstacle screens.
7. [[spec-34-07-tiles-screen]]: turn tiles off and on.
8. [[spec-34-08-generate-screen]]: the Generate screen.

## Answered by the owner
The request: the builder is too crowded. The main menu's builder opens a builder menu with settings (open table or race, table size Small, Medium, Large) and buttons for Tiles (every tile, some can be turned off), Manual builder (like today's, with the last 6 or 8 used tiles and the rest behind "..."), waypoints ("navigation"), obstacles and Generate (a screen like the Race screen, with an overview, a generate button, Tiles, Manual builder, waypoints and obstacles).

| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic? | A new one |
| 2 | What is "table size"? | A real table; today's is Medium |
| 3 | Does table size replace Length? | No, both |
| 4 | Road and Extras in Generate? | Removed; Tiles decides |
| 5 | What does turning a tile off do? | Gone from the builder and Generate, tracks keep it; it can be turned on again |
| 6 | Where do Open, Save, More and Race go? | The builder menu |
| 7 | Does the manual builder also have Waypoints, Obstacles and Generate? | Yes, on both it and the menu |

## Epic review
- Overlap: [[spec-34-04-builder-menu]] builds the picture of the whole table and [[spec-34-08-generate-screen]] reuses it.
- Mismatch: [[spec-34-05-manual-builder]] provides the grid and [[spec-34-06-layer-editors]] reuses it.

## Out of scope
New pieces or obstacle kinds; other table shapes; table size for built-in or tournament tracks.
