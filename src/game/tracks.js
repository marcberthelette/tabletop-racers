// The built-in tracks, each laid along a route of moves from its start tile, so it is valid by
// construction: every tile opens towards the one before and the one after.

import { TABLES, edges } from "./track.js";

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
export function lay(cols, rows, start, route, mode) {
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

/** Up, over and down to a finish at the far side. */
export const A_TO_B = lay(12, 8, { x: 1, y: 6 }, "EEENNNNNEEESSSEEESS", "aToB");

/**
 * A lap track written out: fixed tiles and spots (specs 40-02 and A-032), mostly from the generator
 * at the seed in each comment, so a later change to the generator never changes them or their best
 * times.
 * @param {import("./track.js").TableSize} table
 * @param {[number, number, TileType, import("./track.js").Rotation, ("boost" | "flip")?][]} tiles
 *   `flip` mirrors the piece, `boost` is a pad on it
 * @param {{ open?: true, boosts?: true,
 *   spots: [import("./spots.js").SpotName, number, number][] }} extras
 * @returns {Track}
 */
const fixed = (table, tiles, { spots, ...switches }) => ({
  cols: TABLES[table][0],
  rows: TABLES[table][1],
  ...switches,
  tiles: tiles.map(([x, y, type, rotation, extra]) => ({
    x,
    y,
    type,
    rotation,
    ...(extra === "boost" && { item: extra }),
    ...(extra === "flip" && { flip: true }),
  })),
  spots: spots.map(([type, x, y]) => ({ type, x, y })),
});

/** Short loop: first lap, narrow road. Seed 50; spots from seed 39. */
export const SHORT_LOOP = fixed(
  "small",
  [
    [0, 0, "curve", 0],
    [1, 0, "straight", 90],
    [2, 0, "straight", 90],
    [3, 0, "straight", 90],
    [4, 0, "straight", 90],
    [5, 0, "curve", 90],
    [5, 1, "curve", 270],
    [6, 1, "curve", 90],
    [6, 2, "straight", 0],
    [6, 3, "curve", 180],
    [5, 3, "straight", 90],
    [4, 3, "straight", 90],
    [3, 3, "startFinish", 90],
    [2, 3, "straight", 90],
    [1, 3, "straight", 90],
    [0, 3, "curve", 270],
    [0, 2, "straight", 0],
    [0, 1, "straight", 0],
  ],
  {
    spots: [
      ["mug", 3.5, 2.5],
      ["box-across", 6, 5],
    ],
  },
);

/** Long loop: speed, long straights and boost pads. Seed 76, centred; the pads and the honey by hand. */
export const LONG_LOOP = fixed(
  "large",
  [
    [0, 3, "curve", 0],
    [1, 3, "straight", 90],
    [2, 3, "straight", 90],
    [3, 3, "straight", 90],
    [4, 3, "straight", 90],
    [5, 3, "straight", 90],
    [6, 3, "straight", 90],
    [7, 3, "startFinish", 90],
    [8, 3, "straight", 90],
    [9, 3, "straight", 90, "boost"],
    [10, 3, "straight", 90],
    [11, 3, "straight", 90],
    [12, 3, "straight", 90],
    [13, 3, "straight", 90],
    [14, 3, "curve", 180],
    [14, 2, "curve", 0],
    [15, 2, "curve", 90],
    [15, 3, "straight", 0],
    [15, 4, "straight", 0],
    [15, 5, "straight", 0],
    [15, 6, "curve", 180],
    [14, 6, "straight", 90],
    [13, 6, "straight", 90],
    [12, 6, "straight", 90, "boost"],
    [11, 6, "straight", 90],
    [10, 6, "straight", 90],
    [9, 6, "straight", 90],
    [8, 6, "curve", 270],
    [8, 5, "curve", 90],
    [7, 5, "curve", 0],
    [7, 6, "curve", 180],
    [6, 6, "straight", 90],
    [5, 6, "straight", 90],
    [4, 6, "straight", 90, "boost"],
    [3, 6, "straight", 90],
    [2, 6, "straight", 90],
    [1, 6, "straight", 90],
    [0, 6, "curve", 270],
    [0, 5, "straight", 0],
    [0, 4, "straight", 0],
  ],
  {
    spots: [
      ["honey-m", 7, 6.5],
      ["plate", 7, 2],
    ],
  },
);

/** Egg cup: wide road. Seed 3; spots from seed 7, the milk moved onto the table. */
const EGG_CUP = fixed(
  "medium",
  [
    [4, 0, "wideCurve", 0],
    [6, 0, "wideStraight", 90],
    [7, 0, "wideStraight", 90],
    [8, 0, "wideStartFinish", 90],
    [9, 0, "wideStraight", 90],
    [10, 0, "wideCurve", 90],
    [10, 2, "wideStraight", 0],
    [10, 3, "wideStraight", 0],
    [10, 4, "wideCurve", 180],
    [9, 4, "wideStraight", 90],
    [8, 4, "wideStraight", 90],
    [6, 4, "wideCurve", 0],
    [6, 6, "wideCurve", 180],
    [5, 6, "wideStraight", 90],
    [4, 6, "wideStraight", 90],
    [2, 6, "wideCurve", 270],
    [2, 5, "wideStraight", 0],
    [2, 4, "wideStraight", 0],
    [2, 2, "wideCurve", 0],
    [4, 2, "wideCurve", 180],
  ],
  {
    spots: [
      ["bowl", 6.5, 5],
      ["milk-l", 6, 7],
    ],
  },
);

/** Butter dish: narrow and wide. Seed 34; spots from seed 1. */
const BUTTER_DISH = fixed(
  "medium",
  [
    [8, 2, "innerTurn", 270],
    [10, 2, "straight", 90],
    [11, 2, "curve", 90],
    [11, 3, "straight", 0],
    [11, 4, "straight", 0],
    [11, 5, "startFinish", 0],
    [11, 6, "straight", 0],
    [11, 7, "curve", 180],
    [10, 7, "straight", 90],
    [8, 6, "widen", 270],
    [7, 6, "wideStraight", 90],
    [6, 6, "wideStraight", 90],
    [5, 6, "wideStraight", 90],
    [4, 6, "wideStraight", 90],
    [2, 6, "wideCurve", 270],
    [2, 5, "wideStraight", 0],
    [2, 4, "wideStraight", 0],
    [2, 2, "outerTurn", 270, "flip"],
    [4, 2, "straight", 90],
    [5, 2, "curve", 180],
    [5, 1, "straight", 0],
    [5, 0, "curve", 0],
    [6, 0, "widen", 90],
    [8, 0, "wideCurve", 90],
  ],
  {
    spots: [
      ["mug", 10, 1],
      ["honey-s", 9, 3],
    ],
  },
);

/** Jam jar: two jumps. Seed 10, a second jump with `addJump` at seed 1; spot from seed 3. */
const JAM_JAR = fixed(
  "medium",
  [
    [2, 1, "curve", 0],
    [3, 1, "straight", 90],
    [4, 1, "straight", 90],
    [5, 1, "startFinish", 90],
    [6, 1, "straight", 90],
    [7, 1, "straight", 90],
    [8, 1, "curve", 90],
    [8, 2, "straight", 0],
    [8, 3, "curve", 270],
    [9, 3, "curve", 90],
    [9, 4, "curve", 180],
    [8, 4, "curve", 0],
    [8, 5, "straight", 0],
    [8, 6, "straight", 0],
    [8, 7, "curve", 180],
    [7, 7, "straight", 90],
    [3, 7, "straight", 90],
    [2, 7, "curve", 270],
    [2, 6, "straight", 0],
    [2, 2, "straight", 0],
    [2, 3, "jump", 0],
    [4, 7, "jump", 90],
  ],
  {
    spots: [["bowl", 7.5, 2.5]],
  },
);

/** Toast rack: two crossroads, by hand; spots from seed 1. */
const TOAST_RACK = fixed(
  "medium",
  [
    [2, 3, "startFinish", 90],
    [3, 3, "straight", 90],
    [4, 3, "cross", 0],
    [5, 3, "straight", 90],
    [6, 3, "straight", 90],
    [7, 3, "cross", 0],
    [8, 3, "straight", 90],
    [9, 3, "straight", 90],
    [10, 3, "curve", 180],
    [10, 2, "straight", 0],
    [10, 1, "curve", 90],
    [9, 1, "straight", 90],
    [8, 1, "straight", 90],
    [7, 1, "curve", 0],
    [7, 2, "straight", 0],
    [7, 4, "straight", 0],
    [7, 5, "curve", 180],
    [6, 5, "straight", 90],
    [5, 5, "straight", 90],
    [4, 5, "curve", 270],
    [4, 4, "straight", 0],
    [4, 2, "straight", 0],
    [4, 1, "curve", 90],
    [3, 1, "straight", 90],
    [2, 1, "straight", 90],
    [1, 1, "curve", 0],
    [1, 2, "straight", 0],
    [1, 3, "curve", 270],
  ],
  {
    spots: [
      ["box-across", 10.5, 1],
      ["cereal-s", 5.5, 3],
    ],
  },
);

/** Cereal bowl: split ways. Seed 4; spots from seed 1. */
const CEREAL_BOWL = fixed(
  "large",
  [
    [3, 0, "curve", 0],
    [4, 0, "straight", 90],
    [5, 0, "curve", 90],
    [5, 1, "curve", 270],
    [6, 1, "straight", 90],
    [7, 1, "curve", 180],
    [7, 0, "curve", 0],
    [8, 0, "straight", 90],
    [9, 0, "straight", 90],
    [10, 0, "straight", 90],
    [11, 0, "startFinish", 90],
    [12, 0, "straight", 90],
    [13, 0, "straight", 90],
    [14, 0, "curve", 90],
    [14, 1, "straight", 0],
    [14, 2, "straight", 0],
    [14, 3, "straight", 0],
    [14, 4, "straight", 0],
    [14, 5, "curve", 180],
    [13, 5, "straight", 90],
    [12, 5, "straight", 90],
    [11, 5, "curve", 0],
    [11, 6, "curve", 180],
    [10, 6, "curve", 0],
    [10, 7, "curve", 180],
    [9, 7, "curve", 270],
    [9, 6, "curve", 90],
    [8, 6, "curve", 270],
    [8, 5, "curve", 90],
    [7, 5, "straight", 90],
    [6, 5, "junction", 270],
    [5, 5, "straight", 90],
    [4, 5, "straight", 90],
    [3, 5, "straight", 90],
    [2, 5, "curve", 270],
    [2, 4, "junction", 180, "flip"],
    [2, 3, "straight", 0],
    [2, 2, "straight", 0],
    [2, 1, "curve", 0],
    [3, 1, "curve", 180],
    [6, 4, "curve", 90],
    [5, 4, "straight", 90],
    [4, 4, "straight", 90],
    [3, 4, "straight", 90],
  ],
  {
    spots: [
      ["cup", 13, 6.5],
      ["cereal-l", 6.5, 6.5],
    ],
  },
);

/** Teapot: everything: open table, random boosts, spills and every solid object. Seed 9; spots from seed 54. */
const TEAPOT = fixed(
  "large",
  [
    [6, 0, "outerTurn", 270, "flip"],
    [8, 0, "straight", 90],
    [9, 0, "curve", 90],
    [9, 1, "straight", 0],
    [9, 2, "straight", 0],
    [9, 3, "straight", 0],
    [9, 4, "straight", 0],
    [9, 5, "curve", 180],
    [8, 5, "straight", 90],
    [7, 5, "curve", 0],
    [7, 6, "curve", 270],
    [8, 6, "straight", 90],
    [9, 6, "curve", 90],
    [9, 7, "straight", 0],
    [9, 8, "curve", 180],
    [8, 8, "straight", 90],
    [6, 8, "widen", 270, "flip"],
    [5, 8, "wideStraight", 90],
    [4, 8, "wideStraight", 90],
    [3, 8, "wideStraight", 90],
    [2, 8, "wideStraight", 90],
    [0, 8, "innerTurn", 180, "flip"],
    [1, 7, "straight", 0],
    [1, 6, "straight", 0],
    [1, 5, "straight", 0],
    [1, 4, "startFinish", 0],
    [1, 3, "straight", 0],
    [1, 2, "straight", 0],
    [1, 1, "curve", 0],
    [2, 1, "straight", 90],
    [3, 1, "curve", 90],
    [3, 2, "straight", 0],
    [3, 3, "curve", 270],
    [4, 2, "widen", 90, "flip"],
    [6, 2, "wideCurve", 180],
  ],
  {
    open: true,
    boosts: true,
    spots: [
      ["box-across", 2.5, 0.5],
      ["bowl", 0.5, 1],
      ["cereal-s", 3, 1],
      ["milk-s", 7, 1],
      ["milk-m", 8.5, 1],
      ["honey-s", 10.5, 1.5],
      ["milk-m", 2.5, 2.5],
      ["honey-s", 4, 2.5],
      ["box-down", 1, 3],
      ["mug", 7.5, 3.5],
      ["honey-m", 9, 3.5],
      ["cereal-l", 7.5, 5],
      ["cereal-s", 1, 5.5],
      ["milk-s", 2.5, 5.5],
      ["milk-l", 2.5, 7],
      ["cup", 8.5, 7.5],
      ["milk-l", 5.5, 8.5],
      ["milk-m", 1.5, 9],
      ["cereal-s", 8, 9],
      ["plate", 10.5, 9],
      ["cereal-l", 4, 9.5],
    ],
  },
);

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

/**
 * The codes of the eight lap tracks before spec 40-02, in the order of `TRACKS`: a phone that last
 * raced or built one is shown the new track of the same name, and the reset (spec 40-03) deletes
 * their boards.
 */
export const RETIRED_CODES = [
  "T1LIFDECAgAICA",
  "T1KKHFGAIAIIEEIIAIA",
  "T1EGFDAIIGmCA",
  "T1FIFDEAQEAGQQ",
  "T1DKEEDAEEAGkQQ",
  "T1CHGGDElpZBJShY",
  "T1DLHGAAgCaQAJpCA",
  "T1FKGHAIChQplgoUKGlg",
];

/**
 * The ids of the built-in tracks whose layout spec 40-02 replaced: every lap track.
 */
export const REDRAWN_IDS = TRACKS.filter((t) => t.mode === "laps").map((t) => t.id);

/**
 * The id of the built-in track that took the place of a retired code, or null: what shows it is the
 * new track of the same name.
 * @param {string} code
 */
export const replacementOf = (code) => REDRAWN_IDS[RETIRED_CODES.indexOf(code)] ?? null;
