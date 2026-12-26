// Tracks with a jump (epic 32), shared by the unit tests.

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

/** A lap whose road also runs straight through the jump's gap. */
export const GAP_ROAD_LAP = track([
  [1, 1, "startFinish", 180],
  [1, 2, "curve", 270],
  [2, 2, "straight", 90],
  [3, 2, "curve", 90],
  [3, 3, "straight", 0],
  [3, 4, "curve", 180],
  [2, 4, "curve", 270],
  [2, 1, "jump", 0],
  [2, 0, "curve", 90],
  [1, 0, "curve", 0],
]);

/** A rectangle of road with a jump over bare table up its east side, driven anticlockwise. */
export const BARE_GAP_LAP = track([
  [1, 3, "startFinish", 0],
  [1, 2, "straight", 0],
  [1, 1, "straight", 0],
  [1, 0, "curve", 0],
  [2, 0, "straight", 90],
  [3, 0, "curve", 90],
  [3, 1, "jump", 0],
  [3, 4, "curve", 180],
  [2, 4, "straight", 90],
  [1, 4, "curve", 270],
]);

/** A lap whose start/finish is on the wide road, with a jump in its narrow part. */
export const WIDE_START_JUMP_LAP = track([
  [2, 4, "widen", 90, true],
  [1, 5, "curve", 270],
  [1, 1, "straight", 0],
  [1, 0, "curve", 0],
  [2, 0, "straight", 90],
  [3, 0, "straight", 90],
  [4, 0, "curve", 90],
  [4, 1, "straight", 0],
  [4, 2, "straight", 0],
  [4, 3, "curve", 270],
  [5, 3, "straight", 90],
  [6, 2, "outerTurn", 90, true],
  [6, 0, "wideCurve", 0],
  [8, 0, "wideCurve", 90],
  [8, 2, "wideCurve", 270],
  [10, 2, "wideCurve", 90],
  [10, 4, "wideCurve", 180],
  [9, 4, "wideStraight", 90],
  [8, 4, "wideStraight", 90],
  [7, 4, "wideStraight", 90],
  [6, 4, "wideStartFinish", 90],
  [5, 4, "wideStraight", 90],
  [4, 4, "wideStraight", 90],
  [1, 2, "jump", 0],
]);

/** A straight A to B track heading east along row 3, a jump in its middle: ramps at x 2 and 4. */
export const STRAIGHT_JUMP = track([
  [0, 3, "start", 90],
  [1, 3, "straight", 90],
  [2, 3, "jump", 90],
  [5, 3, "straight", 90],
  [6, 3, "finish", 90],
]);
