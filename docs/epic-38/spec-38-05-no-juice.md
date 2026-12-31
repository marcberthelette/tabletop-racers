---
type: spec
status: Complete
epic: "38"
updated: 2026-12-31
---
# Spec 38-05: no juice spill

**Status:** Complete — 2026-12-31
**Reviewed:** 2026-12-31 · Model: Sonnet · Effort: medium · Size: medium
**Epic:** [[epic-38]]
**Pass:** later: changes something shipped
**Deliverable:** the juice spill's removal, from the rules to its art
**Guarded:** no

## Outcome
There is no juice spill to see, drive through, place or generate. A track that had juice puddles keeps its name, best times, board entries and listing.

## Out of scope
The juice cup, the decorative juice glass beside the track, any change to milk, and any change to the server's data.

## Contract
Stands alone and is built first; [[spec-38-03-spill-art]] and [[spec-38-04-spill-tracks]] know no juice. **No format change:** the three juice entries of `SPOT_TYPES` stay, are read, written and kept in the track and its ID as today, and are marked retired. A retired spot is not drawn and not applied. `RULES_VERSION` goes up by one, as the driving changes.

## Business rules
- A juice spot does nothing to a car and shows nowhere: race, builder, track pictures, either table kind.
- A track's ID, and so its times, ghosts, boards, links and published record, is the same as before. Nothing is migrated or deleted.
- The builder offers no juice and the obstacle generator places none.
- A road item `juice` in an old string is read as today.
- The 33 juice spill files of the 11 themes are removed, and the themes' sample layouts lose juice.
- The server is updated before the game is published.

## Decided by the agent
- Nothing tells the player that a puddle is gone.
- A hidden juice spot stays in a track until something is placed on its point, the spots are cleared or new ones are generated. Changing it that way changes the ID, as any edit does.
- A hidden spot still counts toward the limit of spots on a track, but gives way first: at the limit, placing drops a hidden spot.
- A track whose only extra was juice stays its own track, though it now drives like the plain road.
- Times set with juice stay and can be beaten.
- "Juice" stays in the track-name words.
- A hidden spot cannot be tapped or dragged. Placing on its exact point removes it; at the limit the first hidden spot in saved order is dropped.
- Track pictures do not widen their crop for a hidden spot, and the note after a resize does not count one.
- A track with only juice gets its table decoration back.
- Live races between old and new versions are left as they are, and so is an old open tab until reloaded.
- Tests that expect juice are changed to match its removal.
- The epic raises `RULES_VERSION` once, to 3, as its driving changes ship in one pull request.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | What happens to juice on saved tracks? | It disappears from sight and driving |
| 2 | Keep old track IDs, or make juice tracks into other tracks? | Keep the old IDs, times and listings (replaces the round 1 answers about plain roads and downloaded copies) |

## Acceptance scenarios
- **Palette and generator.** Given the builder, then there is no juice to place, and generated obstacles hold none.
- **Gone.** Given a track with honey and juice, when raced, built or shown as a picture, then only the honey shows, and a car where the juice was drives as on a bare table.
- **Same track.** Given a track with juice that has a best time, a board and a name, when the game is updated, then all three are as before.
- **Old link.** Given a link with juice, when opened, then the same track is raced without a visible puddle.
- **Limit.** Given 40 spots of which one is juice, when honey is placed, then it is placed and the juice is dropped.
- **Old rules.** Given a phone on the previous rules version, when it sends a time, then it is refused and offered the update.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `docs/current/tracks.md`, `driving.md`, `look.md` and `builder.md` and the rules version in `server.md` updated
- [x] `make check` passes
