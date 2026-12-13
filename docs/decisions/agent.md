---
type: decisions
updated: 2026-12-13
---
# Agent decisions

One entry per line: `A-N`, date, what, why, how to undo.
- A-001 (2026-12-11): the car is arcade top-down: steering, grip and some slide; brake reverses slowly at rest. Why: Micro Machines feel, simple to tune. Undo: change the handling data and rules in spec-02-02.
- A-002 (2026-12-11): off the road the top speed is 40%; the grid edge is a wall. Why: forgiving on a small screen, no falling off. Undo: change the surface rules.
- A-003 (2026-12-11): laps and runs count only when every path tile is passed in order. Why: no shortcuts, and the path from the track check gives the order for free. Undo: use fewer checkpoints.
- A-004 (2026-12-11): 3 laps by default, 1 to 5 to choose. Undo: change the race menu.
- A-005 (2026-12-11): the grid is at most 12 by 8 and the builder shows all of it. Why: fits a landscape phone with tiles big enough to touch. Undo: change the limit in the track model.
- A-006 (2026-12-11): building is drag from a palette, tap to turn, drag off to remove. Undo: change spec-02-04.
- A-007 (2026-12-11): `start` and `finish` are end pieces with one open edge; `startFinish` is a straight. Why: an A to B track then has clear ends and a loop needs no extra piece. Undo: change the tile edges in spec-02-01.
- A-008 (2026-12-11): keyboard controls (arrows, Z, X) as well as touch. Why: testing and playing on a desktop. Undo: remove the key handler.
- A-009 (2026-12-11): up to 50 saved tracks, names of 1 to 30 characters. Why: phone storage is small and limits keep errors plain. Undo: change the limits.
- A-010 (2026-12-13): screens built from page elements rather than drawn on the canvas, such as the track builder, live in `src/ui/`; tile pictures and colours stay in `src/render/`. Why: touch, text and buttons come free with the page, and PixiJS stays in `src/render/` only. Undo: draw the builder with PixiJS in `src/render/`.
