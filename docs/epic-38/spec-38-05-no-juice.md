---
type: spec
status: Specified
epic: "38"
updated: 2026-12-31
---
# Spec 38-05: no juice spill

**Status:** Specified — 2026-12-31
**Epic:** [[epic-38]]
**Pass:** later: changes something shipped
**Deliverable:** the juice spill's removal, from the rules to its art
**Guarded:** yes, architecture: a track ID with juice no longer names the track it did

## Outcome
There is no juice spill: it cannot be placed or generated, and a track that had juice puddles has none.

## Out of scope
The juice cup, the decorative juice glass beside the track, any change to milk, and deleting anything stored on the server.

## Contract
Stands alone and is built first; [[spec-38-03-spill-art]] and [[spec-38-04-spill-tracks]] know no juice. **Breaking**, as the owner chose: the three juice entries of `SPOT_TYPES` keep their places in the layers string (later types keep their numbers), are read, and are left out of the track. A road item `juice` in an old string is read as today. `RULES_VERSION` goes up by one. The additive way, drawing old juice as milk, keeps every track ID; the owner turned it down (2026-12-31).

## Business rules
- A code with juice still opens, with everything else on it; it is never refused as unreadable.
- A track without its juice is a different track: best times, ghosts and board entries set with juice are not shown for it. Nothing stored on the server is deleted.
- A saved track is not lost or renamed because it had juice.
- The 33 juice spill files of the 11 themes and the themes' sample layouts lose juice.
- The server is updated before the game is published.

## Decided by the agent
- Nothing tells the player that a puddle is gone.
- A published track that had juice drops out of track search; its author can publish it again, without juice, as a new version under the same name.
- A link or lobby code with juice opens the track without it.

## Acceptance scenarios
- **Palette and generator.** Given the builder, then there is no juice to place, and generated obstacles hold none.
- **Saved track.** Given a saved track with honey and juice, when opened, then it has the honey only and keeps its name.
- **Old link.** Given a link with juice, when opened, then the track is raced without it.
- **Old best.** Given a best time set with juice on the track, then the track without juice shows none.
- **Server.** Given a published track with juice, when tracks are searched, then it is not listed, and its stored rows remain.
- **Publish again.** Given its author, when they publish the track without juice as a new version, then it is listed under the same name.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `docs/current/tracks.md`, `driving.md`, `look.md` and `builder.md` updated
- [ ] `make check` passes
