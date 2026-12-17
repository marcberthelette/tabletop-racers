---
type: epic
status: Specified
epic: "10"
updated: 2026-12-17
---
# Epic 10: generate a track

**Status:** Specified — 2026-12-13
**Kind:** Feature

## Goal
A player who does not want to start from an empty grid taps one button in the builder and gets a lap track that can be raced at once, to race as it is or edit further. The menu offers more loops made the same way, and a Random choice for a player who does not want to choose. Tracks are named by picking words from lists, never by typing.

## Specs, in build order
1. [[spec-10-01-generate-laps]]: a Generate button in the builder that fills the grid with a random, valid lap track.
2. [[spec-10-02-more-tracks]]: six more built-in loops made with the generator, and a Random choice in the menu that races one of the eight lap tracks.
3. [[spec-10-03-track-code]]: one code per valid track, used as its id for best times, ghosts and, later, the server's leaderboard; saved tracks move to it.
4. [[spec-10-04-track-names]]: track names picked from lists, and a Save that tells a rename from a replace or a new track.

Specs 01 to 03 are a first pass: nothing like them is shipped. Spec 04 is a later pass: it changes how shipped tracks are named and saved.

## Answered by the owner (2026-12-13)
| # | Question | Answer |
| --- | --- | --- |
| 1 | Which epic | A new epic: generate a track |
| 2 | Which track types | Laps only; no choice screen when the builder opens |
| 4 | One code per track (2026-12-13) | A code for every valid track, unique, as the track id; saved tracks move to it; nothing shown to players yet |
| 3 | More tracks in the menu (2026-12-13) | Six new named loops made with the generator, and a Random choice that picks one of the eight lap tracks; generating is done in the builder only |

## Out of scope
Generating A to B tracks, generating a track from the menu, a choice screen when the builder opens, size or difficulty settings, new tile kinds.
