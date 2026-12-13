// The built-in tracks, each laid along a route of moves from its start tile, so it is valid by
// construction: every tile opens towards the one before and the one after.

import { edges } from "./track.js";

/** @typedef {import("./track.js").Track} Track */
/** @typedef {import("./track.js").Tile} Tile */
/** @typedef {import("./track.js").TileType} TileType */
/** @typedef {import("./track.js").Mode} Mode */

const MOVES = "NESW";
const STEP = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];
/** @type {import("./track.js").Rotation[]} */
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
    const rotation = /** @type {import("./track.js").Rotation} */ (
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

/** @type {{ id: string, name: string, mode: Mode, track: Track }[]} */
export const TRACKS = [
  { id: "short-loop", name: "Short loop", mode: "laps", track: SHORT_LOOP },
  { id: "long-loop", name: "Long loop", mode: "laps", track: LONG_LOOP },
  { id: "a-to-b", name: "A to B", mode: "aToB", track: A_TO_B },
];
