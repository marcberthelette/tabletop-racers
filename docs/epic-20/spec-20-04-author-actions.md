---
type: spec
status: Specified
epic: "20"
updated: 2026-12-23
---
# Spec 20-04: Publish, Publish as and Rename

**Status:** Specified — 2026-12-23
**Epic:** [[epic-20]]
**Pass:** later: changes something shipped (publishing, [[spec-09-06-shared-boards]])
**Deliverable:** frontend: the builder's actions, the other Publish buttons and the privacy page

## Outcome
A player publishes a track under its name; the author updates it under the same name, publishes a changed copy as a new track, or renames it.

## Out of scope
Getting a published track back after Delete track or on a new phone ([[spec-20-06-my-tracks-builder]]). Unpublishing. Version numbers.

## Contract
Needs: the two `PUT` calls of [[spec-20-02-names-server]] (mocked until built), and `pub` and `tracks.adopt` of [[spec-20-03-show-names]].

## Business rules
- **Yours.** A saved track with `pub` asks who it belongs to with `PUT /tracks/<pub's fingerprint>` (changes nothing) when More opens, Sync is on and the phone does not know yet. The answer's `yours` and `name` are kept. Until known, More offers Rename, and Publish when the tiles are changed; with Sync on a tap asks first and then follows the table, so it never publishes or renames on a guess.
- **More** offers, for a saved track with no unsaved changes:

| The track | Offered |
| --- | --- |
| No `pub`, or not yours and tiles changed | Publish, as today (needs a best time) |
| Yours, tiles unchanged | Rename |
| Yours, tiles changed | Publish (new version), Publish as, Rename |
| Not yours, tiles unchanged | Nothing |

- **Publish** of a changed track of yours sends `of`: same name, no best time needed. The Leaderboard's Publish and the after-race question do the same.
- **Publish as** needs a best time, picks a new name on the name card and publishes without `of`. The original is untouched; the saved track is now the new one.
- **Rename** picks a name on the name card. Unchanged tiles: the rename call. Changed tiles: publish with `of` and `name`; no best time needed.
- **Save** never renames a track with `pub`: yours saves under its name with no name boxes; not yours with unchanged tiles says it keeps its published name; not yours with changed tiles offers the name boxes as for any track, and the save drops `pub`. "Save as new track" is as today.
- Publish with Sync off opens Account, as today. Rename with Sync off says "Turn Sync on to rename"; nothing changes offline.
- **Name taken:** the name card stays open with "That name is taken" and the suggestion chosen. From the Leaderboard or after a race: "That name is taken: publish from the Track Builder".
- The phone changes a name or `pub` only after the server says yes. A failure says "Not published: try again later" or "Not renamed: try again later".
- "exists" says "Already published: <name>"; "not author" says "Only its author can change this track".
- Buttons act once; a late answer is dropped if another track is open, but what the server did is still recorded on the phone.
- The privacy page says publishing and renaming send the track's name, that names and versions are public, that older versions stay reachable by link and leaderboard, and that a name stays after Opt out.

## Decided by the agent
- "Publish as" is a first publish of a new track, so it keeps today's need for a best time.
- A published name is never renamed locally, also before the phone knows who the author is.
- Rename with changed tiles is one call, so both happen or neither.
- **Server first:** update the server before `make publish`, since today's server refuses the new field.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 4 | May a non-author rename a published track on their phone? | No; with changed tiles it is their own new track |
| 7 | Does a new version need a best time? | No |
| 9 | A new phone? | Published tracks come back in the builder ([[spec-20-06-my-tracks-builder]]) |

## Acceptance scenarios
- **Publish.** Given a finished saved track with a best time and Sync on, when Publish is tapped, then its name is sent.
- **Version.** Given my published track with a tile changed, saved and never raced, when Publish is tapped, then it is sent with `of` and keeps its name.
- **Publish as.** Given that, raced once, when published under a new name, then the request has no `of`.
- **Rename.** Given my published track, when renamed, then Mine shows the new name with its times.
- **Offline.** Given Sync off, when Rename is tapped, then the name is unchanged and the message shows.
- **Taken.** Given a 409, then the card stays open with the suggestion.
- **Not mine.** Given a saved published track of another author, then More offers neither Publish nor Rename.
- **Fits.** Given More with all its choices on 568x320, then each is on screen.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `public/privacy.html` and `docs/current/` are updated
- [ ] `make check` passes
