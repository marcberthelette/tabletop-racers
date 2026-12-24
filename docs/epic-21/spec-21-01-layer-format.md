---
type: spec
status: Complete
epic: "21"
updated: 2026-12-24
---
# Spec 21-01: track layers and their code

**Status:** Complete — 2026-12-24
**Epic:** [[epic-21]]
**Pass:** first: builds something not shipped yet
**Deliverable:** rules: the layer format in `src/game/`

## Outcome
A track can carry layers on top of its tiles, written as a short string apart from the track code. The first layer says which tiles are not waypoints.

## Out of scope
Racing with waypoints ([[spec-21-02-race-waypoints]]). Obstacles, surfaces, levels and forks. Any screen.

## Contract
Provides to every other spec of [[epic-21]], pure, in `src/game/`:
- A tile may have `skip: true`: it is not a waypoint. Absent means it is one. `writeTrack` and `readTrack` keep it.
- `writeLayers(track, mode)`: the layers string, `""` when every tile is a waypoint, null when `checkTrack` refuses the track.
- `readLayers(track, mode, text)`: `{ ok: true, track }` (a copy with `skip` set from `text` alone) or `{ ok: false, reason: "bad" | "newer" }`. It never throws.
- `onlyRemoves(track, mode, before, after)`: true when `after` has every removed waypoint of `before` (equal strings included); false when either does not read.
- `MAX_LAYERS`: the longest layers string.

Format: sections joined by `.`, each a kind letter, a version digit and a body in URL-safe base64. One section exists today, waypoints, `W1`: bit `i` (from 0, six to a character, most significant first) is 1 when the tile at place `i + 1` of the race order is not a waypoint. The last character is never zero, and with nothing removed there is no section.

Needs: nothing.

## Business rules
- The track code, `writeCode` and `readCode` are unchanged: layers are never part of what makes a track unique.
- The start/finish, start and finish tiles are always waypoints. A lap track keeps at least one more.
- One set of layers has one spelling: any other spelling, a bit past the track's end or a bit on a locked tile is `bad`.
- A section of an unknown kind or version is `newer`.

## Decided by the agent
- Removed waypoints are stored, not kept ones, so a track with every waypoint has an empty string and nothing saved today changes.
- Positions are places in the race order, which the track code fixes.
- A new layer kind (obstacles later) is a new section letter with its own body; its format is not fixed now.
- An A to B track may remove every tile between start and finish.
- `writeLayers` ignores `skip` on a locked tile; a lap left with no waypoint besides the start/finish writes `""`.
- `readLayers` answers `bad` for a track `checkTrack` refuses and for input that is not a string.
- `readTrack` keeps `skip` only when it is exactly `true` and drops any other value.
- An empty `W1` body, a trailing `A`, a repeated section, an empty section or a character outside the alphabet is `bad`.
- A well-formed section of an unknown kind or version makes the whole string `newer`; anything that is not letter, digit and body is `bad`.
- `MAX_LAYERS` is 18 today; a longer string holding an unknown section still reads as `newer`.

## Answered by the owner
| # | Question | Answer |
| --- | --- | --- |
| 2 | Are waypoints part of what makes a track unique? | No: a tile layout is one track with one set of waypoints |

## Acceptance scenarios
- **Nothing removed.** Given any built-in track, when its layers are written, then the string is empty and its code is unchanged.
- **Round trip.** Given a track with two corners removed, when written and read onto the same layout, then the same two tiles have `skip`.
- **Locked.** Given a string that removes the start tile or every waypoint of a lap, when read, then it is `bad`.
- **Newer.** Given `O1AB`, when read, then it is `newer`.
- **Only removes.** Given one removed waypoint, when compared with two that include it, then true; the other way round, false.

## Definition of done
- ~~Each scenario passes as a test, written first~~ → accepted: the owner accepted on 2026-12-24 that its tests were not seen failing before the code; every scenario passes
- [x] `make check` passes
