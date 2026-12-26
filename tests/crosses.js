// Tracks that cross themselves (epic 32), shared by the unit tests.

/** @typedef {import("../src/game/track.js").Track} Track */

/** @param {[number, number, string, number][]} list @returns {Track} */
const track = (list) => ({
  cols: 12,
  rows: 8,
  tiles: list.map(([x, y, type, rotation]) => ({
    x,
    y,
    type: /** @type {any} */ (type),
    rotation: /** @type {any} */ (rotation),
  })),
});

/**
 * A figure of eight round the cross at 3,3: from the line it runs east round the north-east loop,
 * crosses westward, runs round the south-west loop and crosses northward.
 */
export const EIGHT = track([
  [4, 1, "startFinish", 90],
  [5, 1, "curve", 90],
  [5, 2, "straight", 0],
  [5, 3, "curve", 180],
  [4, 3, "straight", 90],
  [3, 3, "cross", 0],
  [2, 3, "straight", 90],
  [1, 3, "curve", 0],
  [1, 4, "straight", 0],
  [1, 5, "curve", 270],
  [2, 5, "straight", 90],
  [3, 5, "curve", 180],
  [3, 4, "straight", 0],
  [3, 2, "straight", 0],
  [3, 1, "curve", 0],
]);

/** The same road with the line elsewhere. @param {number} x @param {number} y @returns {Track} */
export const eightFrom = (x, y) => ({
  ...EIGHT,
  tiles: EIGHT.tiles.map((t) => {
    if (t.x === x && t.y === y) return { ...t, type: /** @type {const} */ ("startFinish") };
    return t.type === "startFinish" ? { ...t, type: /** @type {const} */ ("straight") } : t;
  }),
});
