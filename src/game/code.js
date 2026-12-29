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
//
// Format, version 2 (spec 22-01), for a track with a piece bigger than a cell; every other track
// still writes version 1. `T2`, one character for the mode and the first heading (mode × 4 +
// heading), the same four of box and start, then one character for every piece after the start in
// race order, the finish left out: the move the driver makes, from a narrow or a wide road.
//
// Format, version 3 (spec 25-01), for a lap whose start/finish is on the wide road: `T3`, then as
// version 2, the first move made from a wide road.
//
// Format, version 4 (spec 32-01), for a track with a jump: `T4`, then as version 2 with one
// character for the start's road, the mode and the first heading (wide start × 8 + mode × 4 +
// heading), a wide start for laps only, and one move more, from a narrow road: J, the jump.
//
// Format, version 5 (spec 32-06), for a track with a cross: as version 4, and one move more, K, the
// first pass of a cross. The second writes nothing: the road goes straight through.
//
// Format, version 6 (spec 32-10), for a track with a junction: as version 5, and six moves more,
// L to Q: a junction as a split, as a join entered by its straight arm and as a join entered by
// its side arm, each unflipped then flipped. A split is followed by its straight way, the join,
// then its side way until that reaches the join's other arm; then the road goes on from the join.
//
// Format, version 7 (spec 34-01), for a track whose box is wider or taller than the Medium table:
// version 6 with the larger limits. It only makes sense on the Large table, which its surfaces say.
import { footprint, isWide, ports } from "./pieces.js";
import { MAX_COLS, MAX_ROWS, TABLES, checkTrack, edges, faces } from "./track.js";

/**
 * @typedef {import("./track.js").Track} Track
 * @typedef {import("./track.js").Tile} Tile
 * @typedef {import("./track.js").Mode} Mode
 * @typedef {import("./track.js").Problem} Problem
 * @typedef {import("./track.js").Rotation} Rotation
 * @typedef {{ x: number, y: number, cols: number, rows: number }} Box
 * @typedef {import("./pieces.js").Port} Port
 */

const B = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const HEADER = 7;
/** The largest box of a code from before version 7: the Medium table. */
const [BOX_COLS, BOX_ROWS] = TABLES.medium;
/** The most turns a version 1 track has: every cell but the start and the last. */
const MAX_TURNS = BOX_COLS * BOX_ROWS - 2;
/** The longest version 1 code: 7 header characters and 32 for the route. */
const MAX_T1 = HEADER + Math.ceil(MAX_TURNS / 3);
/** The longest code: a version 2 code with a piece on every cell but the start's. */
export const MAX_CODE = HEADER + MAX_COLS * MAX_ROWS - 1;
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
/** The number of the first junction move, L: split, straight join, side join, each then flipped. */
const JUNCTION = 11;

/**
 * What a character of a version 2 code stands for, by the width of the road it is driven from, in
 * the order A to I: a piece, whether it is mirrored, and the turn the driver makes.
 * @type {Record<1 | 2, [Tile["type"], boolean, number][]>}
 */
const MOVES = {
  1: [
    ["straight", false, STRAIGHT],
    ["curve", false, LEFT],
    ["curve", false, RIGHT],
    ["widen", false, STRAIGHT],
    ["widen", true, STRAIGHT],
    ["outerTurn", false, RIGHT],
    ["outerTurn", true, LEFT],
    ["innerTurn", false, RIGHT],
    ["innerTurn", true, LEFT],
    ["jump", false, STRAIGHT],
    ["cross", false, STRAIGHT],
  ],
  2: [
    ["wideStraight", false, STRAIGHT],
    ["wideCurve", false, LEFT],
    ["wideCurve", false, RIGHT],
    ["widen", true, STRAIGHT],
    ["widen", false, STRAIGHT],
    ["outerTurn", true, RIGHT],
    ["outerTurn", false, LEFT],
    ["innerTurn", true, RIGHT],
    ["innerTurn", false, LEFT],
  ],
};

/**
 * The smallest box round a track's tiles.
 * @param {Track} track
 * @returns {Box}
 */
export function boxOf(track) {
  const cells = track.tiles.flatMap(footprint);
  const xs = cells.map((c) => c.x);
  const ys = cells.map((c) => c.y);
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
  const { path, links, sides } = check;
  const box = boxOf(track);
  const places = [path, ...sides.map((s) => s.path)].flat();
  const has = (/** @type {Tile["type"]} */ type) => places.some((t) => t.type === type);
  const jumps = has("jump");
  const crosses = has("cross");
  const splits = sides.length > 0;
  const big = box.cols > BOX_COLS || box.rows > BOX_ROWS;
  if (big || jumps || crosses || splits || places.some((t) => isWide(t.type))) {
    let route = "";
    const end = mode === "laps" ? path.length : path.length - 1;
    // In the order of the code: each side way after its join.
    /** @type {{ tile: Tile, link: import("./track.js").Link }[]} */
    const order = [];
    for (let i = 1; i < end; i++) {
      order.push({ tile: path[i], link: links[i] });
      const side = sides.find((s) => s.join === i);
      side?.path.forEach((tile, k) => order.push({ tile, link: side.links[k] }));
    }
    const written = new Set();
    for (const { tile, link } of order) {
      // A cross's second pass writes nothing.
      if (written.has(tile)) continue;
      written.add(tile);
      const { in: from, out: to } = /** @type {{ in: Port, out: Port }} */ (link);
      const flip = tile.flip === true;
      if (tile.type === "junction") {
        const role = ports(tile).findIndex((p) => p.dir === from.dir);
        route += B[JUNCTION + role * 2 + (flip ? 1 : 0)];
        continue;
      }
      const turn = turnOf((from.dir + 2) % 4, to.dir);
      route +=
        B[
          MOVES[from.width].findIndex(
            ([type, mirrored, t]) => type === tile.type && mirrored === flip && t === turn,
          )
        ];
    }
    const wide = path[0].type === "wideStartFinish";
    return (
      (big ? "T7" : splits ? "T6" : crosses ? "T5" : jumps ? "T4" : wide ? "T3" : "T2") +
      B[
        ((big || jumps || crosses || splits) && wide ? 8 : 0) +
          MODES.indexOf(mode) * 4 +
          /** @type {Port} */ (links[0].out).dir
      ] +
      B[box.cols] +
      B[box.rows] +
      B[path[0].x - box.x] +
      B[path[0].y - box.y] +
      route
    );
  }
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
 * middle of the Medium table, or of the Large one when it does not fit that.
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
  if (!["1", "2", "3", "4", "5", "6", "7"].includes(text[1])) {
    return fail("This track code is from another version of the game");
  }
  if (text[1] === "1" && text.length > MAX_T1) return fail("This is not a track code");
  const n = [...text.slice(2)].map((c) => B.indexOf(c));
  if (n.includes(-1)) return fail("This is not a track code");
  if (text[1] !== "1") {
    const built = walk(n, Number(text[1]));
    return "tiles" in built ? placed(text, built, at) : fail(built.message);
  }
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
    return { x: c.x, y: c.y, type, rotation: rotationFor(type, open) };
  });
  return placed(text, { mode, cols, rows, tiles }, at);
}

/**
 * The pieces of a version 2 to 7 route, in the box's own coordinates.
 * @param {number[]} n the code's numbers, from the third character
 * @param {number} version
 * @returns {{ mode: Mode, cols: number, rows: number, tiles: Tile[] } | { message: string }}
 */
function walk(n, version) {
  const bad = { message: "This is not a track code" };
  const [kind, cols, rows, sx, sy] = n;
  // Version 3 is laps only, and so is a wide start in version 4.
  if (kind >= (version === 3 ? 4 : version === 2 ? 8 : 12)) return bad;
  const wide = version === 3 || kind >= 8;
  const mode = MODES[Math.floor((kind % 8) / 4)];
  const first = /** @type {Rotation} */ ((kind % 4) * 90);
  if (cols < 1 || cols > MAX_COLS || rows < 1 || rows > MAX_ROWS || sx >= cols || sy >= rows) {
    return { message: "This track code does not fit the grid" };
  }
  /** @type {Tile} */
  const start = {
    x: sx,
    y: sy,
    type: wide ? "wideStartFinish" : mode === "laps" ? "startFinish" : "start",
    rotation: first,
  };
  if (footprint(start).some((c) => c.x >= cols || c.y >= rows)) {
    return { message: "This track leaves the grid" };
  }
  const tiles = [start];
  const taken = new Set(footprint(start).map((c) => `${c.x},${c.y}`));
  /** The end of the road so far. */
  let end = ports(start)[0];
  /** The crosses, by cell: whether each way across is used, north-south then west-east. @type {Map<string, boolean[]>} */
  const crossed = new Map();

  /**
   * Take the road on over every cross its end faces, straight across.
   * @returns {string | null} what is wrong, or null
   */
  const across = () => {
    for (;;) {
      const x = end.cells[0].x + STEP[end.dir][0];
      const y = end.cells[0].y + STEP[end.dir][1];
      const used = end.width === 1 ? crossed.get(`${x},${y}`) : undefined;
      if (!used) return null;
      if (used[end.dir % 2]) return "This track crosses itself";
      used[end.dir % 2] = true;
      end = { dir: end.dir, cells: [{ x, y }], width: 1 };
    }
  };

  /**
   * Set a piece against the end of the road, a junction entered by its end number `role`.
   * @param {Tile["type"]} type @param {boolean} flip @param {number | null} turn
   * @param {number} [role]
   * @returns {string | null} what is wrong, or null
   */
  const add = (type, flip, turn, role = 0) => {
    const crossing = across();
    if (crossing) return crossing;
    const heading = end.dir;
    for (const rotation of ROTATIONS) {
      /** @type {Tile} */
      const tile = { x: 0, y: 0, type, rotation, ...(flip && { flip }) };
      const own = ports(tile);
      for (const [i, port] of own.entries()) {
        if (port.dir !== (heading + 2) % 4 || port.width !== end.width) continue;
        if (type === "junction" && i !== role) continue;
        // A cross is left straight on, whichever of its four ends the road came in by.
        const onward = () => (type === "cross" ? heading : own[1 - i].dir);
        if (turn !== null && turnOf(heading, onward()) !== turn) continue;
        tile.x = end.cells[0].x + STEP[heading][0] - port.cells[0].x;
        tile.y = end.cells[0].y + STEP[heading][1] - port.cells[0].y;
        for (const c of footprint(tile)) {
          if (c.x < 0 || c.y < 0 || c.x >= cols || c.y >= rows) return "This track leaves the grid";
          if (taken.has(`${c.x},${c.y}`)) return "This track crosses itself";
          taken.add(`${c.x},${c.y}`);
        }
        tiles.push(tile);
        if (type === "cross") {
          tile.rotation = 0;
          crossed.set(`${tile.x},${tile.y}`, [heading % 2 === 0, heading % 2 === 1]);
          end = { dir: heading, cells: [{ x: tile.x, y: tile.y }], width: 1 };
          return null;
        }
        // A junction is left by its straight arm from the stem, and by its stem from an arm.
        const out = ports(tile)[type === "junction" ? (i === 0 ? 1 : 0) : 1 - i];
        if (out) end = out;
        return null;
      }
    }
    return "This is not a track code";
  };

  /** @type {Tile | null} the split whose join is still to come */
  let split = null;
  /** @type {{ arm: Port, on: Port } | null} the arm a side way is making for, and where the road goes on */
  let side = null;

  /** Whether the side way has reached its join: the road then goes on from there. */
  const joined = () => {
    if (!side) return null;
    const wrong = across();
    if (wrong || !faces(end, side.arm)) return wrong;
    end = side.on;
    side = null;
    return null;
  };

  /** @param {number} code @returns {string | null} what is wrong, or null */
  const read = (code) => {
    const junction = end.width === 1 ? code - JUNCTION : -1;
    if (junction < 0 || junction >= 6) {
      const move = MOVES[end.width][code];
      return move ? add(...move) || joined() : bad.message;
    }
    const role = Math.floor(junction / 2);
    // A split inside a split, or a join with none, is no track.
    if (side || (role === 0) === (split !== null)) return bad.message;
    const wrong = add("junction", junction % 2 === 1, null, role);
    if (wrong) return wrong;
    const tile = /** @type {Tile} */ (tiles.at(-1));
    if (role === 0) {
      split = tile;
      return null;
    }
    side = { arm: ports(tile)[role === 1 ? 2 : 1], on: end };
    end = ports(/** @type {Tile} */ (split))[2];
    split = null;
    // A side way with no piece is no way.
    const empty = faces(end, side.arm);
    return empty ? bad.message : null;
  };

  for (const code of n.slice(HEADER - 2)) {
    const wrong = read(code);
    if (wrong) return { message: wrong };
  }
  if (split || side) return bad;
  if (mode === "aToB") {
    const wrong = add("finish", false, null);
    if (wrong) return { message: wrong };
  } else {
    const wrong = across();
    if (wrong) return { message: wrong };
    const back = ports(start)[1];
    const closes =
      end.width === back.width &&
      end.dir === (back.dir + 2) % 4 &&
      end.cells.every(
        (c, i) =>
          c.x + STEP[end.dir][0] === back.cells[i].x && c.y + STEP[end.dir][1] === back.cells[i].y,
      );
    if (!closes) return { message: "This lap track does not close" };
  }
  if ([...crossed.values()].some((used) => used.includes(false))) return bad;
  return { mode, cols, rows, tiles };
}

/**
 * Put the pieces read from a code on the table, and accept them only if they write the same code.
 * @param {string} text
 * @param {{ mode: Mode, cols: number, rows: number, tiles: Tile[] }} built
 * @param {{ cols: number, rows: number, x: number, y: number }} [at]
 * @returns {{ ok: true, mode: Mode, track: Track } | { ok: false, problems: Problem[] }}
 */
function placed(text, { mode, cols, rows, tiles }, at) {
  /** @param {string} message */
  const fail = (message) => ({
    ok: /** @type {const} */ (false),
    problems: [{ cell: null, message }],
  });
  const box = boxOf({ cols, rows, tiles });
  if (box.x !== 0 || box.y !== 0 || box.cols !== cols || box.rows !== rows) {
    return fail("This is not a track code");
  }
  const [wide, tall] = cols > BOX_COLS || rows > BOX_ROWS ? TABLES.large : TABLES.medium;
  const place = at ?? {
    cols: wide,
    rows: tall,
    x: Math.floor((wide - cols) / 2),
    y: Math.floor((tall - rows) / 2),
  };
  if (place.x < 0 || place.y < 0 || place.x + cols > place.cols || place.y + rows > place.rows) {
    return fail("This track does not fit the grid");
  }
  const track = {
    cols: place.cols,
    rows: place.rows,
    tiles: tiles.map((t) => ({ ...t, x: t.x + place.x, y: t.y + place.y })),
  };
  // A last guard: only the one way of writing this track reads.
  if (writeCode(track, mode) !== text) return fail("This is not a track code");
  return { ok: /** @type {const} */ (true), mode, track };
}
