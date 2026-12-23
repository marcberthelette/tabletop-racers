---
type: spec
status: Specified
epic: "21"
updated: 2026-12-23
---
# Spec 21-05: keep, share and race saved waypoints

**Status:** Specified — 2026-12-23
**Epic:** [[epic-21]]
**Pass:** first: builds something not shipped yet
**Deliverable:** frontend: storage, links, sync, race setup and the lobby client

## Outcome
A track's waypoints follow it: saved on the phone, raced, shared by link, published, used in a lobby and taken from the server.

## Out of scope
The builder's waypoint editing and removal call ([[spec-21-06-builder-waypoints]]). Drawing waypoints outside the builder. Sending unpublished tracks to the server.

## Contract
Needs: [[spec-20-04-author-actions]] (`ask`), [[spec-20-05-my-tracks-server]], [[spec-20-06-my-tracks-builder]], [[spec-21-01-layer-format]], [[spec-21-02-race-waypoints]], [[spec-21-03-server-waypoints]] and [[spec-21-04-lobby-waypoints]] (21-03 and 21-04 mocked until built), and `adopt` of [[spec-20-03-show-names]].
Provides to [[spec-21-06-builder-waypoints]]:
- A saved entry may hold `layers` (format 2); `tracks.list()` returns its track with `skip` set, and `tracks.save` writes them from the track. Beside each code's times the phone keeps the waypoints they were set with (nothing kept means every tile), and whether they are the server's.
- `tracks.timesLayers(code)`: those waypoints, as a layers string (`""` for every tile), or null when no time or ghost is kept.
- `sync.ask(code)`: the `ask` call of [[spec-20-04-author-actions]], answering `yours`, `name` and `layers`.
- `tracks.save` removes the times and ghosts of the code when the saved waypoints differ from them, and answers `cleared: true` when it did.
- A share link is `#t=<code>`, or `#t=<code>.<layers>` when waypoints are removed.
- `tracks.published(code, layers)`: takes the server's waypoints for every saved entry of that code, keeps times when that only removes from the waypoints they were set with, and answers whether best times were cleared (a boolean). It works for a code with times and no saved entry, and updates the waypoints kept beside the times.

## Business rules
- Every race of a track uses its waypoints: from Race, the builder's test, a board's ghost, a link and a lobby.
- Best times and ghosts stay under the track code. They were all set with one set of waypoints, kept beside them. Saving a track of that code with other waypoints (a removal included, a new or linked track too) removes them; only the server's waypoints can keep them, when they only remove. Whenever they are removed outside the builder's own warning, the player is told.
- A published track's waypoints replace the phone's when an answer for it first arrives (publish, ask, board, list, my tracks). The entry is marked as holding them, and from then on a later answer is taken only when it removes more; one that adds a waypoint back changes nothing. A change of tiles drops the mark.
- A link whose waypoints differ from those kept beside the layout's times says on the Add card that the times will be cleared; Cancel keeps them.
- An online track not saved on the phone follows the same rules as a saved copy: the server's waypoints are taken when they first arrive, then only further removals, which keep its times; a list row that adds a waypoint back is ignored and the kept set is raced.
- Deleting a track's times removes the waypoints kept beside them.
- A downloaded ghost that does not pass the track's current waypoints (`checkRun`) is neither shown nor kept.
- A publish sends `layers`.
- A link to a layout the phone already has changes nothing, as today. A link with layers that do not read says "This link does not work", or for `newer` the existing newer-game message.
- Built-in tracks always have every waypoint.

## Decided by the agent
- When the server's waypoints clear a time, the player reads "Its waypoints changed: your best times were cleared".
- A tab still running an older game drops `layers` when it rewrites an entry; accepted, since every tile becomes a waypoint again.
- An online track not saved on the phone is raced with the `layers` of its list row, unless a kept server set removes more.
- The builder's track picture and the picker do not show waypoints.
- After a successful publish the phone forgets the code's `synced:` marks and sends its times again.
- A race whose waypoints changed while it ran saves no time or ghost.
- An answer with no, unreadable or newer `layers` changes nothing; `""` means every waypoint.
- A stored entry with newer layers reads as newer; with bad layers it loads with every waypoint.
- `sync.board`, `record`, `find`, `publish`, `ask` and My tracks pass `layers` to `tracks.published`.
- The last raced online track stores its `layers`.
- Publish and Share take the waypoints from the saved entry or the builder's grid (`onShare` is widened).
- The lobby client sends `layers` on create, map change, suggest and a change of laps only (then the room's current `layers`).
- A lobby race uses the room's waypoints and leaves a guest's saved copy as it is.
- Built-in tracks ignore `layers` from a lobby or a link.
- A downloaded ghost is moved to the local layout before `checkRun`.
- Several tracks cleared by one list answer give one message.
- `tracks.published` reads each entry again before writing, so running it twice does nothing.
- 20-06's download and update write `layers` and the mark.
- A waypoint change through `save` on a marked entry keeps the mark only when it only removes.
- Honest shortcut runs uploaded before the phone learns a publisher's waypoints may be flagged; `docs/current/server.md` says so.
- Unreadable `layers` at a lobby race start shows the same message as an unreadable code.
- A share link is split at its first dot; an older game says the link does not work.
- A picked board ghost that fails `checkRun` counts as one that could not be downloaded.
- A finished race writes its waypoints beside the time it keeps; test drives and lobby races keep no time and write nothing.
- Clearing times also removes their `synced:` marks.
- `save` and `published` write the entry first, then clear times; the next save or answer repairs an interrupted one.
- `checkRun` runs on a downloaded ghost only when the track has a removed waypoint.
- `adopt`, `move`, `renameOld` and `claimName` keep `layers` and the mark, with a test.
- The Lobby scenario mocks the lobby until 21-04 is built.
- Someone holding a link may publish the layout first, and the phone then takes their waypoints (answers 2 and 7).
- The share link stays `#t=<code>.<layers>`; layers are versioned, so it can grow.
- Saved entries stay format 2 with optional `layers` and a server mark; the waypoints beside times have their own key per code.
- A ghost with no best time still counts as times.
- The Add card reads "Add <name>? Your best times for this track will be cleared".
- "Its waypoints changed" uses the existing card, once no dialog or race is up.
- An unsaved online track with no times keeps no waypoint set and is raced from its list row.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 6 | Best times when an unpublished track's waypoints change? | Cleared, after a confirmation |
| 7 | Can a later server answer add back a waypoint the phone already took as removed? | No: only further removals are accepted |
| 8 | How does the game know which waypoints a layout's times were set with? | They are saved with each layout's times |
| 9 | May a link clear best times of a layout not saved on the phone? | The Add card says so first; Cancel keeps them |
| 10 | An online track not saved arrives with other waypoints than its times were set with? | As a saved copy: more removed keeps times; fewer is ignored |

## Acceptance scenarios
- **Kept.** Given a saved track with a corner removed, when the game reloads, then it still is, and a race skips it.
- **Link.** Given that track, when its link is opened on a phone without it, then the added track has the same waypoints.
- **Cleared.** Given a best time on an unpublished track, when a waypoint is removed or added back and saved, then the time and ghost are gone.
- **Old layout.** Given times set with a corner removed, when a track of that layout is saved with every waypoint, then they are removed and the player is told.
- **Ask on link.** Given times on an unsaved layout set with every tile, when a link with a removed corner is opened and cancelled, then the times stay.
- **Online.** Given a time on an online track with a corner removed, when an older list row without the removal arrives, then the time stays and the corner is still skipped.
- **Late answer.** Given a copy that took a removal, when an older answer without it arrives, then nothing changes.
- **Phone.** Given a saved track with a removed corner, when driven through the shortcut on an emulated phone, then the finish shows a time.
- **Taken.** Given a saved copy, when the board answers one more removed waypoint, then the copy takes it and keeps its times.
- **Conflict.** Given a copy with a waypoint the publisher kept removed, when the board answers, then the publisher's are used, the times are cleared and the player is told.
- **Lobby.** Given a host with such a track, when two emulated phones race it, then both skip the same tile.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `docs/current/tracks.md` and `docs/current/multiplayer.md` describe waypoints
- [ ] `make check` passes
