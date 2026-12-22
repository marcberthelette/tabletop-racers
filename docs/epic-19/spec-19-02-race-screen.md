---
type: spec
status: Specified
epic: "19"
updated: 2026-12-22
---
# Spec 19-02: the Race screen

**Status:** Specified — 2026-12-22
**Epic:** [[epic-19]]
**Pass:** later: changes something shipped
**Deliverable:** frontend: the single-player screen for one track

## Outcome
Race shows one track: its drawing, the player's best and the track record on the left with the track's options below, and a separate Race against menu for opponents and ghost. Mockups: `spec-19-02-race.png`, `spec-19-02-race-against.png` (the choices in it are examples).

## Out of scope
Mirror, reverse, weather and other new options (only room is left for them), notifications, tournaments, friends.

## Contract
Needs: the frame, `trackSvg` and `openPicker` of [[spec-19-01-track-picker]]; the existing `GET /api/v1/boards/<fingerprint>/<laps>`.
Provides: `openRace({ code, mode, laps, ghost })`, which [[spec-19-03-main-menu]] and later notifications call.

## Business rules
- Left column, top to bottom: track name, "Your best", "Track record" with its holder, then the track's options. Today's only option is Laps (1 to 5, a stepper). No control shows for an option that does not exist.
- Track record: the board's first row for this track and laps. Asked only with Sync on, with no player ID, and only after the track and laps stay chosen for one second. Otherwise, or on an unpublished track or no answer, it shows a dash and the reason.
- Action bar: Change track (the picker), Race against, Race.
- Race against holds Opponents, Opponent level and My ghost, with the values Settings has today. Opponents and level leave Settings.
- The Leaderboard icon is on this screen (and on Race's pause menu), nowhere else.
- Edit, Share and Publish are not on this screen ([[spec-19-04-builder-section]]).
- A ghost picked on the leaderboard is named in Race against and can be cleared there.

## Decided by the agent
- The record is kept for the visit, so going back and forth does not ask twice.
- The last track and laps raced are remembered across reloads, in the settings entry.
- The options scroll when they do not fit, with a visible cue; Laps is first.
- This screen replaces the menu card. Until [[spec-19-03-main-menu]] its action bar also holds Multiplayer and Track Builder.

## Acceptance scenarios
- **Record with Sync on.** Given a published track, when it stays chosen for a second, then the record and holder show.
- **Nothing sent without Sync.** Given a guest, when a track is chosen, then no request is made and the record shows a dash.
- **Laps.** Given 3 laps, when + is tapped, then 4 laps shows, with that lap count's best and record.
- **Race against.** Given opponents set to a number, when Race is tapped, then that many computer cars race.
- **Change track.** Given the picker, when a card is tapped, then the Race screen shows that track.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] The screens of this spec are in the layout test of [[spec-19-01-track-picker]] and pass it at all three sizes
- [ ] `docs/current/` says how these screens work now
- [ ] `make check` passes
