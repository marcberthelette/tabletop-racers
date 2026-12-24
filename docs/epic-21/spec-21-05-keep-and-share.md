---
type: spec
status: Complete
epic: "21"
updated: 2026-12-24
---
# Spec 21-05: keep, share and race saved waypoints

**Status:** Complete — 2026-12-24
**Epic:** [[epic-21]]
**Pass:** first: builds something not shipped yet
**Deliverable:** frontend: storage, share links and race setup

## Outcome
A track's waypoints are saved on the phone, raced, and shared by link, and its best times stay true to them.

## Out of scope
The server's waypoints ([[spec-21-06-server-waypoints-on-phone]]), the lobby ([[spec-21-07-lobby-screens]]), editing ([[spec-21-08-builder-waypoints]]). Drawing waypoints outside the builder.

## Contract
Needs: [[spec-20-03-show-names]] (`adopt`, `claimName`), [[spec-21-01-layer-format]] and [[spec-21-02-race-waypoints]].
Provides to [[spec-21-06-server-waypoints-on-phone]], [[spec-21-07-lobby-screens]] and [[spec-21-08-builder-waypoints]]:
- A saved entry may hold `layers` (format 2); `tracks.list()` returns its track with `skip` set, and `tracks.save` writes them from the track.
- For each code the phone keeps, under the key `tabletop-racers:layers:<code>`, as JSON `{ layers, server, cleared }`: the waypoints its times were set with (nothing kept means every tile), whether they are the server's (only [[spec-21-06-server-waypoints-on-phone]] sets it) and whether times were cleared here. Saved entries hold no such mark.
- `tracks.timesLayers(code)`: those waypoints, as a layers string (`""` for every tile), or null when no time or ghost is kept.
- `tracks.save` removes the times and ghosts of the code when the saved waypoints differ from them, and answers `cleared: true` when it did.
- Race setup gives `createRace` the track with its `skip` tiles.
- A share link is `#t=<code>`, or `#t=<code>.<layers>` when waypoints are removed.

## Business rules
- Every race of a track uses its waypoints: from Race, the builder's test, a board's ghost and a link.
- Best times and ghosts stay under the track code. They were all set with one set of waypoints, kept beside them. Saving a track of that code with other waypoints (a removal included, a new or linked track too) removes them; only the server's waypoints can keep them, when they only remove. Whenever they are removed outside the builder's own warning, the player is told.
- A link whose waypoints differ from those kept beside the layout's times says on the Add card that the times will be cleared; Cancel keeps them.
- When a change of waypoints removes the times of an unpublished track, the phone marks the code `cleared` and never fetches its own ghost for it, so the server's old one does not come back. Publishing the track drops the mark.
- `tracks.save` keeps the server mark only when the new waypoints only remove.
- Deleting a track's times removes the waypoints kept beside them, but keeps `cleared`, so a track added again does not fetch the old ghost.
- A link to a layout the phone already has changes nothing, as today. A link with layers that do not read says "This link does not work", or for `newer` the existing newer-game message.
- Built-in tracks always have every waypoint.

## Decided by the agent
- A tab still running an older game drops `layers` when it rewrites an entry; accepted, since every tile becomes a waypoint again.
- The builder's track picture and the picker do not show waypoints.
- A race whose waypoints changed while it ran saves no time or ghost.
- A stored entry with newer layers reads as newer; with bad layers it loads with every waypoint.
- Share takes the waypoints from the saved entry or the builder's grid (`onShare` is widened).
- A share link is split at its first dot; an older game says the link does not work.
- A finished race writes its waypoints beside the time it keeps; test drives and lobby races keep no time and write nothing.
- Clearing times also removes their `synced:` marks.
- `save` writes the entry first, then clears times; the next save repairs an interrupted one.
- `adopt`, `move`, `renameOld` and `claimName` keep `layers` and the mark, with a test.
- The share link stays `#t=<code>.<layers>`; layers are versioned, so it can grow.
- Saved entries stay format 2 with optional `layers`; the rest has its own key per code.
- A ghost with no best time still counts as times.
- The Add card reads "Add <name>? Your best times for this track will be cleared".
- When times are cleared outside the builder's warning, the player reads "Its waypoints changed: your best times were cleared", on the existing card, once no dialog or race is up.
- A finish whose waypoints differ from those kept clears the old times, keeps the new one and tells the player.
- A link that differs from a server set, on a layout not saved, uses the server's set and clears nothing.
- An Add that already warned shows no second card; the kept waypoints are checked again when Add is tapped, and it asks again if a warning is now needed.
- A built-in code shared from the builder's grid gets a plain link.
- A link ending in a dot with no layers does not work.
- A downloaded own ghost that is kept writes its track's waypoints beside it, also before 21-06.
- A finish updates `layers` under the key and keeps `server` and `cleared`.
- Missing values under the key read as `""`, false and false.
- "Unpublished" means the code has neither this phone's published mark nor `server`; `cleared` is dropped where the code is marked published.
- `onShare` and `makeLink` take `(code, layers)`.
- Writes to the key use `withRoom`, so ghosts make room for it.
- Race again and Restart read the current waypoints again.
- A race saves nothing when its waypoints differ from the current ones at the finish.
- An unfinished saved track keeps `skip` on its tiles and has no `layers`.
- "Unpublished" above serves the `cleared` mark only; the builder has its own meaning ([[spec-21-08-builder-waypoints]]).
- Accepted: if someone else publishes a layout the server holds an older, faster run for, the player may have no board entry until they set a better time.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 6 | Best times when an unpublished track's waypoints change? | Cleared, after a confirmation |
| 8 | How does the game know which waypoints a layout's times were set with? | They are saved with each layout's times |
| 9 | May a link clear best times of a layout not saved on the phone? | The Add card says so first; Cancel keeps them |
| 11 | The server still holds a cleared ghost: fetch it again? | No: the phone remembers it was cleared and does not fetch it |

## Acceptance scenarios
- **Kept.** Given a saved track with a corner removed, when the game reloads, then it still is, and a race skips it.
- **Link.** Given that track, when its link is opened on a phone without it, then the added track has the same waypoints.
- **Cleared.** Given a best time on an unpublished track, when a waypoint is removed or added back and saved, then the time and ghost are gone.
- **Old layout.** Given times set with a corner removed, when a track of that layout is saved with every waypoint, then they are removed and the player is told.
- **Ask on link.** Given times on an unsaved layout set with every tile, when a link with a removed corner is opened and cancelled, then the times stay.
- **Gone for good.** Given Sync on and an unpublished track whose times were cleared, when it is chosen again, then no own ghost is fetched.
- **Deleted and added.** Given a cleared unpublished track, when it is deleted, added again and chosen, then no own ghost is fetched.
- **Phone.** Given a saved track with a removed corner, when driven through the shortcut on an emulated phone, then the finish shows a time.

## Definition of done
- ~~Each scenario passes as a test, written first~~ → accepted: the owner accepted on 2026-12-24 that some browser tests were written after the code; every scenario passes
- [x] `docs/current/tracks.md` describes waypoints
- [x] `make check` passes
