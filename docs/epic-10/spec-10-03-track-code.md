---
type: spec
status: Complete
epic: "10"
updated: 2026-12-18
---
# Spec 10-03: one code per track

**Status:** Complete — 2026-12-15
**Epic:** [[epic-10]]
**Deliverable:** the track code in `src/game/code.js`: one short string, the track's id, from which the whole track is recreated exactly.
**Pass:** later. It changes how shipped tracks, best times and ghosts are saved. The code itself is new.

## Outcome
Every track that can be raced, whether built-in, generated or built by hand, has one short code: a single string from which the whole track can be recreated exactly. The code is the track's id. Best times and ghosts are kept under it, and the server will use it to link a leaderboard to a track (owner answer #3). Players see no change, except that editing a saved track no longer warns that it clears best times.

## Out of scope
- Showing, copying or pasting a code: nothing in the game shows it for now (owner answer #3).
- Publishing a track, and the leaderboard: the server epic (owner answer #5). Spec 09-02, still on an unmerged branch, names tracks by their built-in ids; it switches to codes when that branch is next worked on. Whoever races a track joins its leaderboard; a player who builds a track someone already published becomes one of its contributors (owner answer #7). Contributors, and searching tracks by them, are a separate idea.
- Codes for unfinished tracks: they exist only on the player's phone (owner answer #5).
- Generator seeds as codes (owner answer #2).
- Ghosts and best times inside the code.
- Racing a saved track's mirrored or backward versions from the menu: the "Mirrored and reversed tracks" idea. Each would be its own track with its own code.

## Contract
**Provides:** `writeCode(track, mode)` and `readCode(text, at)`, `boxOf(track)` and `MAX_CODE`; the code starts with `T` and a format version digit. Best times and ghosts are kept under it, and [[spec-09-06-shared-boards]] and [[spec-14-01-lobby-rules]] use it as the track's address.

**Needs:** [[spec-02-01-tile-track]] for the tile model. Written after the build, from the code as shipped.

## Business rules
- **One code per track, one track per code** (owner answer #2): every valid track, whether laps or A to B, at any grid size up to 12 by 8, has exactly one code. Two tracks have the same code only when they are the same track: the same mode, pieces and turns in the same layout. Where the layout sits on the grid, and the grid's size, are not part of the track (owner answer #10): the same loop moved over, or on a smaller table, has the same code. A track turned, mirrored or raced the other way round is a different track, with its own code and best times (owner answer #12): one layout can give up to four tracks: forward, backward, mirrored forward and mirrored backward (fewer when the layout is symmetric). A string that is not exactly the code of a valid track is refused, never read as a track. Every valid track that can be built can be written as a code (no layout is left out).
- **Only valid tracks** (owner answer #5): a track has a code only when `checkTrack` passes for its mode. A valid track has no piece off its path, so the route from its start tile covers every tile.
- **Pure:** making and reading codes are pure functions in `src/game/`. Reading a code never throws: a refused string comes back as a problem, like `readTrack`.
- **A track's code never changes** (owner answer #16): a code starts with a format version, is safe in links, and every version stays readable. Changing how an existing track's code is made is a breaking change, to avoid at all cost: it needs a major version and a migration script, for the phones and for the server, which by then holds every published track. A new version that only covers tracks the old one cannot write (such as new tile kinds) leaves every existing code as it is, so it is not breaking.
- **Layers** (owner answer #16): what is raced is a combination of layers, each with its own code. The track layer is mandatory; later layers, such as obstacles, are optional. A race with an obstacle layer is identified by the track code and the obstacle code together, so adding a layer never changes a track's code. This spec builds the track layer only; best times and ghosts are keyed by the track code until another layer exists.
- **The code is the track id** (owner answers #3 and #4): best times and ghosts are kept under the track's code, for built-in and saved tracks alike. The same track, such as a fresh copy of Short loop, has the same best times and ghost wherever it is listed.
- **Saved tracks move to the new format** (owner answer #4): a saved track that is valid is stored by its code (with its name), and its best times and ghosts are moved to keys under that code. The best times and ghosts of the built-in tracks move from their old ids (`short-loop` and the others) to their codes. After this, only the new format is written.
- **Unfinished tracks** (owner answer #5) stay on the phone as their tiles, since they have no code. Once saved valid, they are stored by their code.
- **Nothing is lost moving:** the move runs at every load while old keys remain. An old entry is deleted only after its new one has been written and read back. If storage fails partway, what is not yet moved stays as it was and is moved at the next load. When two old entries move to the same key, the faster best time and its ghost are kept.
- **Editing a saved track** (owner answer #8) changes its code when its tiles change: the edited track has its own best times, and the old ones stay with the old layout (they come back if the tiles are put back). So saving changed tiles no longer clears best times, and the "Save anyway" warning goes.
- **One saved track per code** (owner answer #6): a phone holds each track once, whoever built it. Tapping Save on a track whose code is a built-in track's or another saved track's says at once, before any name is asked, "This track already exists: <name>" with its best time (owner answers #9 and #17), in a small box over the builder with OK. Nothing new is saved. The edits stay in the builder. Copy no longer saves at once (owner answer #14): it opens the copy in the builder unsaved, and nothing is saved until Save is tapped, with the next free name ("Short loop copy") offered when it is saved. Unfinished tracks have no code, so this never applies to them.
- **Saying what was saved** (owner answer #9): after a save of a valid track, the builder says "New track: no best time yet", or, when its code already has a best time (tiles put back as they were), "Saved: best <time>". A track that already exists says so, as above, with its best time or "no best time yet". When contributors come (server epic), this message can say the player was added as one.
- **Where a track sits:** a saved track keeps its grid size and where its layout sits, so it races as it was built, but these are not part of its code. A track made from its code alone (later, from the server) sits in the middle of the full 12 by 8 grid. So two players on the same code can have the table's edge at different distances; accepted (owner answer #10).
- **Duplicates already saved** are merged by the move: a saved track with the same code as a built-in track is removed and its best times and ghosts join the built-in one's; of several saved tracks with one code, the one saved first is kept, with its name (owner answer #13), the others are removed and their times merged (the faster kept). The player is told once, at that load, in a notice like the saves notice: "Mine is the same as Short loop: its times joined it", one line per track removed, with OK (owner answer #11).
- **Deleting a saved track** deletes the best times and ghosts under its current code. Built-in tracks cannot be deleted, so their times stay.

## Decided by the agent
- **Format:** the letter `T` and a format version digit (`1`), then one character for the mode, the start tile's first move and how many turns the last route character holds (0 to 2, so the number of turns is known), then one character each for the layout's width and height (the smallest box round its tiles) and the start tile's column and row inside that box, then the route's turns (straight, left or right), two bits each, three to a character, in URL-safe base64 characters (`A-Z a-z 0-9 - _`). This is safe in links and file names. A lap track's last move back to the start is implied, not written. (At build: the mode, first move and turn count share one character, since a count of up to 94 turns does not fit one character on its own; this keeps the header at 7 characters.)
- **Canonical:** the route is walked from the start tile (`startFinish` for laps, `start` for A to B) in race direction, so there is only one way to write a track. Unused bits at the end must be zero, and the unused 2-bit value is refused, so trailing straights are never confused with padding. A code with extra characters, a route that leaves the grid, crosses itself, or does not close (laps) is refused.
- **Length:** the code's length grows with the track. Short loop is 14 characters (`T1LIFDECAgAICA`), and the longest possible track (96 tiles) is 39.
- **Storage:** a saved valid track is `{ "version": 2, "name", "mode", "code", "cols", "rows", "x", "y" }` (the grid size and the box's top-left cell) under `tabletop-racers:track:<id>`, and an unfinished one is `{ "version": 2, "name", "mode", "tiles", "cols", "rows" }`. Best times and ghosts are `best:<code>:<mode>:<laps>` and `ghost:<code>:<mode>:<laps>` (A-034).
- **A tab running the older game** reads version 2 entries as "Saved by a newer version: reload" and never writes over them (the existing rule). It sees no best times until it reloads.
- **The move, one entry at a time:** write the new entry, read it back, delete the old one, so a nearly full storage needs room for one extra entry only. Before writing it reads the new key again and never replaces a faster best time or ghost, so it is safe run twice or in two tabs.
- **An older tab** still running cached code may write `best:short-loop` or `best:saved-<id>` after the move; the next load moves them too, finding a saved track's code through its version 2 entry. Old `saved-<id>` times whose track no longer exists are deleted, as the old game would have.
- **Ghost clock:** the entries that say which ghost was raced longest ago move with their ghosts, so the 1 MB limit still drops the oldest first (A-022).
- **Reading:** a string longer than the longest possible code is refused before it is read. A straight turned 0 or 180 degrees on the same path gives the same code, and reading a code back turns it the way the builder places it (unconfirmed that both look the same in the tile art) (a start/finish turned round races the other way, so it is a different track).
- **Faked times:** a player can edit their own storage; that matters only once the server exists, and the server must not trust a time from a phone (server epic).
- **Saving a track as itself** (renaming it, or saving tiles unchanged) is not a duplicate: it saves and says "Saved: best <time>" or "no best time yet". A double-tapped Save gives the same message twice and changes nothing more.
- **An untouched copy** left without saving does not ask "Discard changes?".
- **Names in messages** are set as plain text, never as HTML.
- **Merging runs at every load,** so a later built-in track that matches a saved one is merged the same way. A built-in track whose tiles change in a later release gets a new code, and its old times stay under the old code (A-034).
- **Old layouts' times** stay forever; best times are a few bytes, and ghosts are already held to 1 MB (A-022).
- **Mode of an old saved track** at the move comes from its tiles: a start/finish means laps, a start and a finish mean A to B; an unfinished track with neither keeps its saved mode, or laps.
- **A broken version 2 entry** (a code that does not read, or a layout that does not fit its grid at its x and y) is unreadable, with today's "Delete it" notice.
- **The merge notice** names only the tracks removed at that load; a move that fails partway names the rest at the next load, and no line repeats. An older tab that later saves a duplicate version 1 track gets it merged at the next load, with the same notice.
- **Storage ids** stay through the move, renames and tile edits, so none of them makes a second entry. Tracks removed by the merge free their places under the 50-track limit.
- **No rollback:** if the move goes wrong after release, the fix goes forward with a version 3 move (A-034).
- **Which was saved first** comes from the storage id, which starts with the time it was made (`Date.now()` in base 36).
- **Old layouts' times** show again on any saved track that rebuilds that layout ("Saved: best <time>").
- **When both apply** (a taken name and a track that already exists), only "already exists" shows, since it comes first.
- **"Saved first"** is the storage id's first 8 characters read as a base-36 number.
- **The longest code** is 39 characters (7 header characters and 32 for the route).
- **A partial move:** tracks not yet moved are still listed and raced; nothing disappears until it has moved. (At build: a best time or ghost whose move failed shows again once a later load moves it; a race in between keeps its best under the code, and the move keeps the faster of the two.) Two tabs merging at once may both show the merge notice; the removal happens once.
- **Tests** use fixed seeds for the 1,000 generated tracks, so a failure can be run again.
- **The build pull request is `guarded`:** it changes the saved data format and sets the id the server will rely on (an API contract).
- **Ghosts follow the layout:** ghosts are stored as grid positions (`src/game/ghost.js`), so a ghost shown on the same layout sitting elsewhere (merged by the move, or rebuilt elsewhere) is shifted by the difference between where the layout sits now and where it sat when the ghost was raced. A saved ghost records that position.
- **Merge order:** a duplicate's times and ghosts are moved before its track entry is deleted, so the rule that deletes times of tracks that no longer exist never takes them.
- **Two tabs saving the same new track at once** may both save it; the merge at the next load removes the later one, with the notice.
- **After the first Save of a copy** the builder holds the new storage id, so a second Save is "saving as itself".
- **Symmetric layouts:** a mirrored track can have exactly the tiles of the backward one, so it has the same code; one layout gives up to four tracks, and the "One code each" test uses a lopsided track.
- **The built-in tracks' codes** are fixed in a test, so a code changed by accident fails `make check` (owner answer #16). "Saved first" ties go to the whole storage id compared as text.
- **The server, later,** reads codes with the same pure reader and never trusts one from a phone (server epic).
- **Which best time a save message shows:** for a lap track, the best for the laps last chosen on the menu (3 at first), named with its laps ("best 0:38.20 · 3 laps"); for A to B, the run's best. The message shows in the line under the grid for 4 seconds, or until the next edit.
- **Under `?test`:** `window.__game` reports the code of the chosen track, so browser tests can check the keys.
- **The "already exists" box** is one line: "This track already exists: Short loop · best 0:38.20 · 3 laps", or "· no best time yet". It reuses the question card with one button, OK.
- **Saved as itself with no best time** says "Saved: no best time yet"; a new code with none says "New track: no best time yet".
- **Deleting a track whose code another track also has** (only possible from two tabs saving at once) keeps the times, which belong to the other track too.
- **Reading a code** also checks that writing the track again gives exactly the same string, so only the one way of writing a track reads.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic | Epic 10 |
| 2 | Generator seed or track code? | A track code: unique, every possible track can be written, each with one id |
| 3 | What can a player do with it? | Nothing for now; it is how the server will link a leaderboard to a track |
| 4 | Does the code replace how tracks are saved? | Yes: tracks saved the old way move to the new format, and from then on only the new format (the track id) is used |
| 5 | Every track, or only valid ones? | Only valid tracks; unfinished tracks exist only on the player's phone. Publishing a finished track belongs to the server epic. |
| 6 | One track saved more than once? | No: the same track is saved only once, whoever built it |
| 7 | Two players build the same track? | It is one track: anyone who races it joins its leaderboard, and a player who builds a track that exists becomes a contributor to it. Contributors are another idea, out of scope here |
| 8 | Editing a saved track: do its old times stay with the old layout, with no \"Save anyway\" warning? | Yes: old times stay with the old layout, no warning |
| 9 | What does saving say? | A new track: \"New track\", no best time yet. A track that already exists: says it exists, with its best time (or the same as a new track when it has none). Later, with contributors, it can say the player was added as one |
| 10 | The same loop elsewhere on the grid, or on another grid size: the same track? | Yes |
| 11 | Tell the player when the move merges a duplicate saved track away? | Yes, once |
| 12 | A track turned or mirrored: a different track? | Yes. One layout can give four tracks: forward, backward, mirrored forward and mirrored backward |
| 13 | Two saved tracks merged by the move: which keeps its name? | The one saved first; to revisit later (in the ideas) |
| 14 | Copy opens the copy unsaved in the builder? | Yes: it is saved only when Save is tapped |
| 15 | Save also creates a track's backward and mirrored versions? | No: that is the \"Mirrored and reversed tracks\" idea |
| 16 | Does a track keep its code forever? | Yes: changing how the id is made is a breaking change, avoided at all cost, with a major version and a migration script (phones and server) if it ever happens. New things come as layers: the track id is mandatory, others such as obstacles are optional, and a race is on the combination |
| 17 | Save on a track that already exists: say so before asking for a name? | Yes, right away |

Design review: 6 rounds; round 6 found no question for the owner.

## Acceptance scenarios
- **Round trip.** Given every built-in track and 1,000 generated tracks, when each is written as a code and read back, then the same track comes back.
- **One code each.** Given two valid tracks that differ in one turn, one cell of the layout, or the mode, or that is the other one turned or mirrored, when both are written, then the codes differ. The same track gives the same code, whatever order its tiles are listed in, wherever it sits and whatever the grid size.
- **Moved is the same.** Given Short loop (8 by 5) and the same loop built two cells in from the corner of a 12 by 8 grid, when the second is saved, then the builder says "This track already exists: Short loop".
- **Every track can be written.** Given a valid loop that fills a whole 12 by 8 border, and a one-row A to B track, when they are written and read back, then each comes back the same.
- **Bad codes refused.** Given an empty string, a wrong version, extra characters, non-zero unused bits, a route that leaves the grid, crosses itself or does not close, when it is read, then it is refused with a problem and nothing throws.
- **Unfinished has no code.** Given a track that fails `checkTrack`, when its code is asked for, then there is none.
- **Saved tracks move.** Given storage from the current game with a valid saved track with a best time and ghost, an unfinished saved track, and a best time on Short loop, when the new game loads, then the valid track is stored by its code, the unfinished one by its tiles, and every best time and ghost is found under the new keys, with the old keys gone.
- **A failed move loses nothing.** Given storage that fails after the first write, when the game loads twice (the second time working), then every track, best time and ghost is found in the new format, and none was lost in between.
- **Same track refused.** Given Short loop and a saved track "Mine", when the player builds the same tiles as either and saves, then nothing new is saved, the builder says "This track already exists: Short loop" (or "Mine") with its best time or "no best time yet", and the edits stay.
- **Copy opens unsaved.** Given Short loop, when the player taps Copy, then the builder opens the copy with nothing saved, and saving it unchanged says "This track already exists: Short loop" and saves nothing.
- **Duplicates merged.** Given old storage with two saved tracks of the same layout, one with a best time of 40 s and one of 38 s, and a saved track with Short loop's tiles, when the new game loads, then the one saved first is left, with its name, 38 s and its ghost, and the Short loop copy is gone with its times joined to Short loop's, and one notice names both removed tracks.
- **Editing keeps times.** Given a saved track with a best time, when the player changes one tile and saves, then no warning shows, the builder says "New track: no best time yet", and turning the tile back and saving says "Saved: best <time>" with the old best time.
- **Deleting keeps other times.** Given a saved track whose tiles were edited after a best time was set, when the player deletes it, then the times under its current code are deleted and the times of its earlier tiles stay.

## Definition of done
- [x] Each scenario passes as a test, written first: codes and the move in `tests/`, copies, edits and deletes in `e2e/` on both phones.
- [x] `docs/current/tracks.md`, `docs/current/builder.md` and `docs/current/racing.md` describe codes and the new keys.
- [x] `make check` passes.

## Status notes
- 2026-12-18: the owner played the game and confirmed the manual checks are done, how a turned straight looks in the tile art included. A merged track keeps the name of the one saved first; the revisit is a line in docs/ideas.md.
