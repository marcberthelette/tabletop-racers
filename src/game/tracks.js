// The built-in tracks, each laid along a route of moves from its start tile, so it is valid by
// construction: every tile opens towards the one before and the one after.

import { edges } from "./track.js?v=84d4741";

/** @typedef {import("./track.js?v=84d4741").Track} Track */
/** @typedef {import("./track.js?v=84d4741").Tile} Tile */
/** @typedef {import("./track.js?v=84d4741").TileType} TileType */
/** @typedef {import("./track.js?v=84d4741").Mode} Mode */

const MOVES = "NESW";
const STEP = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];
/** @type {import("./track.js?v=84d4741").Rotation[]} */
const ROTATIONS = [0, 90, 180, 270];

/**
 * @param {number} cols
 * @param {number} rows
 * @param {{ x: number, y: number }} start
 * @param {string} route one of N, E, S, W per move; a lap route ends back on its start
 * @param {Mode} mode
 * @returns {Track}
 */
function lay(cols, rows, start, route, mode) {
  const moves = [...route].map((m) => MOVES.indexOf(m));
  const laps = mode === "laps";
  const count = laps ? moves.length : moves.length + 1;
  /** @type {Tile[]} */
  const tiles = [];
  let { x, y } = start;
  for (let i = 0; i < count; i++) {
    const into = i > 0 ? moves[i - 1] : laps ? moves[moves.length - 1] : undefined;
    const out = i < moves.length ? moves[i] : undefined;
    const open = [
      into === undefined ? [] : [(into + 2) % 4],
      out === undefined ? [] : [out],
    ].flat();
    /** @type {TileType} */
    const type =
      i === 0
        ? laps
          ? "startFinish"
          : "start"
        : out === undefined
          ? "finish"
          : into === out
            ? "straight"
            : "curve";
    const rotation = /** @type {import("./track.js?v=84d4741").Rotation} */ (
      ROTATIONS.find((r) => {
        const e = edges({ x, y, type, rotation: r });
        // The race leaves the start tile by its first open edge.
        return open.every((d) => e.includes(d)) && (i > 0 || e[0] === out);
      })
    );
    tiles.push({ x, y, type, rotation });
    if (out !== undefined) [x, y] = [x + STEP[out][0], y + STEP[out][1]];
  }
  return { cols, rows, tiles };
}

/** A rectangle, clockwise, starting westwards along the bottom. */
export const SHORT_LOOP = lay(8, 5, { x: 3, y: 4 }, "WWWNNNNEEEEEEESSSSWWWW", "laps");
/** Longer, with a U-bend in the top: twice the corners. */
export const LONG_LOOP = lay(12, 8, { x: 6, y: 7 }, "WWWWWNNNNNNEEESSSEEENNNEEESSSSSSWWWW", "laps");
/** Up, over and down to a finish at the far side. */
export const A_TO_B = lay(12, 8, { x: 1, y: 6 }, "EEENNNNNEEESSSEEESS", "aToB");

/**
 * Fixed tiles, from the generator of spec 10-01 at the seed in each comment. They are written out
 * here so a later change to the generator never changes them or their best times (A-032).
 * @param {[number, number, TileType, import("./track.js?v=84d4741").Rotation][]} tiles
 * @returns {Track}
 */
const fixed = (tiles) => ({
  cols: 12,
  rows: 8,
  tiles: tiles.map(([x, y, type, rotation]) => ({ x, y, type, rotation })),
});

/** Egg cup: seed 51, 18 tiles. */
const EGG_CUP = fixed([
  [2, 0, "curve", 0],
  [3, 0, "straight", 90],
  [4, 0, "straight", 90],
  [5, 0, "startFinish", 90],
  [6, 0, "straight", 90],
  [7, 0, "curve", 90],
  [2, 1, "straight", 0],
  [7, 1, "straight", 0],
  [2, 2, "straight", 0],
  [7, 2, "straight", 0],
  [2, 3, "curve", 270],
  [3, 3, "curve", 90],
  [4, 3, "curve", 0],
  [5, 3, "straight", 90],
  [6, 3, "straight", 90],
  [7, 3, "curve", 180],
  [3, 4, "curve", 270],
  [4, 4, "curve", 180],
]);

/** Butter dish: seed 13, 22 tiles. */
const BUTTER_DISH = fixed([
  [1, 0, "curve", 0],
  [2, 0, "straight", 90],
  [3, 0, "straight", 90],
  [4, 0, "straight", 90],
  [5, 0, "straight", 90],
  [6, 0, "straight", 90],
  [7, 0, "curve", 90],
  [0, 1, "curve", 0],
  [1, 1, "curve", 180],
  [7, 1, "straight", 0],
  [0, 2, "straight", 0],
  [7, 2, "straight", 0],
  [0, 3, "straight", 0],
  [7, 3, "straight", 0],
  [0, 4, "curve", 270],
  [1, 4, "straight", 90],
  [2, 4, "straight", 90],
  [3, 4, "startFinish", 90],
  [4, 4, "straight", 90],
  [5, 4, "straight", 90],
  [6, 4, "straight", 90],
  [7, 4, "curve", 180],
]);

/** Jam jar: seed 43, 26 tiles. */
const JAM_JAR = fixed([
  [1, 0, "curve", 0],
  [2, 0, "straight", 90],
  [3, 0, "curve", 90],
  [4, 0, "curve", 0],
  [5, 0, "straight", 90],
  [6, 0, "straight", 90],
  [7, 0, "straight", 90],
  [8, 0, "straight", 90],
  [9, 0, "straight", 90],
  [10, 0, "curve", 90],
  [1, 1, "straight", 0],
  [3, 1, "curve", 270],
  [4, 1, "curve", 180],
  [10, 1, "straight", 0],
  [1, 2, "straight", 0],
  [10, 2, "straight", 0],
  [1, 3, "curve", 270],
  [2, 3, "straight", 90],
  [3, 3, "straight", 90],
  [4, 3, "straight", 90],
  [5, 3, "startFinish", 90],
  [6, 3, "straight", 90],
  [7, 3, "straight", 90],
  [8, 3, "straight", 90],
  [9, 3, "straight", 90],
  [10, 3, "curve", 180],
]);

/** Toast rack: seed 29, 28 tiles. */
const TOAST_RACK = fixed([
  [2, 0, "curve", 0],
  [3, 0, "curve", 90],
  [4, 0, "curve", 0],
  [5, 0, "curve", 90],
  [1, 1, "curve", 0],
  [2, 1, "curve", 180],
  [3, 1, "curve", 270],
  [4, 1, "curve", 180],
  [5, 1, "curve", 270],
  [6, 1, "straight", 90],
  [7, 1, "curve", 90],
  [1, 2, "straight", 0],
  [7, 2, "straight", 0],
  [1, 3, "straight", 0],
  [4, 3, "curve", 0],
  [5, 3, "curve", 90],
  [7, 3, "startFinish", 0],
  [1, 4, "curve", 270],
  [2, 4, "straight", 90],
  [3, 4, "curve", 90],
  [4, 4, "straight", 0],
  [5, 4, "straight", 0],
  [6, 4, "curve", 0],
  [7, 4, "curve", 180],
  [3, 5, "curve", 270],
  [4, 5, "curve", 180],
  [5, 5, "curve", 270],
  [6, 5, "curve", 180],
]);

/** Cereal bowl: seed 30, 32 tiles. */
const CEREAL_BOWL = fixed([
  [1, 0, "curve", 0],
  [2, 0, "straight", 90],
  [3, 0, "straight", 90],
  [4, 0, "straight", 90],
  [5, 0, "straight", 90],
  [6, 0, "startFinish", 90],
  [7, 0, "straight", 90],
  [8, 0, "straight", 90],
  [9, 0, "straight", 90],
  [10, 0, "curve", 90],
  [1, 1, "straight", 0],
  [10, 1, "straight", 0],
  [1, 2, "straight", 0],
  [10, 2, "straight", 0],
  [0, 3, "curve", 0],
  [1, 3, "curve", 180],
  [10, 3, "straight", 0],
  [0, 4, "curve", 270],
  [1, 4, "curve", 90],
  [10, 4, "straight", 0],
  [1, 5, "curve", 270],
  [2, 5, "straight", 90],
  [3, 5, "straight", 90],
  [4, 5, "straight", 90],
  [5, 5, "straight", 90],
  [6, 5, "straight", 90],
  [7, 5, "straight", 90],
  [8, 5, "curve", 90],
  [9, 5, "curve", 0],
  [10, 5, "curve", 180],
  [8, 6, "curve", 270],
  [9, 6, "curve", 180],
]);

/** Teapot: seed 58, 40 tiles. */
const TEAPOT = fixed([
  [3, 0, "curve", 0],
  [4, 0, "curve", 90],
  [5, 0, "curve", 0],
  [6, 0, "straight", 90],
  [7, 0, "straight", 90],
  [8, 0, "startFinish", 90],
  [9, 0, "straight", 90],
  [10, 0, "curve", 90],
  [1, 1, "curve", 0],
  [2, 1, "straight", 90],
  [3, 1, "curve", 180],
  [4, 1, "curve", 270],
  [5, 1, "curve", 180],
  [10, 1, "straight", 0],
  [1, 2, "curve", 270],
  [2, 2, "straight", 90],
  [3, 2, "straight", 90],
  [4, 2, "curve", 90],
  [8, 2, "curve", 0],
  [9, 2, "curve", 90],
  [10, 2, "straight", 0],
  [2, 3, "curve", 0],
  [3, 3, "straight", 90],
  [4, 3, "curve", 180],
  [5, 3, "curve", 0],
  [6, 3, "curve", 90],
  [8, 3, "straight", 0],
  [9, 3, "straight", 0],
  [10, 3, "straight", 0],
  [2, 4, "curve", 270],
  [3, 4, "straight", 90],
  [4, 4, "straight", 90],
  [5, 4, "curve", 180],
  [6, 4, "curve", 270],
  [7, 4, "curve", 90],
  [8, 4, "straight", 0],
  [9, 4, "curve", 270],
  [10, 4, "curve", 180],
  [7, 5, "curve", 270],
  [8, 5, "curve", 180],
]);

/** @type {{ id: string, name: string, mode: Mode, track: Track }[]} */
export const TRACKS = [
  { id: "short-loop", name: "Short loop", mode: "laps", track: SHORT_LOOP },
  { id: "long-loop", name: "Long loop", mode: "laps", track: LONG_LOOP },
  { id: "egg-cup", name: "Egg cup", mode: "laps", track: EGG_CUP },
  { id: "butter-dish", name: "Butter dish", mode: "laps", track: BUTTER_DISH },
  { id: "jam-jar", name: "Jam jar", mode: "laps", track: JAM_JAR },
  { id: "toast-rack", name: "Toast rack", mode: "laps", track: TOAST_RACK },
  { id: "cereal-bowl", name: "Cereal bowl", mode: "laps", track: CEREAL_BOWL },
  { id: "teapot", name: "Teapot", mode: "laps", track: TEAPOT },
  { id: "a-to-b", name: "A to B", mode: "aToB", track: A_TO_B },
];
