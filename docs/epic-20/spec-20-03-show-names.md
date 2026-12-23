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
Provides to [[spec-20-04-author-actions]], in `src/storage.js`:
- A saved track entry may hold `pub`: the code of the published layout it is, or was before its tiles changed.
- `tracks.adopt(code, name)`: every saved track with that code takes the name and `pub = code`. Saving changed tiles over an entry keeps `pub`; "Save as new track" does not copy it.

## Business rules
- An Online card's title is the published name; a built-in keeps its built-in name. This replaces the phone's own name coming first ([[spec-19-01-track-picker]]).
- The leaderboard shows the published name with the track and laps, also on the Race pause menu.
- A list or board answer with a name adopts it for the saved track with that code. So a rename by the author reaches other phones the next time they see the track; no call is made only for this.
- An older version saved on a phone takes the track's current name from its leaderboard.
- The Race screen, the picker's Mine and the builder show the adopted name.
- A name that `readTrackName` refuses is ignored: the card says "<author>'s track".
- Adopting never changes another saved track's name. Two saved tracks may then share a name; saving a track under the name it already has is not "taken".
- The load-time renaming of names not made from the lists leaves entries with `pub` alone.
- A saved track the phone already marked as published counts as having `pub` = its code.
- Adopting changes no code, time or ghost. A storage failure changes nothing and the next sighting tries again.

## Decided by the agent
- Adopted names are kept, so they show offline.
- No notice when a name changes this way.
- A published track whose tiles were changed before this ships has lost its link: it publishes as a new track.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 2 | Saved under my own name, published under another? | The published name shows everywhere once the phone has seen it |
| 3 | Do other players' copies follow a rename? | Yes, when their phone next sees it; no extra call |
| 5 | Version numbers? | Not now |

## Acceptance scenarios
- **Online.** Given Sync on and a listed track named "Sticky Toast", then its card says so, though the phone saved it as "Soggy Waffle".
- **Adopt.** Given that, then Mine says "Sticky Toast", also after a reload without a server.
- **Rename seen.** Given an adopted name, when a board answers a new one, then the saved track has it, with its times.
- **Older version.** Given a saved older version, when its leaderboard is opened, then it takes the current name.
- **Clash.** Given an unpublished saved track with the same name, then it keeps it and can still be saved.
- **Fits.** Given a 31-character name on 568x320, then every control is on screen.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `docs/current/` says how names show
- [ ] `make check` passes
