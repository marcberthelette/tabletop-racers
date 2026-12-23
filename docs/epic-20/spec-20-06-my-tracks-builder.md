---
type: spec
status: Specified
epic: "20"
updated: 2026-12-23
---
# Spec 20-06: my published tracks in the builder, on any device

**Status:** Specified — 2026-12-23
**Epic:** [[epic-20]]
**Pass:** later: changes something shipped (publishing and saved tracks)
**Deliverable:** frontend: the builder and its picker

## Outcome
An author who logs in on a new phone or a computer finds their published tracks in the builder, and a device with an older version gets the latest one when the builder loads it.

## Out of scope
Unpublished tracks and saved changes not yet published: they stay on their device. Background syncing. The Race screen's picker (a track shows there once it is on the device).

## Contract
Needs: `GET /players/{id}/tracks` of [[spec-20-05-my-tracks-server]] (mocked until built), `pub` and `tracks.adopt` of [[spec-20-03-show-names]], and "yours" of [[spec-20-04-author-actions]].

## Business rules
- Only logged in with Sync on. Otherwise the builder is as today.
- The list is asked when the builder opens on a published track and when Open shows. A failure or a slow answer leaves what the device has, which is usable at once.
- A published track of yours that the device does not have shows as a card under Mine in the builder's picker, with its published name. Picking it saves it on the device with that name, `pub` = its code and marked published and yours, then opens it.
- A saved copy matches a listed track when the fingerprint of its `pub` is in `versions`.
- When the builder loads a matching copy whose tiles are unchanged (code = `pub`) and is not the newest, it takes the newest code and name, keeps its id, and says "Updated to the latest version". Its old best times stay with the old layout.
- A copy with changes of its own is never overwritten: it says "A newer version is published". Publishing it makes it the newest.
- An answer that arrives after the player has edited the grid or opened another track changes nothing on the grid.
- A track already saved on the device with the same layout is linked, never saved twice.
- A full device (50 tracks) or storage that fails says so and saves nothing.
- Deleting a published track deletes it from this device only; the question says so, and it shows again under Open.

## Decided by the agent
- The list is asked at the builder only, not at login.
- A downloaded track sits in the middle of the full grid, as a track from a link does.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 9 | A new phone or a second device? | The track is found in the editor and the latest version loads from the server when the builder loads it; it need not be proactive |

## Acceptance scenarios
- **New device.** Given a login on an empty device, when Open shows, then my published track is there; picked, its tiles are on the grid.
- **Update.** Given an unchanged copy of an older version, when the builder loads it, then it has the newest tiles and name.
- **Own changes.** Given a copy with saved changes, then they stay and the message shows.
- **Offline.** Given no answer from the server, then the builder opens the device's copy.
- **Late.** Given an edit made before the answer arrives, then the grid keeps it.
- **Fits.** Given the message on 568x320, then every control is on screen.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `docs/current/` says how published tracks reach another device
- [ ] `make check` passes
