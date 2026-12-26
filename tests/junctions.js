// Tracks whose road splits and joins again (epic 32), shared by the unit tests.

/** @typedef {import("../src/game/track.js").Track} Track */

/** @param {[number, number, string, number, boolean?][]} list @returns {Track} */
const track = (list) => ({
  cols: 12,
  rows: 8,
  tiles: list.map(([x, y, type, rotation, flip]) => ({
    x,
    y,
    type: /** @type {any} */ (type),
    rotation: /** @type {any} */ (rotation),
    ...(flip && { flip }),
  })),
});

/** The road round the north side, the same in every lap here. @type {[number, number, string, number][]} */
const NORTH = [
  [4, 2, "straight", 90],
  [3, 2, "straight", 90],
  [2, 2, "curve", 0],
  [2, 3, "straight", 0],
  [2, 4, "curve", 270],
];

/** The side way under the split: from 3,4 south, east and up into 6,4. @type {[number, number, string, number][]} */
const UNDER = [
  [3, 5, "curve", 270],
  [4, 5, "straight", 90],
  [5, 5, "straight", 90],
  [6, 5, "curve", 180],
];

/**
 * West along the north, then east along row 4: the road splits at 3,4, goes straight on or under,
 * and joins at 6,4.
 */
export const SPLIT_LAP = track([
  [5, 2, "startFinish", 270],
  ...NORTH,
  [3, 4, "junction", 90],
  [4, 4, "straight", 90],
  [5, 4, "straight", 90],
  [6, 4, "junction", 270, true],
  [7, 4, "curve", 180],
  [7, 3, "straight", 0],
  [7, 2, "curve", 90],
  [6, 2, "straight", 90],
  ...UNDER,
]);

/** The same road raced the other way round: 6,4 splits and 3,4 joins. */
export const BACKWARD_LAP = {
  ...SPLIT_LAP,
  tiles: SPLIT_LAP.tiles.map((t) =>
    t.type === "startFinish" ? { ...t, rotation: /** @type {const} */ (90) } : t,
  ),
};

/** The straight way comes into the join by its side arm, and the side way by its straight one. */
export const SIDE_JOIN_LAP = track([
  [5, 2, "startFinish", 270],
  ...NORTH,
  [3, 4, "junction", 90],
  [4, 4, "straight", 90],
  [5, 4, "straight", 90],
  [6, 4, "junction", 180],
  [6, 3, "straight", 0],
  [6, 2, "curve", 90],
  ...UNDER,
]);

/** A split inside the straight way of another. */
export const NESTED_LAP = track([
  [5, 2, "startFinish", 270],
  [6, 2, "straight", 90],
  [7, 2, "straight", 90],
  [8, 2, "curve", 90],
  [8, 3, "straight", 0],
  [8, 4, "curve", 180],
  [4, 2, "straight", 90],
  [3, 2, "straight", 90],
  [2, 2, "straight", 90],
  [1, 2, "curve", 0],
  [1, 3, "straight", 0],
  [1, 4, "curve", 270],
  [2, 4, "junction", 90, true],
  [3, 4, "junction", 90],
  [4, 4, "straight", 90],
  [5, 4, "junction", 270, true],
  [6, 4, "straight", 90],
  [7, 4, "junction", 270],
  [3, 5, "curve", 270],
  [4, 5, "straight", 90],
  [5, 5, "curve", 180],
  [2, 3, "curve", 0],
  [3, 3, "straight", 90],
  [4, 3, "straight", 90],
  [5, 3, "straight", 90],
  [6, 3, "straight", 90],
  [7, 3, "curve", 90],
]);

/** The side way of the split at 3,4 runs into the start line instead of the join. */
export const ASTRAY_LAP = track([
  [2, 5, "startFinish", 270],
  [1, 5, "curve", 270],
  [1, 4, "curve", 0],
  [2, 4, "straight", 90],
  [3, 4, "junction", 90],
  [3, 5, "curve", 180],
  [4, 4, "straight", 90],
  [5, 4, "junction", 270, true],
  [6, 4, "curve", 90],
  [6, 5, "curve", 180],
  [5, 5, "curve", 270],
]);

/** A join next to its split, with no piece on the straight way. */
export const BARE_WAY_LAP = track([
  [3, 2, "startFinish", 270],
  [2, 2, "curve", 0],
  [2, 3, "straight", 0],
  [2, 4, "curve", 270],
  [3, 4, "junction", 90],
  [4, 4, "junction", 270, true],
  [5, 4, "curve", 180],
  [5, 3, "straight", 0],
  [5, 2, "curve", 90],
  [4, 2, "straight", 90],
  [3, 5, "curve", 270],
  [4, 5, "curve", 180],
]);
