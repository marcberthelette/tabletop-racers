// A lap using every piece that is bigger than a cell (spec 22-01), and ways to turn it, for tests.
import { canFlip, sizeOf } from "../src/game/pieces.js";

/** @typedef {import("../src/game/track.js").Track} Track */
/** @typedef {import("../src/game/track.js").Tile} Tile */

/** @param {Tile["type"]} type @param {number} x @param {number} y @param {number} rotation @param {boolean} [flip] @returns {Tile} */
const at = (type, x, y, rotation, flip) => ({
  x,
  y,
  type,
  rotation: /** @type {Tile["rotation"]} */ (rotation),
  ...(flip && { flip }),
});

/** A lap, in race order, in an 8 by 8 box. @type {Track} */
export const WIDE_LAP = {
  cols: 8,
  rows: 8,
  tiles: [
    at("startFinish", 1, 4, 0),
    at("widen", 1, 2, 0),
    at("innerTurn", 1, 0, 270, true),
    at("outerTurn", 3, 1, 90),
    at("wideCurve", 3, 3, 270),
    at("wideStraight", 5, 3, 90),
    at("wideCurve", 6, 3, 90),
    at("widen", 6, 5, 0),
    at("curve", 6, 7, 180),
    at("widen", 4, 6, 270),
    at("widen", 2, 6, 90, true),
    at("straight", 1, 7, 90),
    at("curve", 0, 7, 270),
    at("straight", 0, 6, 0),
    at("curve", 0, 5, 0),
    at("curve", 1, 5, 180),
  ],
};

const turns = (/** @type {Tile["type"]} */ type, /** @type {number} */ degrees) =>
  /** @type {Tile["rotation"]} */ (
    ((degrees % 360) + 360) % (type === "wideStraight" || type === "straight" ? 180 : 360)
  );

/** The whole layout turned a quarter clockwise. @param {Track} track @returns {Track} */
export const turned = (track) => ({
  cols: track.rows,
  rows: track.cols,
  tiles: track.tiles.map((t) => ({
    ...t,
    x: track.rows - t.y - sizeOf(t).rows,
    y: t.x,
    rotation: turns(t.type, t.rotation + 90),
  })),
});

/** The whole layout mirrored left to right. @param {Track} track @returns {Track} */
export const mirrored = (track) => ({
  cols: track.cols,
  rows: track.rows,
  tiles: track.tiles.map((t) => {
    const x = track.cols - t.x - sizeOf(t).cols;
    if (canFlip(t.type)) {
      const { flip, ...kept } = t;
      const to = { ...kept, x, rotation: turns(t.type, -t.rotation) };
      return flip ? to : { ...to, flip: true };
    }
    // A curve's mirror image is itself a quarter on.
    const curve = t.type === "curve" || t.type === "wideCurve";
    return { ...t, x, rotation: turns(t.type, (curve ? 90 : 0) - t.rotation) };
  }),
});

/** A 5 by 5 loop of wide road, the start/finish on the side that makes the race run that way. */
export function wideStartLoop(/** @type {Tile["rotation"]} */ run) {
  const sides = [
    at("wideStraight", 0, 2, 0), // left
    at("wideStraight", 2, 0, 90), // top
    at("wideStraight", 3, 2, 0), // right
    at("wideStraight", 2, 3, 90), // bottom
  ];
  const side = run / 90;
  sides[side] = { ...sides[side], type: "wideStartFinish", rotation: run };
  const corners = [
    at("wideCurve", 0, 0, 0),
    at("wideCurve", 3, 0, 90),
    at("wideCurve", 3, 3, 180),
    at("wideCurve", 0, 3, 270),
  ];
  return { cols: 5, rows: 5, tiles: [...corners, ...sides] };
}
