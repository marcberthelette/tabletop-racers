---
type: spec
status: Complete
epic: "04"
updated: 2026-12-18
---
# Spec 04-01: ghost of the best run

**Status:** Complete — 2026-12-13
**Epic:** [[epic-04]]
**Deliverable:** the ghost: the recorder and the sample format in `src/game/ghost.js`, saved ghosts in `src/storage.js` and the see-through car drawn in `src/render/scene.js`.
**Pass:** first

## Outcome
When a player races a track they have finished before, with the same mode and laps, a see-through car replays their best run of it from "Go" to the finish, so they can see whether they are ahead or behind.

## Out of scope
Leaderboards and other players' ghosts, sharing or exporting a ghost, several ghosts at once, a setting to turn it off, a time gap shown on screen, the builder's test drive, sound.

## Contract
**Provides:** `createRecorder()`, `readGhost` and `writeGhost`, `poseAt(ghost, step)` and `isFaster(ghost, time)`, the limit `MAX_STEPS`, and `createGhosts(open, limit)` with the key `tabletop-racers:ghost:<track>:<mode>:<laps>`. Later specs ([[spec-14-04-live-race]] among them) draw other cars the way the ghost is drawn.

**Needs:** [[spec-02-03-race]] for the clock and the best times, and [[spec-02-02-drive]] for the car's pose. Written after the build, from the code as shipped.

## Business rules
- **A run is the whole race** (owner answer #1): with 3 laps chosen, the ghost is the best 3-lap run of that track in that mode. One ghost per track, mode and laps, as for best times.
- **Always the player's own** (owner answer #2): the ghost is a run made on this phone, in this browser.
- **What is kept** (owner answer #3): the car's positions through the run, 30 times a second, not the buttons pressed, so a later change to the handling never changes how an old ghost drives.
- **The ghost** starts with "Go" and follows the recorded run step by step: every lap, every fall (spinning and shrinking where the car fell) and the finish. After its finish it is gone.
- **It never touches the race:** the player drives through it, it never slows or blocks anything, and it changes no time, lap or best time.
- It runs on the race's steps: pausing freezes it, Restart and Race again start it from the beginning, and the same race always shows it in the same places.
- **Which run becomes the ghost:** a finished run is kept as the ghost when there is no ghost yet for that track, mode and laps, or when it is faster than the ghost. A quit or restarted race keeps nothing, as for best times.
- **Kept on this phone only,** through `src/storage.js`, like best times, and never sent anywhere. When a track's best times are cleared (its tiles changed) or the track is deleted, its ghosts go too.
- When a ghost cannot be saved (storage off or full), the race and its best time carry on as today, with no error.
- **Ghosts never crowd out tracks or best times** (owner answer #4): all ghosts together get at most about 1 MB. When a new ghost does not fit, the ghosts raced longest ago are deleted until it does. To be looked at again when leaderboards are worked on.
- **Speed:** a race with a ghost keeps 60 frames per second on a mid-range phone, and drawing it creates nothing new each frame.

## Decided by the agent
- Best times saved before ghosts existed have no recording, so the first finished run becomes the ghost even if it is slower than the best time shown; after that only a faster run replaces it. Otherwise a player with an old record they cannot beat would never see a ghost.
- **The look:** the same toy car at 40% opacity, with no shadow, drawn above the props and below the player's car.
- No ghost in the builder's test drive or with the test-only world and car, which save no best time either.
- No on/off setting for now; one could go in [[settings]] later.
- **Recording:** every second step (30 a second) the car's x and y (in hundredths of a tile), heading (in 1/1000 of a full turn) and fall scale (in hundredths) are kept as whole numbers; between two samples the ghost is drawn halfway, its heading taking the shorter way round.
- **Saved** as one entry per ghost under `tabletop-racers:ghost:<track>:<mode>:<laps>`, next to the best time's key: `{ v: 1, owner: "me", time, samples }`, with the samples packed as text (16-bit numbers, base64). `owner` leaves room for other players' ghosts later. About 15 to 30 KB for a 1 to 2 minute run.
- A run longer than 10 minutes (36,000 steps) is not recorded, so a ghost never passes about 150 KB.
- An entry that cannot be read, or has a version this game does not know, counts as no ghost; a newer version's entry is never written over (as for saved tracks).
- The ghost's position for each step comes from a pure function in `src/game/` (the recording and the step number in, a pose out), so unit tests cover it; `src/render/` only draws it.
- `window.__game` (under `?test`) reports the ghost's pose, or none, so the browser tests can see it.
- The 1 MB is counted as the length of the ghost entries' text; each ghost records when it was last raced (a count kept in storage that goes up by one per race, not a clock), and the lowest goes first. A single ghost bigger than the whole space is not saved.
- A finish saved twice changes nothing: the save reads storage, compares and writes in one call, and only a strictly faster run replaces the ghost.
- Two tabs: each save compares with what is in storage at that moment, so the faster run stays; a tab that loaded a ghost replays it until its next race.
- A ghost edited by hand or corrupted counts as no ghost unless it is valid: at most 36,000 samples, a time that matches the number of samples, well-formed base64, numbers only. It never throws, never stops the race and is never written over.
- An edited ghost's positions off the grid are drawn anyway; the ghost never touches the race.
- If the best time saved but the ghost did not, the next finished run counts as the first (as for best times from before ghosts).
- The ghost's time is in whole steps, like best times.
- Known gap: if a built-in track's tiles change in a later release, its ghosts are cleared the same way its best times are handled then.
- A saved track's `ghost:saved-<id>:*` entries are removed where its best times are cleared today (tiles changed, or deleted).
- Recording uses one array sized for 10 minutes, made once per race, so it creates nothing new each step.
- When this is built, A-011's reason ("a replay or ghost needs only the inputs") gets a replacement entry: ghosts keep positions (owner answer #3).
- "A time that matches the samples": exactly floor(time / 2) + 1 samples, one every second step counting step 0; anything else is no ghost.
- The "last raced" count is one key, `tabletop-racers:ghost-clock`, raised when a race with a ghost starts.
- Making room writes the new ghost first, then deletes the oldest others; the ghost being replaced is never lost before its replacement is written.
- A ghost is saved even if saving the best time failed in the same finish; each is compared with its own stored value.
- A track's ghosts are matched by the prefix `ghost:<track>:`, trailing colon included, so track `a` never clears track `ab`.
- The "Tracks still save" test fills ghosts to the limit, then saves 50 tracks, the most allowed (A-009).

## Answered by the owner (2026-12-13)
| # | Question | Answer |
| --- | --- | --- |
| 1 | What is a run? | The whole race: with 3 laps chosen, the ghost is the best 3-lap run of that track |
| 2 | Whose ghost? | Always the player's own for now; leaderboard ghosts may come later |
| 3 | What does a saved ghost hold? | The car's positions, 30 times a second, not the buttons pressed |
| 4 | May ghosts fill storage so that saving a track or best time fails? (review round 1) | No: all ghosts get about 1 MB; when a new one does not fit, the ghosts raced longest ago go. Look at this again when leaderboards are worked on |

## Acceptance scenarios
- **No ghost the first time.** Given a track, mode and laps never finished on this phone, when the race starts, then there is no ghost (browser test).
- **The first run becomes the ghost.** Given no ghost, when a run is finished, then it is saved as the ghost for that track, mode and laps (unit test).
- **Only faster replaces it.** Given a ghost of 40.00 s, when a run of 42.00 s finishes, then the ghost is still the 40.00 s run; when a run of 39.00 s finishes, then it becomes the ghost (unit test).
- **The whole run.** Given a ghost of a 3-lap run, when it is replayed, then at each step it is where the recorded car was, within a hundredth of a tile, through all 3 laps and the finish, and gone afterwards (unit test).
- **Falls replay.** Given a recorded run with a fall, when the ghost reaches it, then it shrinks and comes back as the car did (unit test).
- **Laps and modes kept apart.** Given a ghost for Short loop at 3 laps, when Short loop is raced at 1 lap, then there is no ghost (unit test).
- **Seen on a phone.** Given a finished 1-lap race on Short loop, when Race again is tapped and the countdown ends, then the ghost is drawn see-through and moves along the track while the player's car waits on the line (browser test, both phones).
- **Never in the way.** Given a race with a ghost, when the player drives through it, then speed, time and laps are the same as without a ghost (unit test).
- **Pause freezes it.** Given a race with a ghost, when paused for a while and resumed, then the ghost goes on from where it stopped (browser test).
- **Cleared with the track.** Given a saved track with a ghost, when its tiles change and it is saved, or it is deleted, then its ghosts are gone (unit test).
- **Storage full or broken.** Given storage that throws or is full, when a run finishes, then the best time behaves as today, nothing shows an error, and there is no ghost next time (unit test).
- **Ghosts stay in their space.** Given ghosts filling about 1 MB, when a new ghost is saved, then the ghosts raced longest ago are deleted until it fits, and the total stays under about 1 MB (unit test).
- **Tracks still save.** Given ghosts at their limit, when a track is saved, then it saves (unit test).
- **Saved twice.** Given a run just saved as the ghost, when the same finish is saved again, then the ghost is unchanged (unit test).
- **Unreadable ghost.** Given a ghost entry that cannot be read, or a newer version's, when the race starts, then there is no ghost and the entry is not written over (unit test).
- **Not in a test drive.** Given the builder's test drive, when it is finished, then no ghost is saved (browser test).

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] [[racing]] and [[look]] in `docs/current/` describe the ghost
- [x] `make check` passes

## Status notes
- 2026-12-18: the 1 MB limit on ghosts stays as decided (A-022). The note "to be looked at again when leaderboards are worked on" is taken up by issue #235 (the limit deletes a ghost the server still holds), the owner's choice instead of a named epic.
