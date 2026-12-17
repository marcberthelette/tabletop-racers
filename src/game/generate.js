// A random lap track, always valid. Pure: the seed comes in as an argument.
//
// The loop is the outline of a shape of faces, the squares between four neighbouring cells.
// The shape starts as a rectangle and gets bumps and bays. Its outline is one loop of cells,
// and every cell on it is a straight or a curve.
import { emptyTrack, sameTiles } from "./builder.js?v=bb61624";
import { mulberry32 } from "./rng.js?v=bb61624";
import { MAX_COLS, MAX_ROWS } from "./track.js?v=bb61624";

/**
 * @typedef {import("./track.js?v=bb61624").Track} Track
 * @typedef {import("./track.js?v=bb61624").Tile} Tile
 */

const MIN_TILES = 16;
const MAX_TILES = 40;
/** The loop spans at least 6 columns and 4 rows of cells: 5 by 3 faces. */
const MIN_FACES_WIDE = 5;
const MIN_FACES_TALL = 3;
const FACES_WIDE = MAX_COLS - 1;
const FACES_TALL = MAX_ROWS - 1;
/** Tries at one seed before the best loop so far is kept. */
const TRIES = 1000;

// Directions clockwise from north, as in track.js.
const STEP = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

/** @param {number} x @param {number} y */
const cellKey = (x, y) => y * MAX_COLS + x;

/**
 * The loop round a set of faces: the directions of its two ends on every cell it passes, in the
 * order of the loop. Null when the outline is not one loop (the shape has a hole, two parts, or
 * two faces touching at a corner).
 * @param {Set<number>} faces face keys, y * FACES_WIDE + x
 * @returns {{ x: number, y: number, dirs: number[] }[] | null}
 */
function outline(faces) {
  /** @type {Map<number, { x: number, y: number, dirs: number[] }>} */
  const cells = new Map();
  /** @param {number} x @param {number} y @param {number} dir */
  const open = (x, y, dir) => {
    const cell = cells.get(cellKey(x, y)) ?? { x, y, dirs: [] };
    cell.dirs.push(dir);
    cells.set(cellKey(x, y), cell);
  };
  /** @param {number} x @param {number} y */
  const has = (x, y) =>
    x >= 0 && y >= 0 && x < FACES_WIDE && y < FACES_TALL && faces.has(y * FACES_WIDE + x);
  for (const f of faces) {
    const x = f % FACES_WIDE;
    const y = Math.floor(f / FACES_WIDE);
    if (!has(x, y - 1)) (open(x, y, 1), open(x + 1, y, 3));
    if (!has(x, y + 1)) (open(x, y + 1, 1), open(x + 1, y + 1, 3));
    if (!has(x - 1, y)) (open(x, y, 2), open(x, y + 1, 0));
    if (!has(x + 1, y)) (open(x + 1, y, 2), open(x + 1, y + 1, 0));
  }
  if ([...cells.values()].some((c) => c.dirs.length !== 2)) return null;

  const [start] = cells.values();
  const loop = [start];
  let at = start;
  let heading = start.dirs[0];
  for (;;) {
    at = /** @type {typeof start} */ (
      cells.get(cellKey(at.x + STEP[heading][0], at.y + STEP[heading][1]))
    );
    if (at === start) break;
    loop.push(at);
    heading = /** @type {number} */ (at.dirs.find((d) => d !== (heading + 2) % 4));
  }
  return loop.length === cells.size ? loop : null;
}

/**
 * Does a shape of faces give a loop of the right size?
 * @param {Set<number>} faces
 */
function fits(faces) {
  const loop = outline(faces);
  if (!loop || loop.length < MIN_TILES || loop.length > MAX_TILES) return null;
  const xs = loop.map((c) => c.x);
  const ys = loop.map((c) => c.y);
  const wide = Math.max(...xs) - Math.min(...xs) >= MIN_FACES_WIDE;
  const tall = Math.max(...ys) - Math.min(...ys) >= MIN_FACES_TALL;
  return wide && tall ? loop : null;
}

/**
 * One loop from the random numbers: a rectangle of faces, then bumps and bays that keep the loop
 * valid and its size in range.
 * @param {() => number} random
 */
function shape(random) {
  const wide = MIN_FACES_WIDE + Math.floor(random() * 5);
  const tall = MIN_FACES_TALL + Math.floor(random() * 3);
  const left = Math.floor(random() * (FACES_WIDE - wide + 1));
  const top = Math.floor(random() * (FACES_TALL - tall + 1));
  /** @type {Set<number>} */
  let faces = new Set();
  for (let y = top; y < top + tall; y++) {
    for (let x = left; x < left + wide; x++) faces.add(y * FACES_WIDE + x);
  }
  let loop = /** @type {NonNullable<ReturnType<typeof fits>>} */ (fits(faces));
  for (let i = Math.floor(random() * 40); i > 0; i--) {
    const f = Math.floor(random() * FACES_WIDE * FACES_TALL);
    const next = new Set(faces);
    if (!next.delete(f)) next.add(f);
    const found = fits(next);
    if (found) [faces, loop] = [next, found];
  }
  return loop;
}

/**
 * Turn a loop into tiles, with the start/finish in the middle of the longest straight run.
 * @param {{ x: number, y: number, dirs: number[] }[]} loop
 * @returns {{ track: Track, curves: number }}
 */
function tilesOf(loop) {
  /** @type {Tile[]} */
  const tiles = loop.map(({ x, y, dirs }) => {
    const [a, b] = dirs;
    if ((a + 2) % 4 === b) return { x, y, type: "straight", rotation: a % 2 === 0 ? 0 : 90 };
    // A curve at rotation 0 opens south and east; turned by k quarters it opens 2 + k and 1 + k.
    const k = [0, 1, 2, 3].find((r) => dirs.includes((2 + r) % 4) && dirs.includes((1 + r) % 4));
    return { x, y, type: "curve", rotation: /** @type {Tile["rotation"]} */ ((k ?? 0) * 90) };
  });

  // The longest run of straights round the loop: start from a curve so no run is cut in two.
  const first = tiles.findIndex((t) => t.type === "curve");
  /** @type {number[]} */
  let best = [];
  /** @type {number[]} */
  let run = [];
  for (let i = 1; i <= tiles.length; i++) {
    const j = (first + i) % tiles.length;
    if (tiles[j].type === "straight") run.push(j);
    else run = [];
    if (run.length > best.length) best = [...run];
  }
  tiles[best[Math.floor(best.length / 2)]].type = "startFinish";
  return {
    track: { ...emptyTrack(), tiles },
    curves: tiles.filter((t) => t.type === "curve").length,
  };
}

/**
 * The lap track for a seed. The same seed always gives the same track, and never exactly the
 * tiles already on the grid: then the next seed is tried.
 * @param {number} seed
 * @param {Track} current
 * @returns {Track}
 */
export function generateLap(seed, current) {
  for (let s = seed >>> 0; ; s = (s + 1) >>> 0) {
    const track = fromSeed(s);
    if (!sameTiles(track, current)) return track;
  }
}

/** @param {number} seed @returns {Track} */
function fromSeed(seed) {
  const random = mulberry32(seed);
  /** @type {{ track: Track, curves: number } | null} */
  let best = null;
  for (let i = 0; i < TRIES; i++) {
    const made = tilesOf(shape(random));
    // Variety: at least one piece in four is a curve.
    if (made.curves * 4 >= made.track.tiles.length) return made.track;
    if (!best || made.curves / made.track.tiles.length > best.curves / best.track.tiles.length) {
      best = made;
    }
  }
  return /** @type {NonNullable<typeof best>} */ (best).track;
}
