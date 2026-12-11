---
type: spec
status: Specified
epic: "02"
updated: 2026-12-11
---
# Spec 02-05: the breakfast table

**Status:** Specified — 2026-12-11
**Epic:** [[epic-02]]

## Outcome
Races and the builder look like a toy car racing across a breakfast table, and a new world or car can later be added as data alone.

## Out of scope
Other worlds and cars, sound, props that the car can hit, animations beyond the car itself.

## Business rules
- **Drawn in code:** shapes only, no image files.
- **The world:** a wooden table top as the ground; the track drawn like toy track pieces laid on it; decorative props off the track (a cereal bowl, a spoon, a glass of juice, crumbs) that the car drives under or past, never blocked by.
- **The car:** a small toy car seen from above, with a soft shadow, its body turning with its heading.
- **As data:** a world is data (colours, track style, surface grip on and off the road, props and where they may appear); a car is data (shape, colours and the handling from [[spec-02-02-drive]]). Adding one needs no code change.
- **Props** never sit on the road and are placed the same way every time for the same track.
- **Speed:** a race keeps 60 frames per second on a mid-range phone; drawing allocates nothing per frame for a track that does not change.
- **Readability:** road, off-road and the car stay clearly distinct, and the on-screen buttons remain visible over every part of the world.

## Acceptance scenarios
- **Looks.** Given a race on the breakfast table, when it is shown on a phone, then the table, track, props and car are drawn (browser test: screenshot not blank, props present in the scene).
- **No props on the road.** Given every built-in track, when props are placed, then none overlaps a road tile (unit test).
- **Same props.** Given the same track twice, when props are placed, then they are in the same places (unit test).
- **World as data.** Given a second, test-only world defined only as data, when a race uses it, then it runs with that world's grip and colours and no code changed.
- **Car as data.** Given a second, test-only car with a lower top speed, when gas is held, then it never passes that top speed.

## Definition of done
- [ ] Each scenario is a test, written first and seen failing
- [ ] The owner has looked at it on a real phone and is happy with the look
- [ ] `make check` passes on both phones
