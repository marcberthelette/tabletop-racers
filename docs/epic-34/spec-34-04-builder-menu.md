---
type: spec
status: Specified
epic: "34"
updated: 2026-12-29
---
# Spec 34-04: the builder menu

**Status:** Specified — 2026-12-29
**Epic:** [[epic-34]]
**Pass:** later: changes something shipped
**Deliverable:** frontend: the screen the main menu's Track Builder opens
**Guarded:** no

## Outcome
Track Builder opens a menu showing the track, its table (Road or Table) and size (Small, Medium, Large), with Manual builder, Open, Save, More and Race.

## Out of scope
The other screens' own buttons: Tiles ([[spec-34-07-tiles-screen]]), Waypoints and Obstacles ([[spec-34-06-layer-editors]]), Generate ([[spec-34-08-generate-screen]]) each add theirs.

## Contract
Needs: `TABLES`, `resize` of [[spec-34-01-table-size-format]].
Provides: `openBuilderMenu()`; one track in edit, with its undo history, shared by every builder screen; a row of buttons that the later specs add to; each screen's Back returns here. Manual builder opens today's builder screen, which loses Back-to-main-menu, Open, Road / Table, Save and More.

## Business rules
- The menu shows a picture of the whole track on its table, with the same drawing as the Race screen.
- Changing the size moves the pieces and spots with it, is one undo step and counts as an unsaved change. A size the pieces do not fit is dimmed. A spot left off a smaller table is removed in the same step, and the screen says so.
- A new track takes the size last chosen; the first time, Medium.
- Back to the main menu asks "Discard changes?" when there are unsaved changes; moving between builder screens never does.
- Open, Save, More (New track, Random boosts, Share, Publish, Rename, Delete) and Race behave as today. A test drive comes back to the screen it started from.
- Everything is on screen at 568 by 320.

## Answered by the owner
| Question | Answer |
| --- | --- |
| Where do Open, Save, More and Race go? | On the builder menu, with a picture of the track |

## Decided by the agent
- The menu uses the common screen frame: header with Back, action bar with Open, More, Save and Race.
- Track problems are shown under the picture, and Race is dimmed as today.
- Step by step leaves More, since the manual builder holds it ([[spec-34-05-manual-builder]]); until then it stays in More and opens the manual builder.

## Acceptance scenarios
- **Entry.** Given the main menu, when Track Builder is tapped, then the menu shows the last built track.
- **Size.** Given an empty grid, when Small is tapped, then the manual builder shows 8 by 6.
- **Does not fit.** Given a box 10 wide, then Small is dimmed.
- **Back.** Given a piece placed, when Back is tapped from the manual builder, then the menu shows it with no question.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] The screen passes the layout test at all three sizes
- [ ] `docs/current/` says how it works now
- [ ] `make check` passes
