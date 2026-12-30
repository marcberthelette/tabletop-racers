---
type: spec
status: Complete
epic: "35"
updated: 2026-12-30
---
# Spec 35-04: track drawn from the art files

**Status:** Complete — 2026-12-30
**Epic:** [[epic-35]]
**Pass:** later: changes something shipped
**Deliverable:** frontend
**Guarded:** no
**Reviewed:** 2026-12-30 · Model: Sonnet · Effort: medium · Size: medium

## Outcome
The race, the builder and every track picture draw pieces from the files of 35-03.

## Out of scope
New or better art (a later epic), a theme picker, interface art (buttons, icons, start lights, menus: a later epic), and any change to driving, collisions or times. The builder's grid and the table colour in pictures are interface.

## Contract
Needs: [[spec-35-03-track-art]] gives the files; [[spec-35-02-car-from-files]] gives the loader, `artSvg` and `artTexture`. Provides: none.

A piece's unturned view box is centred on the middle of the cells it covers, then mirrored if `flip` and turned by `rotation` about that point. A file's 256 pixels a tile is its nominal size: the race rasterises the text at the size the screen needs.

## Business rules
- This spec adds the piece and line files to the loader's list for `worlds/breakfast`.
- The builder and track pictures take the race's look: seams between pieces and the race's start and finish lines (owner, [[spec-35-03-track-art]]).
- Driving, the track check and grip keep using the geometry of `src/game/pieces.js`; art is looks only.
- Pieces meet with no visible gap in the race, at any camera zoom, on both browsers.
- An open table draws no road: only the start and finish lines and jumps, as today.
- The next-piece highlight and the open table's dotted course stay code.

## Decided by the agent
- The code that draws roads, edges, seams, lines and ramps from shapes is removed.
- A track is still drawn once with its scene; frames cost no more than today.
- Race textures: one per file at 512 pixels a tile, made at start and shared.
- All pieces are drawn first, then spills, then each line once.
- The builder's palette, step and ghost pictures use the same files; they keep their `start-line` and `jump` class hooks on the wrappers.
- Tests that match today's path markup check which files are drawn instead.
- "No visible gap" is checked by screenshot at phone zoom and the farthest spectator zoom, on both browsers.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Should there be one shared function that makes race textures (512 pixels a tile, mipmaps)? | Yes (epic review) |
| 2 | Who adds file names to the loader's list? | 35-04 the track files, 35-06 the rest; a test compares list and folder (epic review) |

## Acceptance scenarios
- **Same look.** Given each built-in track, when raced, then it looks as before (before and after pictures).
- **Every piece.** Given a track with every piece type, turned and flipped, when shown in the race, builder and pictures, then each lies where it did.
- **Swap.** Given a changed `piece-curve.svg`, when built, then every curve shows the change.

## Accepted without formal verification
Accepted by the owner on 2026-12-30, when the epic closed.
- Same look: not every built-in track was compared; no before and after pictures in the pull request.
- No visible gap: not checked on iPhone, nor at the farthest spectator zoom.
