// A track's code: one short string from which the whole track is made again, and its id (spec
// 10-03). Pure: no browser, clock or chance. A code, once shipped, never changes (owner answer
// #16): a new format gets a new version letter and every old version stays readable.
//
// Format, version 1: `T1`, then one character for the mode, the first move from the start tile
// and how many turns the last route character holds, then the layout's width and height (the
// smallest box round its tiles), the start tile's column and row in that box, then the turns of
// the route (straight, left or right, two bits each, three to a character). Characters are the
// URL-safe base64 alphabet, so a code is safe in links and file names. The route is walked from
// the start tile in race direction, so a track has one way to be written. Every tile but the start
// and the last has a turn; the last tile is the finish (A to B) or leads back to the start (laps).
import { MAX_COLS, MAX_ROWS, checkTrack, edges } from "./track.js?v=be22d88";

/**
 * @typedef {import("./track.js?v=be22d88").Track} Track
 * @typedef {import("./track.js?v=be22d88").Tile} Tile
 * @typedef {import("./track.js?v=be22d88").Mode} Mode
 * @typedef {import("./track.js?v=be22d88").Problem} Problem
 * @typedef {import("./track.js?v=be22d88").Rotation} Rotation
 * @typedef {{ x: number, y: number, cols: number, rows: number }} Box
 */

const B = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const HEADER = 7;
/** The most turns a track has: every cell but the start and the last. */
const MAX_TURNS = MAX_COLS * MAX_ROWS - 2;
/** The longest code: 7 header characters and 32 for the route. */
export const MAX_CODE = HEADER + Math.ceil(MAX_TURNS / 3);
const MODES = /** @type {const} */ (["laps", "aToB"]);
const STEP = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];
const STRAIGHT = 0;
const LEFT = 1;
const RIGHT = 2;
/** @type {Rotation[]} */
const ROTATIONS = [0, 90, 180, 270];

/**
 * The smallest box round a track's tiles.
 * @param {Track} track
 * @returns {Box}
 */
export function boxOf(track) {
  const xs = track.tiles.map((t) => t.x);
  const ys = track.tiles.map((t) => t.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, cols: Math.max(...xs) - x + 1, rows: Math.max(...ys) - y + 1 };
}

/** @param {number} from @param {number} to the turn from one heading to the next */
const turnOf = (from, to) => (to === from ? STRAIGHT : to === (from + 3) % 4 ? LEFT : RIGHT);

/**
 * A valid track's code, or null when `checkTrack` refuses it for this mode.
 * @param {Track} track
 * @param {Mode} mode
 * @returns {string | null}
 */
export function writeCode(track, mode) {
  const check = checkTrack(track, mode);
  if (!check.ok) return null;
  const { path } = check;
  const box = boxOf(track);
  /** @param {number} i heading of the move out of path[i] */
  const out = (i) => {
    const a = path[i];
    const b = path[(i + 1) % path.length];
    return STEP.findIndex(([dx, dy]) => a.x + dx === b.x && a.y + dy === b.y);
  };
  const turns = [];
  for (let i = 1; i < path.length - 1; i++) turns.push(turnOf(out(i - 1), out(i)));
  let route = "";
  for (let i = 0; i < turns.length; i += 3) {
    route += B[((turns[i] ?? 0) << 4) | ((turns[i + 1] ?? 0) << 2) | (turns[i + 2] ?? 0)];
  }
  const held = turns.length % 3;
  return (
    "T1" +
    B[MODES.indexOf(mode) * 12 + out(0) * 3 + held] +
    B[box.cols] +
    B[box.rows] +
    B[path[0].x - box.x] +
    B[path[0].y - box.y] +
    route
  );
}

/** @param {Tile["type"]} type @param {number[]} open the open edges it must have @returns {Rotation} */
function rotationFor(type, open) {
  // Straights are placed as the builder places them: 0 for north-south, 90 for east-west.
  return /** @type {Rotation} */ (
    ROTATIONS.find((r) => {
      const e = edges({ x: 0, y: 0, type, rotation: r });
      return (
        e.length === open.length &&
        open.every((d, i) => (type === "straight" || type === "curve" ? e.includes(d) : e[i] === d))
      );
    })
  );
}

/**
 * Make a track from its code. Never throws: anything that is not exactly a valid track's code
 * comes back as a problem. The track sits at `at` (a grid and the box's top-left cell), or in the
 * middle of the full grid.
 * @param {string} text
 * @param {{ cols: number, rows: number, x: number, y: number }} [at]
 * @returns {{ ok: true, mode: Mode, track: Track } | { ok: false, problems: Problem[] }}
 */
export function readCode(text, at) {
  /** @param {string} message */
  const fail = (message) => ({
    ok: /** @type {const} */ (false),
    problems: [{ cell: null, message }],
  });
  if (typeof text !== "string" || text.length < HEADER || text.length > MAX_CODE) {
    return fail("This is not a track code");
  }
  if (!text.startsWith("T")) return fail("This is not a track code");
  if (text[1] !== "1") return fail("This track code is from another version of the game");
  const n = [...text.slice(2)].map((c) => B.indexOf(c));
  if (n.includes(-1)) return fail("This is not a track code");
  const [kind, cols, rows, sx, sy] = n;
  const route = n.slice(HEADER - 2);
  if (kind >= 24) return fail("This is not a track code");
  const mode = MODES[Math.floor(kind / 12)];
  const first = Math.floor(kind / 3) % 4;
  const held = kind % 3;
  if (cols < 1 || cols > MAX_COLS || rows < 1 || rows > MAX_ROWS || sx >= cols || sy >= rows) {
    return fail("This track code does not fit the grid");
  }
  if (route.length === 0 && held !== 0) return fail("This is not a track code");
  const count = route.length === 0 ? 0 : (route.length - 1) * 3 + (held === 0 ? 3 : held);
  const turns = [];
  for (let i = 0; i < count; i++) turns.push((route[Math.floor(i / 3)] >> (4 - 2 * (i % 3))) & 3);
  // The unused turns of the last character are zero, and no turn uses the spare value.
  for (let i = count; i < route.length * 3; i++) {
    if ((route[Math.floor(i / 3)] >> (4 - 2 * (i % 3))) & 3)
      return fail("This is not a track code");
  }
  if (turns.includes(3)) return fail("This is not a track code");

  // Walk the route inside the box.
  const laps = mode === "laps";
  /** @type {{ x: number, y: number, into: number | null, out: number | null }[]} */
  const cells = [{ x: sx, y: sy, into: null, out: first }];
  const taken = new Set([sy * cols + sx]);
  let x = sx;
  let y = sy;
  let heading = first;
  for (let i = 0; i <= count; i++) {
    x += STEP[heading][0];
    y += STEP[heading][1];
    if (x < 0 || y < 0 || x >= cols || y >= rows) return fail("This track leaves the grid");
    if (taken.has(y * cols + x)) return fail("This track crosses itself");
    taken.add(y * cols + x);
    const into = heading;
    if (i < count)
      heading =
        turns[i] === STRAIGHT ? heading : turns[i] === LEFT ? (heading + 3) % 4 : (heading + 1) % 4;
    else if (laps) {
      // The last tile turns back into the start, entering it the way the race leaves it.
      const back = STEP.findIndex(([dx, dy]) => x + dx === sx && y + dy === sy);
      if (back !== first || back === (into + 2) % 4) return fail("This lap track does not close");
      heading = back;
    }
    cells.push({ x, y, into, out: i < count || laps ? heading : null });
  }
  const box = boxOf({
    cols,
    rows,
    tiles: cells.map((c) => ({ ...c, type: "straight", rotation: 0 })),
  });
  if (box.x !== 0 || box.y !== 0 || box.cols !== cols || box.rows !== rows) {
    return fail("This is not a track code");
  }

  const place = at ?? {
    cols: MAX_COLS,
    rows: MAX_ROWS,
    x: Math.floor((MAX_COLS - cols) / 2),
    y: Math.floor((MAX_ROWS - rows) / 2),
  };
  if (place.x < 0 || place.y < 0 || place.x + cols > place.cols || place.y + rows > place.rows) {
    return fail("This track does not fit the grid");
  }
  /** @type {Tile[]} */
  const tiles = cells.map((c, i) => {
    /** @type {Tile["type"]} */
    const type =
      i === 0
        ? laps
          ? "startFinish"
          : "start"
        : c.out === null
          ? "finish"
          : c.out === c.into
            ? "straight"
            : "curve";
    const open =
      i === 0
        ? laps
          ? [first, (first + 2) % 4]
          : [first]
        : c.out === null
          ? [((c.into ?? 0) + 2) % 4]
          : [((c.into ?? 0) + 2) % 4, c.out];
    return { x: c.x + place.x, y: c.y + place.y, type, rotation: rotationFor(type, open) };
  });
  const track = { cols: place.cols, rows: place.rows, tiles };
  // A last guard: only the one way of writing this track reads.
  if (writeCode(track, mode) !== text) return fail("This is not a track code");
  return { ok: /** @type {const} */ (true), mode, track };
}
