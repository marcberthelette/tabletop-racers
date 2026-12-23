---
type: spec
status: Built
epic: "20"
updated: 2026-12-23
---
# Spec 20-03: published names in the game

**Status:** Built — iPhone tests still to pass in CI — 2026-12-23
**Epic:** [[epic-20]]
**Pass:** later: changes something shipped (publishing, [[spec-09-06-shared-boards]])
**Deliverable:** frontend: the picker, leaderboard and Race screen, and the saved track's name

## Outcome
Players see a published track by its name, the same for everyone, and a copy saved on a phone takes that name.

## Out of scope
Publish, Publish as and Rename ([[spec-20-04-author-actions]]). Version numbers. Search by name. A name in the share link. Any new server call.

## Contract
Needs, from [[spec-20-02-names-server]]: `name` on each row of `GET /tracks` and on `GET /boards/{fingerprint}/{laps}`. Built and tested with them mocked; a missing `name` behaves as today.
Provides to [[spec-20-04-author-actions]] and [[spec-20-06-my-tracks-builder]], in `src/storage.js`:
- A saved track entry may hold `pub`: the code of the published layout it is, or was before its tiles changed.
- `pub` is an optional field of the format 2 entry, kept by load, move and rewrite.
- `tracks.adopt(code, name, id?)`: the saved track `id`, else the one whose tiles are that code, else one whose `pub` is it (the earliest saved), takes the name; only the `id` form moves an existing `pub`, and a tile match skips entries linked to another layout (an entry with no `pub` gets `pub = code`). Answers `{ changed, renamed }`. Saving changed tiles over an entry keeps `pub`; `save` with `dropPub: true` removes it; "Save as new track" does not copy it.
- `tracks.claimName(name, exceptId)`: another saved track with that name and no `pub` gets a random free one; answers `{ free, renamed: { old, name } | null }`, `free` false when a track with `pub` holds the name. `adopt` calls it.
Also provides, in the screen code (the rename notice of `src/ui/renamed.js`, not storage): `notice.renamed({ old, name })`, which queues that line for the "Your tracks have new names" notice; callers of `adopt` or `claimName` pass `renamed` to it.
- `tracks.list()` returns `pub`, the one taken from the old published mark included (`createTracks` is given `isPublished(code)`).
- `tracks.unlink(id)`: removes `pub` without saving the track, and the old mark does not give it back.

## Business rules
- An Online card's title is the published name; a built-in keeps its built-in name. This replaces the phone's own name coming first ([[spec-19-01-track-picker]]).
- The leaderboard shows the published name with the track and laps, also on the Race pause menu.
- A list or board answer with a name adopts it for the saved track with that code. So a rename by the author reaches other phones the next time they see the track; no call is made only for this.
- An older version saved on a phone takes the track's current name from its leaderboard.
- The Race screen, the picker's Mine and the builder show the adopted name.
- A name that `readTrackName` refuses is ignored: the card says "<author>'s track".
- Two saved tracks never share a name. When a saved track takes a published name, another saved track with no `pub` holding it gets a random free one, and the "Your tracks have new names" notice says so when the main menu next shows.
- A published copy that already has the name keeps it, also when it is another track whose author has since renamed it, until the phone sees that track again; the other copy keeps a name of its own (a download gets a random one).
- A saved track follows the published name by its code or its `pub`, so a changed draft follows too.
- The load-time renaming of names not made from the lists leaves entries with `pub` alone.
- A saved track the phone already marked as published counts as having `pub` = its code.
- Adopting changes no code, time or ghost. A storage failure changes nothing and the next sighting tries again.
- Seeing a list or a board never moves a saved track's link to another layout; only publishing or renaming does.
- The game is not published with this spec but without [[spec-20-04-author-actions]]: the owner runs `make publish` only after that is merged, else a publish sends no name and a drawn one replaces the player's.

## Decided by the agent
- Adopted names are kept, so they show offline.
- No notice when a name changes this way.
- A published track whose tiles were changed before this ships has lost its link: it publishes as a new track.
- Every list and board answer adopts the name, the ones behind the track record and the finish panel too.
- The visible screen redraws with the adopted name, an unsaved online track and the last raced one included.
- The multiplayer lobby is unchanged: the saved name, else "Shared track", with no new call.
- A name `readTrackName` refuses leaves saved tracks untouched.
- A `pub` taken from the old published mark is written into the entry before changed tiles are saved over it.
- Until [[spec-20-04-author-actions]] ships, a local rename of a published track can be undone at the next sighting.
- Adopting again writes nothing; each entry is read again before it is written, so two tabs are safe.
- A cached board answer may bring back an old name until the next fresh one.
- `claimName` writes the other track first; if the second write fails the next sighting finishes it, and the notice still reports the first.
- A pending notice is held in memory and lost on reload.
- A refused name on an Online card falls back to the phone's saved name, then "<author>'s track".
- One list answer scans storage once and redraws only if something changed.
- `sync.board`, `sync.record` and `FoundTrack` pass `name` through.
- `adopt`'s `renamed` is what `claimName` answered; when the name is not free it still writes `pub`.
- A track renamed while open in the builder keeps the stored name when saved.
- When the load-time merge joins duplicates, the entry kept takes `pub`.
- A `pub` entry whose name left the word lists can still be saved under it.
- A pending notice shows the next time the main menu is free of dialogs, on the existing card.
- A null `name` (built-in) counts as no name.
- A list or board answer for a track that is not saved changes no saved track; `adopt` with no match answers `{ changed: false, renamed: null }`, and an unpublished saved track and an Online card may show the same name.
- `createTracks` takes `isPublished` and a random function in an options argument.
- `unlink` stores `pub: null`, so the old published mark cannot give it back.
- The contract names the call that queues a rename for the notice, which [[spec-20-04-author-actions]] and [[spec-20-06-my-tracks-builder]] use too.
- An adopted name is also written to the stored last-raced track.
- A draft follows its name through a list or board answer for its `pub` layout.
- `tracks.list()` leaves `pub` out when there is none; `null` is only in storage.
- `adopt` with an `id` that no longer exists changes nothing.
- `changed` is true when the entry's name or `pub` was written.
- The pending notice shows on the home screen (`home`), not the Race screen.
- A track `claimName` renames also gets the new name in the stored last-raced entry.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 2 | Saved under my own name, published under another? | The published name shows everywhere once the phone has seen it |
| 3 | Do other players' copies follow a rename? | Yes, when their phone next sees it; no extra call |
| 5 | Version numbers? | Not now |
| 17 | Does a changed draft follow the published name? | Yes; a non-author's saved changes cut the link |
| 21 | Another saved track already has that name? | It must not be possible: the other one gets a new random name |
| 28 | Two copies of one published track: which has the name? | The one that already has it |
| 33 | Another published track holds an old name this one now has? | It keeps it until the phone sees it again |
| 35 | Is a saved track renamed because an unsaved Online track has its name? | No, only when a saved track takes the name |
| 36 | May viewing a list or board move a saved track's published link? | No |
| 37 | May the game be published with this but without 20-04? | No |

## Acceptance scenarios
- **Online.** Given Sync on and a listed track named "Sticky Toast", then its card says so, though the phone saved it as "Soggy Waffle".
- **Adopt.** Given that, then Mine says "Sticky Toast", also after a reload without a server.
- **Rename seen.** Given an adopted name, when a board answers a new one, then the saved track has it, with its times.
- **Older version.** Given a saved older version, when its leaderboard is opened, then it takes the current name.
- **Clash.** Given another saved track with that name and no `pub`, then it gets a new random name and the notice says so.
- **Two copies.** Given a published copy that holds the name, when another copy is sighted, then both keep their names and no notice shows.
- **Link kept.** Given a saved track linked to one layout whose tiles match another, when a board answers for the other, then its link and name stay.
- **Browsing.** Given an unsaved Online track with the name of my unpublished track, when the list shows, then mine keeps its name.
- **Draft.** Given a saved track with changed tiles and `pub`, when the board answers a new name, then it has it.
- **Fits.** Given a 31-character name on 568x320, then every control is on screen.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [x] `docs/current/` says how names show
- [ ] `make check` passes

## Status notes
The screen scenarios were written after the code, not before it: storage and the rules had tests first (`tests/unit/`), the browser tests (`e2e/published-names.spec.js`) came after.
