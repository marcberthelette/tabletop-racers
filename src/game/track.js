// The tile track: which pieces connect, whether a track can be raced, and the order of its tiles.
// Pure rules: no browser, clock or chance.
import { isItem, isRetired } from "./items.js";
import { canFlip, footprint, isHalfTurn, isPiece, isStartFinish, ports } from "./pieces.js";
import { extrasOf } from "./spots.js";

/** The widest and tallest table: limits only. A track's own table is its `cols` and `rows`. */
export const MAX_COLS = 16;
export const MAX_ROWS = 10;
/** The table sizes, columns then rows. Medium is the table of a track that says nothing. */
export const TABLES = /** @type {const} */ ({ small: [8, 6], medium: [12, 8], large: [16, 10] });
/** @typedef {keyof typeof TABLES} TableSize */
export const TABLE_SIZES = /** @type {TableSize[]} */ (Object.keys(TABLES));

/**
 * The name of a track's table, or undefined for a grid that is none of them.
 * @param {{ cols: number, rows: number }} track
 */
export const tableSize = (track) =>
  TABLE_SIZES.find((s) => TABLES[s][0] === track.cols && TABLES[s][1] === track.rows);
export const VERSION = 1;

/**
 * @typedef {"straight" | "curve" | "startFinish" | "start" | "finish" | "wideStraight" |
 *   "wideCurve" | "widen" | "outerTurn" | "innerTurn" | "wideStartFinish" | "jump" |
 *   "cross" | "junction"} TileType
 * @typedef {0 | 90 | 180 | 270} Rotation
 * @typedef {{ x: number, y: number, type: TileType, rotation: Rotation, flip?: boolean,
 *   skip?: boolean, gate?: boolean, gateAgain?: boolean, item?: import("./items.js").Item }} Tile
 *   `x`, `y`: the top-left cell of the cells it covers (spec 22-01). `flip`: mirrored left to right
 *   before it is turned. `skip`: not a waypoint (spec 21-01). `item`: what
 *   lies on the road (spec 27-01). `gate`: a checkpoint gate at its entry, on a cross at its
 *   first pass; `gateAgain`: at a cross's second (spec 36-01)
 * @typedef {{ cols: number, rows: number, tiles: Tile[], open?: boolean, boosts?: boolean,
 *   spots?: import("./spots.js").Spot[] }} Track
 *   `open`: an open table. `boosts`: random boosts. `spots`: what lies anywhere on the table
 *   (spec 30-01)
 * @typedef {"laps" | "aToB"} Mode
 * @typedef {{ cell: { x: number, y: number } | null, message: string }} Problem
 * @typedef {import("./pieces.js").Port} Port
 * @typedef {{ in: Port | null, out: Port | null }} Link the ends a piece is entered and left by
 * @typedef {{ split: number, join: number, path: Tile[], links: Link[], out: Port, in: Port }} Side
 *   the other way from a split to its join: `split` and `join` are places in the main path, `path`
 *   the pieces between them by the side arm, `out` the split's side end and `in` the join's end
 *   the way arrives by
 * @typedef {{ ok: true, path: Tile[], links: Link[], sides: Side[] } |
 *   { ok: false, problems: Problem[] }} Check
 */

// Directions clockwise from north; x grows east, y grows south.
export const STEP = /** @type {const} */ ([
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
]);
const N = 0;
const E = 1;
const S = 2;
const W = 3;

/** Open edges at rotation 0 of the one-cell pieces. */
const EDGES = /** @type {Record<TileType, number[]>} */ ({
  straight: [N, S],
  curve: [S, E],
  startFinish: [N, S],
  start: [N],
  finish: [S],
  // Each ramp of a jump is road like a straight's (spec 32-02).
  jump: [N, S],
  cross: [N, E, S, W],
  junction: [N, E, S],
});
const ROTATIONS = [0, 90, 180, 270];

/**
 * The open edges of a one-cell piece; the bigger ones answer `ports` (pieces.js).
 * @param {Tile} tile
 * @returns {number[]}
 */
export function edges(tile) {
  // A flipped junction has its side arm on the other side.
  const mirror = tile.type === "junction" && tile.flip === true;
  return EDGES[tile.type].map((d) => ((mirror ? (4 - d) % 4 : d) + tile.rotation / 90) % 4);
}

/** @param {Tile} tile */
const cellOf = (tile) => ({ x: tile.x, y: tile.y });

/** Whether two ends join: the same width, on exactly the facing cells. @param {Port} a @param {Port} b */
export const faces = (a, b) =>
  b.dir === (a.dir + 2) % 4 &&
  b.width === a.width &&
  b.cells.every(
    (c, i) => c.x === a.cells[i].x + STEP[a.dir][0] && c.y === a.cells[i].y + STEP[a.dir][1],
  );

/**
 * The ends a road entered by `into` can leave a piece by: the opposite one of a cross, which is
 * not turned from; of a junction, the straight arm from the stem and the stem from an arm; else
 * any. @param {Tile} tile @param {Port[]} ends the piece's `ports` @param {Port | null} into
 */
const ways = (tile, ends, into) => {
  if (!into) return ends;
  if (tile.type === "junction") return [ends[into.dir === ends[0].dir ? 1 : 0]];
  return tile.type === "cross" ? ends.filter((p) => p.dir === (into.dir + 2) % 4) : ends;
};

/**
 * Every piece of a checked track with the ends the road takes through it: the main way, then each
 * side way. @param {{ path: Tile[], links: Link[], sides: Side[] }} check @returns {[Tile, Link][]}
 */
export const placesOf = (check) =>
  [check, ...check.sides].flatMap((way) =>
    way.path.map((tile, i) => /** @type {[Tile, Link]} */ ([tile, way.links[i]])),
  );

/** The ways of a checked track: the main one, then each side way. @param {{ path: Tile[], sides: Side[] }} check */
export const waysOf = (check) => [check.path, ...check.sides.map((s) => s.path)];

/**
 * The ends each piece of a path is entered and left by, as `checkTrack` gives them, for a caller
 * that holds only the path.
 * @param {readonly Tile[]} path @param {Mode} mode @returns {Link[]}
 */
export function linksOf(path, mode) {
  /** @type {Link[]} */
  const links = path.map(() => ({ in: null, out: null }));
  const joints = mode === "laps" ? path.length : path.length - 1;
  for (let i = 0; i < joints; i++) {
    const n = (i + 1) % path.length;
    const next = ports(path[n]);
    for (const out of ways(path[i], ports(path[i]), links[i].in)) {
      const into = next.find((p) => faces(out, p));
      if (into) [links[i].out, links[n].in] = [out, into];
    }
  }
  return links;
}

/** What is wrong with a split road (spec 32-10). */
const NOT_JOINED = "These two roads do not join again";
const NESTED = "A split cannot be inside another split";
const BETWEEN = "The start line cannot be between a split and its join";
const BARE_WAY = "Both ways need at least one piece";

/**
 * Check a track for a mode: the tiles in race order from the start tile, or every problem found.
 * @param {Track} track
 * @param {Mode} mode
 * @returns {Check}
 */
export function checkTrack(track, mode) {
  /** @type {Problem[]} */
  const problems = [];
  /** @type {Map<string, Tile>} */
  const at = new Map();
  for (const tile of track.tiles) {
    for (const c of footprint(tile)) {
      if (c.x < 0 || c.y < 0 || c.x >= track.cols || c.y >= track.rows) {
        problems.push({ cell: cellOf(tile), message: "A piece is outside the grid" });
      } else if (at.has(`${c.x},${c.y}`)) {
        problems.push({ cell: cellOf(tile), message: "Two pieces share this cell" });
      }
      at.set(`${c.x},${c.y}`, tile);
    }
  }
  const shapes = new Map(track.tiles.map((t) => [t, ports(t)]));
  /**
   * The piece and end that join this end: the same width, on exactly the facing cells.
   * @param {Port} port
   */
  const joint = (port) => {
    const [cell] = port.cells;
    const tile = at.get(`${cell.x + STEP[port.dir][0]},${cell.y + STEP[port.dir][1]}`);
    const other = tile ? shapes.get(tile)?.find((p) => faces(port, p)) : undefined;
    return tile && other ? { tile, port: other } : undefined;
  };

  for (const tile of track.tiles) {
    if (shapes.get(tile)?.some((p) => !joint(p))) {
      problems.push({ cell: cellOf(tile), message: "This piece has an end that leads nowhere" });
    }
  }

  const laps = mode === "laps";
  /** @param {TileType} type */
  const isFirst = (type) => (laps ? isStartFinish(type) : type === "start");
  /** @param {(type: TileType) => boolean} is @param {string} name */
  const exactlyOne = (is, name) => {
    const found = track.tiles.filter((t) => is(t.type));
    if (found.length === 0) problems.push({ cell: null, message: `This track needs a ${name}` });
    if (found.length > 1) {
      for (const t of found) {
        problems.push({ cell: cellOf(t), message: `This track needs exactly one ${name}` });
      }
    }
  };
  /** @param {(type: TileType) => boolean} is @param {string} message */
  const none = (is, message) => {
    for (const t of track.tiles) if (is(t.type)) problems.push({ cell: cellOf(t), message });
  };
  if (laps) {
    exactlyOne(isStartFinish, "start/finish line");
    none(
      (type) => type === "start" || type === "finish",
      "Lap tracks use the start/finish line, not start or finish pieces",
    );
  } else {
    exactlyOne((type) => type === "start", "start piece");
    exactlyOne((type) => type === "finish", "finish piece");
    none(isStartFinish, "A to B tracks use start and finish pieces, not the start/finish line");
  }
  if (problems.length > 0) return { ok: false, problems };

  // Every tile is connected on all its ends, so following them from the start tile walks
  // the whole track: back to the start/finish for laps, on to the finish for A to B. A split is
  // followed by its straight arm, the main way, and its side way walked once the join is met.
  const start = /** @type {Tile} */ (track.tiles.find((t) => isFirst(t.type)));
  const path = [start];
  let out = /** @type {Port} */ (shapes.get(start)?.[0]);
  /** @type {Link[]} */
  const links = [{ in: null, out }];
  /** @type {Side[]} */
  const sides = [];
  /** @type {{ tile: Tile, at: number } | null} the split whose join is still to come */
  let split = null;
  /** @param {Tile} tile @param {string} message @returns {Check} */
  const stop = (tile, message) => ({ ok: false, problems: [{ cell: cellOf(tile), message }] });
  for (;;) {
    const next = /** @type {{ tile: Tile, port: Port }} */ (joint(out));
    const { tile, port } = next;
    if (tile === start) {
      if (split) return stop(split.tile, BETWEEN);
      links[0].in = port;
      break;
    }
    // A road that never comes back round goes on for ever: no track is this long.
    if (path.length > 2 * track.tiles.length) return stop(tile, NOT_JOINED);
    const ends = /** @type {Port[]} */ (shapes.get(tile));
    if (tile.type === "junction") {
      if (port.dir === ends[0].dir) {
        if (split) return stop(tile, NESTED);
        split = { tile, at: path.length };
      } else {
        if (!split) return stop(tile, BETWEEN);
        if (path.length === split.at + 1) return stop(split.tile, BARE_WAY);
        const found = sideWay(split.tile, tile, port);
        if (typeof found === "string") return stop(split.tile, found);
        if ("nested" in found) return stop(found.nested, NESTED);
        sides.push({ split: split.at, join: path.length, ...found });
        split = null;
      }
    }
    path.push(tile);
    if (tile.type === "finish") {
      if (split) return stop(split.tile, BETWEEN);
      links.push({ in: port, out: null });
      break;
    }
    out = /** @type {Port} */ (ways(tile, ends, port).find((p) => p !== port));
    links.push({ in: port, out });
  }

  /**
   * The way from a split's side arm to the other arm of its join, or what is wrong with it.
   * @param {Tile} from @param {Tile} join @param {Port} entered the arm the main way comes in by
   * @returns {string | { nested: Tile } | Pick<Side, "path" | "links" | "out" | "in">}
   */
  function sideWay(from, join, entered) {
    const side = /** @type {Port} */ (shapes.get(from)?.[2]);
    let out = side;
    /** @type {Tile[]} */
    const way = [];
    /** @type {Link[]} */
    const taken = [];
    for (;;) {
      const { tile, port } = /** @type {{ tile: Tile, port: Port }} */ (joint(out));
      const ends = /** @type {Port[]} */ (shapes.get(tile));
      if (tile === join) {
        if (port.dir === ends[0].dir || port.dir === entered.dir) return NOT_JOINED;
        if (way.length === 0) return BARE_WAY;
        return { path: way, links: taken, out: side, in: port };
      }
      if (tile.type === "junction" && port.dir === ends[0].dir) return { nested: tile };
      if (tile.type === "junction" || isLine(tile.type)) return NOT_JOINED;
      if (way.length > 2 * track.tiles.length) return NOT_JOINED;
      out = /** @type {Port} */ (ways(tile, ends, port).find((p) => p !== port));
      way.push(tile);
      taken.push({ in: port, out });
    }
  }

  const onPath = new Set([...path, ...sides.flatMap((s) => s.path)]);
  for (const t of track.tiles) {
    if (!onPath.has(t))
      problems.push({ cell: cellOf(t), message: "This piece is not on the track" });
  }
  return problems.length > 0 ? { ok: false, problems } : { ok: true, path, links, sides };
}

/**
 * Whether a piece is the start/finish, a start or a finish, which never hold an item.
 * @param {TileType} type
 */
export const isLine = (type) => isStartFinish(type) || type === "start" || type === "finish";

/** Whether an item can lie on a piece: not on a line piece, a jump, a cross or a junction. @param {TileType} type */
export const holdsItem = (type) => !isLine(type) && !alwaysPassed(type);

/** Whether a piece is a waypoint whatever its tile says: a jump, a cross or a junction. @param {TileType} type */
export const alwaysPassed = (type) => type === "jump" || type === "cross" || type === "junction";

/**
 * @param {Track} track
 * @returns {string}
 */
export function writeTrack(track) {
  return JSON.stringify({
    version: VERSION,
    cols: track.cols,
    rows: track.rows,
    ...extrasOf(track),
    tiles: track.tiles.map(({ x, y, type, rotation, flip, skip, gate, gateAgain, item }) => ({
      x,
      y,
      type,
      rotation,
      ...(flip === true && { flip }),
      ...(skip === true && !alwaysPassed(type) && { skip }),
      ...(gate === true && { gate }),
      ...(gateAgain === true && type === "cross" && { gateAgain }),
      ...(isItem(item) && holdsItem(type) && { item }),
    })),
  });
}

/**
 * Read a track from JSON. Never throws: anything wrong comes back as problems.
 * @param {string} text
 * @returns {{ ok: true, track: Track, retired?: true } | { ok: false, problems: Problem[] }}
 *   `retired`: an item that tracks no longer keep was taken off a piece
 */
export function readTrack(text) {
  /** @param {string} message @param {{ x: number, y: number } | null} [cell] */
  const fail = (message, cell = null) => ({
    ok: /** @type {const} */ (false),
    problems: [{ cell, message }],
  });
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return fail("This track could not be read");
  }
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    return fail("This track could not be read");
  }
  if (data.version !== VERSION) return fail("This track was saved by another version of the game");
  const size = (/** @type {unknown} */ n, /** @type {number} */ max) =>
    Number.isInteger(n) && /** @type {number} */ (n) >= 1 && /** @type {number} */ (n) <= max;
  if (!size(data.cols, MAX_COLS) || !size(data.rows, MAX_ROWS)) {
    return fail(`A track is 1 to ${MAX_COLS} columns by 1 to ${MAX_ROWS} rows`);
  }
  if (!Array.isArray(data.tiles)) return fail("This track could not be read");

  /** @type {Problem[]} */
  const problems = [];
  /** @type {Tile[]} */
  const tiles = [];
  const taken = new Set();
  let retired = false;
  for (const t of data.tiles) {
    const placed =
      typeof t === "object" &&
      t !== null &&
      Number.isInteger(t.x) &&
      Number.isInteger(t.y) &&
      t.x >= 0 &&
      t.y >= 0 &&
      t.x < data.cols &&
      t.y < data.rows;
    if (!placed) {
      problems.push({ cell: null, message: "A piece is outside the grid" });
      continue;
    }
    const cell = { x: t.x, y: t.y };
    if (typeof t.type !== "string" || !isPiece(t.type)) {
      problems.push({ cell, message: "Unknown piece" });
      continue;
    }
    if (!ROTATIONS.includes(t.rotation)) {
      problems.push({ cell, message: "A piece is turned the wrong way" });
      continue;
    }
    if (t.flip === true && !canFlip(t.type)) {
      problems.push({ cell, message: "This piece cannot be flipped" });
      continue;
    }
    // A wide straight and a jump look the same turned half round: one way to hold them.
    // A cross looks the same however it is turned.
    const rotation = t.type === "cross" ? 0 : isHalfTurn(t.type) ? t.rotation % 180 : t.rotation;
    /** @type {Tile} */
    const tile = { x: t.x, y: t.y, type: t.type, rotation };
    if (t.flip === true) tile.flip = true;
    if (t.skip === true && !alwaysPassed(t.type)) tile.skip = true;
    if (t.gate === true) tile.gate = true;
    if (t.gateAgain === true && t.type === "cross") tile.gateAgain = true;
    if (isItem(t.item) && holdsItem(t.type)) tile.item = t.item;
    if (isRetired(t.item)) retired = true;
    const cells = footprint(tile);
    if (cells.some((c) => c.x >= data.cols || c.y >= data.rows)) {
      problems.push({ cell, message: "A piece is outside the grid" });
    } else if (cells.some((c) => taken.has(c.y * data.cols + c.x))) {
      problems.push({ cell, message: "Two pieces share this cell" });
    } else tiles.push(tile);
    for (const c of cells) taken.add(c.y * data.cols + c.x);
  }
  return problems.length > 0
    ? { ok: false, problems }
    : {
        ok: true,
        track: { cols: data.cols, rows: data.rows, tiles, ...extrasOf(data) },
        ...(retired && { retired: /** @type {const} */ (true) }),
      };
}
