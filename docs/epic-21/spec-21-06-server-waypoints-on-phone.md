---
type: spec
status: Built
epic: "21"
updated: 2026-12-23
---
# Spec 21-06: the server's waypoints on the phone

**Status:** Built — iPhone tests still to pass in CI — 2026-12-23
**Epic:** [[epic-21]]
**Pass:** first: builds something not shipped yet
**Deliverable:** frontend: sync and the storage of what the server answers

## Outcome
A published track's waypoints reach every phone, and go up when a track is published.

## Out of scope
The server's side ([[spec-21-03-server-waypoints]]). Removing waypoints in the builder ([[spec-21-08-builder-waypoints]]). The lobby ([[spec-21-07-lobby-screens]]). Sending unpublished tracks to the server.

## Contract
Needs: [[spec-21-01-layer-format]] (`readLayers`, `onlyRemoves`), [[spec-21-02-race-waypoints]] (`checkRun`), [[spec-21-05-keep-and-share]], [[spec-21-03-server-waypoints]] (mocked until built), [[spec-20-03-show-names]] (`adopt`), [[spec-20-04-author-actions]] (`ask`), [[spec-20-05-my-tracks-server]] and [[spec-20-06-my-tracks-builder]].
Provides to [[spec-21-08-builder-waypoints]]:
- `tracks.published(code, layers)`: takes the server's waypoints for every saved entry of that code, keeps times when that only removes from the waypoints they were set with, and answers whether best times were cleared (a boolean). It works for a code with times and no saved entry, and updates the waypoints kept beside the times and their mark.
- `sync.ask(code)`: the `ask` call of [[spec-20-04-author-actions]], answering `{ ok: true, yours, name, layers }` or `{ ok: false, reason }`, `reason` being `sync`, `loggedOut`, `none` (no such track) or `unavailable`.

## Business rules
- A published track's waypoints replace the phone's when an answer for it first arrives (publish, ask, board, list, my tracks). The code is marked as holding them (`server`, the key of [[spec-21-05-keep-and-share]]), and from then on a later answer is taken only when it removes more; one that adds a waypoint back changes nothing. Other tiles are another code, with its own mark.
- An online track not saved on the phone follows the same rules as a saved copy: the server's waypoints are taken when they first arrive, then only further removals, which keep its times; a list row that adds a waypoint back is ignored and the kept set is raced.
- A downloaded ghost that does not pass the track's current waypoints (`checkRun`) is neither shown nor kept.
- A publish sends `layers`.

## Decided by the agent
- When the server's waypoints clear a time, the player reads "Its waypoints changed: your best times were cleared".
- An online track not saved on the phone is raced with the `layers` of its list row, unless a kept server set removes more.
- After a successful publish the phone forgets the code's `synced:` marks and sends its times again.
- An answer with no, unreadable or newer `layers` changes nothing; `""` means every waypoint.
- `sync.board`, `record`, `find`, `publish`, `ask` and My tracks pass `layers` to `tracks.published`.
- The last raced online track stores its `layers`.
- A downloaded ghost is moved to the local layout before `checkRun`.
- Several tracks cleared by one list answer give one message.
- `tracks.published` reads each entry again before writing, so running it twice does nothing.
- 20-06's download and update write `layers` and the mark.
- A waypoint change through `save` on a marked entry keeps the mark only when it only removes.
- Honest shortcut runs uploaded before the phone learns a publisher's waypoints may be flagged; `docs/current/server.md` says so.
- A picked board ghost that fails `checkRun` counts as one that could not be downloaded.
- `checkRun` runs on a downloaded ghost only when the track has a removed waypoint.
- Someone holding a link may publish the layout first, and the phone then takes their waypoints (answers 2 and 7).
- "Its waypoints changed" uses the existing card, once no dialog or race is up.
- An unsaved online track with no times keeps no waypoint set and is raced from its list row.
- `tracks.published` writes the entry first, then clears times; the next answer repairs an interrupted one.
- A publish takes the waypoints from the saved entry.
- `adopt` keeps `layers` and the mark when it rewrites an entry.
- A race on an online track that keeps a time sets the `server` mark.
- A downloaded ghost that is kept writes its waypoints under the code.
- Own ghosts of unpublished tracks go through `checkRun` even with every tile a waypoint (amends the line above).
- "Removes more" means `onlyRemoves(kept, answer)` with different strings; a mix of add and remove is ignored.
- A publish that answers `already` also forgets the `synced:` marks.
- After waypoints change the Race screen is redrawn and a picked board ghost that no longer passes is dropped.
- A failing own ghost is not downloaded twice in one visit.
- `public/privacy.html` is checked to cover waypoints sent on publish; the pull request is `guarded`.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 7 | Can a later server answer add back a waypoint the phone already took as removed? | No: only further removals are accepted |
| 10 | An online track not saved arrives with other waypoints than its times were set with? | As a saved copy: more removed keeps times; fewer is ignored |

## Acceptance scenarios
- **Online.** Given a time on an online track with a corner removed, when an older list row without the removal arrives, then the time stays and the corner is still skipped.
- **Late answer.** Given a copy that took a removal, when an older answer without it arrives, then nothing changes.
- **Taken.** Given a saved copy, when the board answers one more removed waypoint, then the copy takes it and keeps its times.
- **Conflict.** Given a copy with a waypoint the publisher kept removed, when the board answers, then the publisher's are used, the times are cleared and the player is told.
- **Publish.** Given a saved track with a corner removed, when it is published, then the call carries its `layers`.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `docs/current/tracks.md` describes published waypoints
- [x] `docs/current/server.md` notes the flagged honest runs
- [ ] `make check` passes
