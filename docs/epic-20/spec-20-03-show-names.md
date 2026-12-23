---
type: spec
status: Specified
epic: "20"
updated: 2026-12-23
---
# Spec 20-03: published names in the game

**Status:** Specified — 2026-12-23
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
- `tracks.adopt(code, name)`: the saved track whose tiles are that code, else one whose `pub` is it, takes the name and `pub = code`. Saving changed tiles over an entry keeps `pub`; `save` with `dropPub: true` removes it; "Save as new track" does not copy it.
- `tracks.claimName(name, exceptId)`: any other saved track with that name gets a random free one; answers `{ old, new }` or null. `adopt` calls it.

## Business rules
- An Online card's title is the published name; a built-in keeps its built-in name. This replaces the phone's own name coming first ([[spec-19-01-track-picker]]).
- The leaderboard shows the published name with the track and laps, also on the Race pause menu.
- A list or board answer with a name adopts it for the saved track with that code. So a rename by the author reaches other phones the next time they see the track; no call is made only for this.
- An older version saved on a phone takes the track's current name from its leaderboard.
- The Race screen, the picker's Mine and the builder show the adopted name.
- A name that `readTrackName` refuses is ignored: the card says "<author>'s track".
- Two saved tracks never share a name: the track taking a published name keeps it, another saved track with that name gets a random free one, and the "Your tracks have new names" notice says so when the main menu next shows.
- A saved track follows the published name by its code or its `pub`, so a changed draft follows too.
- The load-time renaming of names not made from the lists leaves entries with `pub` alone.
- A saved track the phone already marked as published counts as having `pub` = its code.
- Adopting changes no code, time or ghost. A storage failure changes nothing and the next sighting tries again.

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

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 2 | Saved under my own name, published under another? | The published name shows everywhere once the phone has seen it |
| 3 | Do other players' copies follow a rename? | Yes, when their phone next sees it; no extra call |
| 5 | Version numbers? | Not now |
| 17 | Does a changed draft follow the published name? | Yes; a non-author's saved changes cut the link |
| 21 | Another saved track already has that name? | It must not be possible: the other one gets a new random name |

## Acceptance scenarios
- **Online.** Given Sync on and a listed track named "Sticky Toast", then its card says so, though the phone saved it as "Soggy Waffle".
- **Adopt.** Given that, then Mine says "Sticky Toast", also after a reload without a server.
- **Rename seen.** Given an adopted name, when a board answers a new one, then the saved track has it, with its times.
- **Older version.** Given a saved older version, when its leaderboard is opened, then it takes the current name.
- **Clash.** Given another saved track with that name, then it gets a new random name and the notice says so.
- **Draft.** Given a saved track with changed tiles and `pub`, when the board answers a new name, then it has it.
- **Fits.** Given a 31-character name on 568x320, then every control is on screen.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `docs/current/` says how names show
- [ ] `make check` passes
