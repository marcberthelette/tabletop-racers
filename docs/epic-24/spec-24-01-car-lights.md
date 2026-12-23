---
type: spec
status: Specified
epic: "24"
updated: 2026-12-23
---
# Spec 24-01: car lights

**Status:** Specified — 2026-12-23
**Epic:** [[epic-24]]
**Pass:** later: changes the shipped toy car's looks
**Deliverable:** frontend: four lamps in the toy car's drawing
**Guarded:** no

## Outcome
A player sees at once which end of any toy car is the front: two white lamps at the nose, two red lamps at the tail.

## Out of scope
Light beams, glow, brake lights, blinking, a setting to change or hide the lights, and lights on the leaderboard ghost (it stays flat light blue). The car's size, handling and collision do not change.

## Contract
None: it stands alone. The lamps are parts of the car's data (`makeCar` and the toy car in `src/game/cars.js`, the existing `Part` shape), so the race, own ghost, computer and live cars and the Car screen's pictures draw them. `Part` gains one optional flag, set on the lamps and rims, which only the leaderboard ghost's drawing reads, to skip them. Nothing saved or sent changes: a look is still three words.

## Business rules
- Every car built from the toy car has the same four lamps, whatever its look: all 48 looks and the computer's three colours.
- Front (nose, the way the car drives forward): white. Back: red. They do not change when braking, reversing or falling.
- Each lamp sits on a dark rim and is drawn above the body and pattern.
- The lamps and rims stay inside the car's length and width (rounded corners aside), so the car is no bigger.
- The leaderboard ghost draws no lamp or rim: drawn in one see-through colour, they would show as darker patches.
- The lamps are fixed drawing: no new work each frame.

## Decided by the agent
- Lamp: a rounded rectangle 0.05 wide and 0.035 long (tiles), centred 0.05 to each side of the middle and 0.132 ahead of or behind it.
- Rim: 0.006 wider than the lamp on every side, colour `0x111111`, as the wheels.
- Colours: front `0xffffff`; back `0xff1f1f`, brighter than the red body.
- The own ghost shows the lamps as see-through as the rest of the car.
- The lamps and rims come after the windscreens in the car's parts, so they draw on top and every look carries them.
- The rim has a small corner radius, following the lamp's.
- Tests that count parts by position are moved to the new positions without loosening an assertion.

## Acceptance scenarios
- **Front and back.** Given any of the 48 looks, when the car is built, then it has two white lamps at the nose end and two red lamps at the tail end, each on a dark rim.
- **Red on red.** Given the default red car, when it is drawn in a race, then each red lamp is separated from the body by its rim.
- **Every car.** Given a race with computer cars and an own ghost, or a live race with friends' cars, when the scene is drawn, then each of those cars has the lamps.
- **Leaderboard ghost.** Given a race against a leaderboard ghost, when the scene is drawn, then that ghost has no lamp or rim shapes.
- **Car screen.** Given the Car screen, when it opens, then the large picture and each pattern button show the lamps.
- **Nothing else moves.** Given the car's data, then its length, width and handling numbers are unchanged.

## Definition of done
- [ ] Each scenario passes as a test, written first
- [ ] `docs/current/look.md` says the cars have lights
- [ ] `make check` passes
