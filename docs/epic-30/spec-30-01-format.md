---
type: spec
status: Built
epic: "30"
updated: 2026-12-25
---
# Spec 30-01: the saved format

**Status:** Built — 2026-12-25, `make check` is still owed by CI
**Epic:** [[epic-30]]
**Pass:** later: changes something shipped
**Deliverable:** rules: how a track keeps placed items and options
**Guarded:** yes: architecture (old item values are no longer accepted)

## Outcome
A track can be an open table, have random boosts, and hold items placed anywhere on the table. Tracks with the old spills, cereal or cups no longer read.

## Out of scope
Effects ([[spec-30-02-driving]], [[spec-30-03-random-boosts]]), drawing, screens, the server and the lobby.

## Contract
Provides to every other spec of [[epic-30]], pure, in `src/game/`:
- A track may have `open: true`, `boosts: true` and `spots: [{ type, x, y }]`, `x` and `y` in tiles on the grid, multiples of 0.5. `writeTrack` and `readTrack` keep them.
- `SPOT_TYPES`, in this order, append only: `honey-s`, `honey-m`, `honey-l`, `milk-s`, `milk-m`, `milk-l`, `juice-s`, `juice-m`, `juice-l`, `crumbs-s`, `crumbs-l`, `cereal-s`, `cereal-l`, `cup`. Each has `kind` and `circles: [[dx, dy, r]]` in tiles round its point; its shape is the union of them.
- Two new sections of the layers string, after `W1` and `S1`, in this order. `O1` + one base64 character: 1 open table, 2 random boosts, 3 both. `P1` + three characters a spot: the index in `SPOT_TYPES`, `dx + 32`, `dy + 32`, where `dx`, `dy` are half tiles from the centre of the top-left cell of the first piece of the race order. Spots are written sorted by `dy`, then `dx`.
- `surfacesOf(layers)` answers all the identity sections, `S1`, `O1` and `P1`, joined by "."; `trackId`, `readTrackId`, `sentAs`, `joinLayers`, `withId`, `withTrackId`, `readLayers` and `writeLayers` carry them. The HTTP and lobby field `surfaces` carries this string.
- `S1` keeps value 8 (boost) only. `readLayers` and `readTrackId` answer `{ ok: false, reason: "retired" }` for a value 1 to 7, after `bad` and `newer`.
- `MAX_SPOTS = 40`; `MAX_LAYERS` grows to hold every section.

Changes [[spec-27-01-surface-format]]: **breaking** for values 1 to 7, as the owner answered. Accepting both was offered and declined. The new sections are additive: an older game reads them as `newer`.
- A `retired` answer also carries `track`: the track with the old values taken out, boosts and waypoints kept. `readTrack` reports `retired: true` when it takes an old item off a tile.

## Business rules
- A track with no item, spot or option has the same code, id, times and board as today.
- A track with boost pads only has the same id as today.
- Two tracks that differ in an option or a spot have different ids.
- One track has one spelling: any other order, a repeated point, more than 40 spots or an offset outside `dx` -23 to 23, `dy` -15 to 15 is `bad`; an unknown type or option bit is `newer`.
- The same id gives the same spots relative to the track, wherever it is placed.
- A cup or cereal heap centred on the start/finish, start or finish piece (from a link, or by moving pieces) leaves the track valid: it does nothing and is not drawn.

## Decided by the agent
- At most 40 spots, one at each half-tile point; shapes may overlap.
- A spot keeps its grid place when pieces move; only the id's offsets change.
- A spot that lands off the table when a track is read from its id is kept and does nothing.
- Sizes across: honey and milk 1, 1.5 and 2 tiles, irregular; juice circles 1.5, 2 and 2.5; crumbs 0.5 and 0.8; cereal heaps of 5 and 10 loops; a cup of radius 0.12.
- `readTrack` drops an unknown spot type.
- `kind` is `honey`, `milk`, `juice`, `crumbs`, `cereal` or `cup`.
- `readLayers` sets `open`, `boosts` and `spots` from the text alone; an option that is off is left out.
- `bad`: sections out of the order W1, S1, O1, P1, or a wrong body length. `newer`: an option value above 3 or a type index of 14 or more.
- `x` and `y` may be off the grid after reading an id; a spot whose offset goes out of range when pieces move is dropped when written.
- Old item names are dropped from tiles; their value positions stay reserved, so boost is still 8.
- Spot shapes may be tuned until release and are frozen after it; a new shape is a new type at the end.
- `src/storage.js` no longer calls a saved track broken for having `surfaces` and no tile item.
- Tests of the old items are replaced on the epic branch, so `make check` passes at every step.
- `SPOT_TYPES` is an array of `{ type, kind, circles }` in the listed order.
- `writeLayers` and `readTrack` drop unknown types, points off the half tile and repeats at one point, and keep the first 40 in sorted order; `open` and `boosts` count only when exactly `true`.
- The `track` of a `retired` answer keeps `open`, `boosts` and `spots`.
- `readLayers` checks `MAX_LAYERS` before splitting the string.
- A retired-name type stays for code not yet moved, until specs 30-02, 30-04 and 30-05 remove it.

## Answered by the owner
- The open table is a property of a track; tiles stay the same.
- Each kind has several sizes and shapes; juice is about a 2 by 2 circle.
- Tracks with today's items are invalid. Boost pads already placed keep working (read this way by the agent from the owner's two answers).

| # | Question | Answer |
| --- | --- | --- |
| 1 | A cup or heap on the start or finish piece? | The track stays valid; it does nothing and is not drawn |

## Acceptance scenarios
- **Round trip.** Given an open track with three spots, when its id is made and read, then the options and spots are the same relative to the start.
- **Plain unchanged.** Given a track with nothing new, then its id is its code, as today.
- **Retired.** Given an id with `S1` value 1, when read, then the reason is `retired`; with only value 8 it reads.
- **One spelling.** Given spots out of order or 41 spots, when read, then `bad`.

## Definition of done
- [x] Each scenario passes as a test, written first
- [x] `docs/current/` describes it
- [ ] `make check` passes
