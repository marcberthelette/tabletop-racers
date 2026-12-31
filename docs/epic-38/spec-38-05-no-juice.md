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
- A track is known by what is left on it: best times, ghosts and board entries set with juice are not shown for it. Where what is left is another known track, a built-in one included, it is that track, with its times and author. Nothing stored on the server is deleted.
- A downloaded copy of another player's track whose only change is the lost juice is not offered Publish.
- The server refuses to publish a track with juice, as bad layers.
- A saved track is not lost or renamed because it had juice.
- The 33 juice spill files of the 11 themes and the themes' sample layouts lose juice.
- The server is updated before the game is published.

## Decided by the agent
- Nothing tells the player that a puddle is gone.
- A published track that had juice drops out of track search; its author can publish it again, without juice, as a new version under the same name.
- A link or lobby code with juice opens the track without it.
- Republishing: the server keeps the name's record and compares the old and new surfaces with juice left out, so the author's new version is accepted.
- Hiding: a new database format marks published tracks with juice, and the track list and author queries leave them out. No name or row is deleted or unpublished.
- One function in `src/game/layers.js` turns an ID with juice into the ID as read; the old published ID is still what a new version names as `of`.
- The author still sees the hidden track, without juice, under My tracks, and can publish it again there.
- Old best times, ghosts and unsent times stay stored under the old ID; a late upload to a hidden board is left alone.
- A live race hosted by a phone not yet updated may differ between phones until all are updated.
- "Juice" stays in the track-name words, so no track is renamed.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | A track whose only extra was juice becomes a plain road, maybe a built-in one: its times, and republishing when the road is taken? | It is the same track: its times show and it is not published again |
| 2 | May a player who downloaded a juice track publish the juice-free layout first? | No |

## Acceptance scenarios
- **Palette and generator.** Given the builder, then there is no juice to place, and generated obstacles hold none.
- **Saved track.** Given a saved track with honey and juice, when opened, then it has the honey only and keeps its name.
- **Old link.** Given a link with juice, when opened, then the track is raced without it.
- **Old best.** Given a best time set with juice on the track, and a track without juice that nobody has raced, then it shows none.
- **Becomes a known track.** Given a track whose only extra was juice, when read, then it is the plain track, with that track's times, and it is not offered to publish when already published.
- **Downloaded copy.** Given another player's juice track downloaded, when read, then Publish is not offered.
- **Old phone.** Given a publish with juice, then the server refuses it.
- **Server.** Given a published track with juice, when tracks are searched, then it is not listed, and its stored rows remain.
- **Publish again.** Given its author and a layout nobody else holds, when they publish the track without juice as a new version, then it is listed under the same name.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `docs/current/tracks.md`, `driving.md`, `look.md` and `builder.md` and `server.md` updated
- [ ] `make check` passes
