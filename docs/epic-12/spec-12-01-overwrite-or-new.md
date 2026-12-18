---
type: spec
status: Superseded
epic: "12"
updated: 2026-12-18
---
# Spec 12-01: overwrite or new track

**Status:** Superseded — replaced by [[spec-10-04-track-names]] on 2026-12-18
**Epic:** [[epic-12]]
**Pass:** later. It changes what a saved track does today: an edited track no longer quietly gets a new code, and a save now asks a question.

## Outcome
A player who edits a saved track and saves it is asked whether to overwrite the track or save a new one. Overwrite replaces the track under its name, and keeps the older versions. New track asks for a new unique name. Only the author can overwrite; anyone else sees Overwrite greyed out.

## Out of scope
- Publishing to the server, and search of other players' tracks: epic 09 and the search idea in `docs/ideas.md`.
- Authorship across devices. An author is only known on the device that saved the track, until epic 09 gives accounts a server.
- Copying a track as a new copy with a button. A copy is made by editing and saving.
- Renaming a saved track as its own step. The name box is used only when a new track is saved.
- Track families or any link between tracks beyond their name and author.

## Business rules
- A track's name is unique among saved tracks. A name is set when a track is first saved, and that save is never a question.
- The track's author is the player who first saved it. Only the author may overwrite it.
- Overwrite replaces the track's tiles and keeps its name. The changed tiles get a new code (spec 10-03), so the new version has no best time yet.
- Older versions of a track are kept in storage with their best times and ghosts, and are not listed. The list shows one entry per name: the newest version.
- Saving an edited track whose tiles are the same as a saved track is not a new version: the existing rule of spec 10-03 applies ("This track already exists", or "Saved: best <time>" for the same track).
- Saving an edited track whose tiles changed asks: Overwrite existing track, or New track. Nothing is written until the player chooses.
- New track asks for a name. The name must be unique, as the rule above says; a name in use is refused with "That name is taken", as today.
- If the player is not the author, Overwrite is greyed out and says "Only the author can overwrite this track". New track is always available.
- Nothing is lost by either choice: the old version stays, as its own code, until the player deletes the track (spec 10-03 rules for delete apply to the newest version).

## Decided by the agent
- The name box keeps the track's name when the question is asked; New track clears it and asks for a new name. Name changes are not allowed with Overwrite; to rename, choose New track. The owner may want Overwrite to allow a rename.
- The author is the player who first saved the track on this device. A guest has no name, so the device is the author; a logged-in player's tracks keep that player as author on this device.
- Overwrite with a changed name is not offered; the question shows New track only.
- The question is a small card with three buttons: Overwrite, New track, Cancel. Cancel keeps the edits.
- Greyed-out Overwrite keeps its text and is read by screen readers with the same wording.
- Old versions are not limited in number on this device; storage is a few bytes each, as in 10-03.

## Acceptance scenarios
- **Overwrite a changed track.** Given a saved track "Nasty donut" by this player, when the player changes a tile and saves, then the question shows Overwrite existing track and New track, and Overwrite keeps the name "Nasty donut" (browser test).
- **Overwrite keeps the old version.** Given "Nasty donut" with a best time, when the player overwrites it with changed tiles, then the list shows one "Nasty donut", the builder says "New track: no best time yet", and the old best time is still stored under its code (unit test on storage).
- **New track needs a new name.** Given "Nasty donut" and a changed tile, when the player picks New track, then the name box is empty and a name in use, such as "Nasty donut", is refused with "That name is taken" (browser test).
- **Someone else's track.** Given a saved track authored by another player on this device, when the player changes a tile and saves, then Overwrite is greyed out with "Only the author can overwrite this track" and New track works (browser test).
- **Same tiles, no question.** Given a saved track, when the player saves it with no tile change, then no question shows and the existing "Saved" message appears (browser test).
- **Cancel.** Given the question is shown, when the player taps Cancel, then nothing is saved and the edits stay.

## Definition of done
- [ ] Each scenario passes as a test, written first.
- [ ] Rules are drawn in `src/render/` and `src/ui/` only; the rule of which choice is allowed lives in `src/game/` with a unit test.
- [ ] `docs/current/builder.md` and `docs/current/tracks.md` describe the question and the old versions.
- [ ] `make check` passes.

## Status notes
- 2026-12-18: [[spec-10-04-track-names]] built the question this spec asked for: a saved track whose layout changed offers Replace or Save as new track, and the old layout keeps its code, best times and ghosts. It also lets Replace rename, and picks names from lists instead of typing them, which this spec did not allow.
- Not built, on purpose: only the author may overwrite. On a phone the only tracks written by someone else are ones opened from a link, and overwriting one's own saved copy takes nothing from its sender. It would matter only if saved tracks followed an account across devices; it is a line in `docs/ideas.md` for then.
