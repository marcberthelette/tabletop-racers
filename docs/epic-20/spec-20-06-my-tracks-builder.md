---
type: spec
status: Built
epic: "20"
updated: 2026-12-23
---
# Spec 20-06: my published tracks in the builder, on any device

**Status:** Built — iPhone tests still to pass in CI — 2026-12-23
**Epic:** [[epic-20]]
**Pass:** later: changes something shipped (publishing and saved tracks)
**Deliverable:** frontend: the builder and its picker

## Outcome
An author who logs in on a new phone or a computer finds their published tracks in the builder, and a device with an older version gets the latest one when the builder loads it.

## Out of scope
Unpublished tracks and saved changes not yet published: they stay on their device. Background syncing. The Race screen's picker (a track shows there once it is on the device).

## Contract
Needs: `GET /players/{id}/tracks` of [[spec-20-05-my-tracks-server]] (mocked until built); `pub`, `tracks.adopt` and `claimName` of [[spec-20-03-show-names]]; `owners` of [[spec-20-04-author-actions]]; and `published.markPublished(code)`. It adds its own storage call to save a downloaded track or move a copy to a newer code.

## Business rules
- Only logged in with Sync on. Otherwise the builder is as today.
- The list is asked when the builder opens on a published track and when Open shows. A failure or a slow answer leaves what the device has, which is usable at once.
- A published track of yours that the device does not have shows as a card under Mine in the builder's picker, with its published name. Picking it saves it on the device with that name, `pub` = its code and marked published and yours, then opens it.
- A saved copy matches a listed track when the fingerprint of its `pub` is in `versions`.
- When the builder loads a matching copy whose tiles are unchanged (code = `pub`) and is not the newest, it takes the newest code and name, keeps its id, and says "Updated to the latest version". Its old best times stay with the old layout.
- A copy with changes of its own is never overwritten: a pop-up says "A newer version is available: delete this copy, then open the track again to get it", with OK. Publishing the copy makes it the newest.
- An answer that arrives after the player has edited the grid or opened another track changes nothing on the grid.
- A track already saved on the device with the same layout is linked, never saved twice.
- A full device (50 tracks) or storage that fails says so and saves nothing.
- Deleting a track of yours with Sync on deletes it from this device only: the question says it stays published, and that its times on this device and unpublished changes are lost. It shows again under Open. Any other track is asked about as today.
- Two saved tracks never share a name: a downloaded or updated track takes its published name through `claimName`; if a published copy already has it, that copy keeps it and the new one gets a random name.
- Publishing a copy known to be older than the newest asks "This replaces a newer version. Publish?", through the new-version question of [[spec-20-04-author-actions]].
- A logout or another account's login changes no saved track; whose a track is, is kept per account.

## Decided by the agent
- The list is asked at the builder only, not at login.
- A downloaded track sits in the middle of the full grid, as a track from a link does.
- A copy with no `pub` whose code is in `versions` matches too, so an old link copy gets no second card.
- "Not the newest" means `pub` differs from the listed `code`. Unsaved edits count as own changes.
- An answer during a drag, an open dialog or a test drive changes nothing; the next load tries again. One arriving after logout is dropped.
- If the newest layout is already saved beside an older copy, the older one stays and nothing is added.
- A rename with no new layout is adopted from this list, for changed copies too.
- An update keeps the track's id, moves `pub` and the published mark to the new code and centres the layout.
- A row with an unreadable code is left out; a name `readTrackName` refuses keeps the local name, or a random one for a new download.
- An open picker redraws when the answer arrives.
- Storage is checked again at the moment of saving, so a double tap or two tabs save once.
- One request at a time, and a recent answer is reused.
- Only 401 or 404 `no player` logs out; any other 404 means not available.
- A reused answer is kept per player and dropped on logout, publish and rename.
- A full device is checked before `claimName`, so a refused save renames nothing.
- A renamed holder is reported by the notice of [[spec-20-03-show-names]].
- The newer-version pop-up shows at every load of that copy, after any "Discard changes?".
- A to B rows are left out while the builder hides that mode.
- A track whose owner is not yet known is treated as yours at Delete.
- `public/privacy.html` says the builder asks the server for your published tracks.
- Its pull request is `guarded`: a new call with the player ID.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 9 | A new phone or a second device? | The track is found in the editor and the latest version loads from the server when the builder loads it; it need not be proactive |
| 24 | Another saved track has the published name? | It must not be possible: the other one gets a new random name |
| 25 | Which tracks get the new Delete question? | Yours, with Sync on |
| 26 | A newer version while your copy has changes? | A pop-up says a newer version is available |
| 27 | Downloaded tracks after logout or another login? | Nothing happens to them |
| 32 | Publishing an older changed copy over a newer version? | Ask first |

## Acceptance scenarios
- **New device.** Given a login on an empty device, when Open shows, then my published track is there; picked, its tiles are on the grid.
- **Update.** Given an unchanged copy of an older version, when the builder loads it, then it has the newest tiles and name.
- **Own changes.** Given a copy with saved changes, then they stay and the pop-up shows.
- **Replace newer.** Given an older changed copy, when Publish is tapped, then it asks first.
- **Offline.** Given no answer from the server, then the builder opens the device's copy.
- **Late.** Given an edit made before the answer arrives, then the grid keeps it.
- **Fits.** Given the message on 568x320, then every control is on screen.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [x] `docs/current/` says how published tracks reach another device
- [ ] `make check` passes

## Status notes
The screen scenarios were written after the code, not before it: storage and the rules had tests first (`tests/unit/`), the browser tests (`e2e/published-names.spec.js`) came after.
