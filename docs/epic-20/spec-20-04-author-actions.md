---
type: spec
status: Built
epic: "20"
updated: 2026-12-23
---
# Spec 20-04: Publish, Publish as and Rename

**Status:** Built — iPhone tests still to pass in CI — 2026-12-23
**Epic:** [[epic-20]]
**Pass:** later: changes something shipped (publishing, [[spec-09-06-shared-boards]])
**Deliverable:** frontend: the builder's actions, the other Publish buttons and the privacy page

## Outcome
A player publishes a track under its name; the author updates it under the same name, publishes a changed copy as a new track, or renames it.

## Out of scope
Getting a published track back after Delete track or on a new phone ([[spec-20-06-my-tracks-builder]]). Unpublishing. Version numbers.

## Contract
Needs: the two `PUT` calls of [[spec-20-02-names-server]] (mocked until built), and `pub`, `tracks.adopt`, `claimName`, `unlink` and `dropPub` of [[spec-20-03-show-names]].
Provides to [[spec-20-06-my-tracks-builder]], in `src/storage.js`: `owners.get(code, playerId)` answering `{ yours } | null`, and `owners.set(code, playerId, { yours })`, keyed by the `pub` code and the account's player ID. Also the new-version question, which takes an optional flag "replaces a newer version", and a callback fired after each publish and rename; [[spec-20-06-my-tracks-builder]] uses both.

## Business rules
- **Yours.** A saved track with `pub` asks who it belongs to with `PUT /tracks/<pub's fingerprint>` and `{ id, code: pub, ask: true }`, which never writes, when More opens, Sync is on and the phone does not know yet. The answer's `yours` and `name` are kept. While unknown, Save treats it as yours: no name boxes, the name and `pub` kept. Until known, More offers Rename, and Publish when the tiles are changed; with Sync on a tap asks first and then follows the table, so it never publishes or renames on a guess.
- **More** offers, for a saved track with no unsaved changes:

| The track | Offered |
| --- | --- |
| No `pub`, or not yours and tiles changed | Publish, as today (needs a best time) |
| Yours, tiles unchanged | Rename |
| Yours, tiles changed | Publish (new version), Publish as, Rename |
| Not yours, tiles unchanged | Nothing |
| Yours, changed but unfinished or not raceable | Rename only, by the rename call; the changes stay on the phone |

- **Publish** of a changed track of yours sends `of`: same name, no best time needed. The Leaderboard's Publish and the after-race question do the same.
- **Publish as** needs a best time, picks a new name on the name card and publishes without `of`. The original is untouched; the saved track is now the new one.
- **Rename** picks a name on the name card. Unchanged tiles: the rename call. Changed tiles: publish with `of` and `name`; no best time needed.
- **Save** never renames a track with `pub`: yours saves under its name with no name boxes; not yours with unchanged tiles says it keeps its published name; not yours with changed tiles offers the name boxes as for any track, and the save drops `pub`. "Save as new track" is as today.
- Publish with Sync off opens Account, as today. Rename with Sync off says "Turn Sync on to rename"; nothing changes offline.
- **Name taken:** the name card stays open with "That name is taken" and the suggestion chosen. From the Leaderboard or after a race: "That name is taken: publish from the Track Builder".
- The phone changes a name or `pub` only after the server says yes. A failure says "Not published: try again later" or "Not renamed: try again later".
- "exists" says "Already published: <name>", or "Already published by Tabletop Racers" for a built-in (null name); "not author" says "Only its author can change this track".
- Buttons act once; a late answer is dropped if another track is open, but what the server did is still recorded on the phone.
- The privacy page says publishing and renaming send the track's name, that names and versions are public, that older versions stay reachable by link and leaderboard, and that a name stays after Opt out.
- Only 404 `no player` (or 401) logs out. 404 `no track` says "Not published" or "Not renamed".
- **Ask first:** publishing a new version, by any button, asks first, naming the track and saying the new version starts an empty board. So does Rename when the tiles changed. A rename that changes no tiles does not ask.
- **Save** on your changed published track shows a card with **Replace <name>** and **Save as new track**, with no name boxes; the copy gets a random free name.
- **Another author's changed track:** Save fills in a random free name, for both Replace and Save as new track.

## Decided by the agent
- "Publish as" is a first publish of a new track, so it keeps today's need for a best time.
- A published name is never renamed locally, also before the phone knows who the author is.
- Rename with changed tiles is one call, so both happen or neither.
- **Server first:** update the server before `make publish`, since today's server refuses the new field.
- A plain Publish sends the saved name; on 409 the name card opens with the suggestion.
- On 200 with `already` true the server's `name` and `yours` are kept, never the name just picked, which also repairs a lost answer.
- Publishing a new version makes the new code the track's `pub`.
- Going back to an earlier layout of yours offers Publish, though that code is marked published.
- The Leaderboard's and the after-race Publish ask who owns the track first when unknown.
- The after-race question for your changed track names it and says it is a new version.
- An ownership answer arriving while More is open applies at its next opening, so no button moves under a finger.
- The privacy page also says that, with Sync on, the phone asks whether a published track is yours.
- A rename, or a late answer, is recorded on that saved track by its id (`adopt` with `id`).
- "Not yours" for a copy whose tiles already differ from `pub` drops `pub`.
- An `ask` answering 404 `no track` makes the track unpublished, so it can be published again.
- One guard covers Publish, Publish as and Rename, the name card's button included.
- The name card for Publish as and Rename is the save card with its own title and button.
- A 200 with `already` on a call with `of` is a successful new version, not "Already published by...".
- A built-in answer (null `name`) sets no name, `pub` or ownership; after `exists` the phone changes nothing.
- An ownership answer is stored under the player ID that asked; one `ask` per track is in flight.
- A failed `ask` shows "Not published" or "Not renamed"; one answering "not yours" after a tap shows "Only its author can change this track". Nothing else changes.
- The Leaderboard offers Publish for your changed track with no best time too.
- Publishing still sends the owed times first.
- The save card keeps its line about best times and the board staying with the old layout.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 4 | May a non-author rename a published track on their phone? | No; with changed tiles it is their own new track |
| 7 | Does a new version need a best time? | No |
| 9 | A new phone? | Published tracks come back in the builder ([[spec-20-06-my-tracks-builder]]) |
| 18 | What does Save do while the phone does not know whose it is? | Treats it as yours |
| 22 | Your changed track cannot be raced yet? | Rename only |
| 29 | Does Rename on a changed track publish the changes? | Yes |
| 30 | Does publishing a new version ask first? | Only when the tiles change; a plain rename by the author does not |
| 31 | What does Save show for your changed published track? | Replace and Save as new track |
| 34 | Which name is filled in on Save of another author's changed track? | A random free one |

## Acceptance scenarios
- **Publish.** Given a finished saved track with a best time and Sync on, when Publish is tapped, then its name is sent.
- **Version.** Given my published track with a tile changed, saved and never raced, when Publish is tapped, then it is sent with `of` and keeps its name.
- **Publish as.** Given that, raced once, when published under a new name, then the request has no `of`.
- **Rename.** Given my published track, when renamed, then Mine shows the new name with its times.
- **Unknown.** Given no answer about ownership, when a published track is saved, then no name boxes show.
- **Ask.** Given my changed published track, when Publish is tapped and then cancelled, then nothing is sent; a rename with unchanged tiles asks nothing.
- **Offline.** Given Sync off, when Rename is tapped, then the name is unchanged and the message shows.
- **Taken.** Given a 409, then the card stays open with the suggestion.
- **Not mine.** Given a saved published track of another author, then More offers neither Publish nor Rename.
- **Fits.** Given More with all its choices on 568x320, then each is on screen.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [x] `public/privacy.html` and `docs/current/` are updated
- [ ] `make check` passes

## Status notes
The screen scenarios were written after the code, not before it: storage and the rules had tests first (`tests/unit/`), the browser tests (`e2e/published-names.spec.js`) came after.
