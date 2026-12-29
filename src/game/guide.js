// Step by step building (spec 26-02): where the road from the start line ends, and which pieces can
// go there without trapping the player. Pure.
import { canFlip, footprint, isHalfTurn, isStartFinish, ports, sizeOf } from "./pieces.js";
import { faces, STEP } from "./track.js";

/** @typedef {import("./track.js").Track} Track */
/** @typedef {import("./track.js").Tile} Tile */
/** @typedef {import("./track.js").TileType} TileType */
/** @typedef {import("./pieces.js").Port} Port */
/** @typedef {import("./pieces.js").Point} Point */
/** @typedef {{ tile: Tile, track: Track }} Choice the piece as it would land, and the grid with it */
/**
 * @typedef {{ state: "empty" } | { state: "other" } | { state: "closed" } |
 *   { state: "open", end: Port, next: Point[], choices: Choice[] }} Guide
 */

/**
 * The search's steps for one piece. A count, never a clock: what was proven closable once is
 * proven again from the next piece, in no more steps (spec 26-02).
 */
const STEPS = 500;

/** The ways the start faces, in the order they are tried: east, south, west, north. */
const WAYS = /** @type {const} */ ([90, 180, 270, 0]);

/** The pieces offered, in the order of the choices. */
const OFFERED = /** @type {const} */ ([
  "straight",
  "wideStraight",
  "curve",
  "wideCurve",
  "widen",
  "outerTurn",
  "innerTurn",
  "jump",
  "cross",
]);

/** @param {Track} track @param {Point} c */
const onGrid = (track, c) => c.x >= 0 && c.y >= 0 && c.x < track.cols && c.y < track.rows;

/** The cells an end faces. @param {Port} port @returns {Point[]} */
const facing = (port) =>
  port.cells.map((c) => ({ x: c.x + STEP[port.dir][0], y: c.y + STEP[port.dir][1] }));

/** Whether both road ends face cells inside the grid. @param {Track} track @param {Tile} tile */
const hasRoom = (track, tile) =>
  footprint(tile).every((c) => onGrid(track, c)) &&
  ports(tile).every((p) => facing(p).every((c) => onGrid(track, c)));

/**
 * The narrow start/finish on a cell of an empty grid, facing the first way with room, or null.
 * @param {Track} track @param {number} x @param {number} y @returns {Track | null}
 */
export function placeStart(track, x, y) {
  if (track.tiles.length > 0) return null;
  for (const rotation of WAYS) {
    /** @type {Tile} */
    const tile = { x, y, type: "startFinish", rotation };
    if (hasRoom(track, tile)) return { ...track, tiles: [tile] };
  }
  return null;
}

/**
 * A lone start/finish turned to the next way with room; any other grid as it is.
 * @param {Track} track @returns {Track}
 */
export function turnStart(track) {
  const [start, ...others] = track.tiles;
  if (!start || others.length > 0 || !isStartFinish(start.type)) return track;
  const from = WAYS.indexOf(start.rotation);
  for (let i = 1; i < WAYS.length; i++) {
    const rotation = WAYS[(from + i) % WAYS.length];
    const size = sizeOf({ type: start.type, rotation });
    const tile = {
      ...start,
      rotation,
      x: Math.min(start.x, track.cols - size.cols),
      y: Math.min(start.y, track.rows - size.rows),
    };
    if (hasRoom(track, tile)) return { ...track, tiles: [tile] };
  }
  return track;
}

/**
 * A piece laid against an open end, from the first of the cells the end faces: its tile and cells
 * relative to that cell, and the same for the cells its other end faces.
 * @typedef {{ tile: Tile, cells: Point[], x: number, y: number, dir: number, width: 1 | 2 }} Move
 */

/** Every piece that joins a road going `dir` at `width`, each shape once. @returns {Move[]} */
function movesFor(/** @type {number} */ dir, /** @type {1 | 2} */ width) {
  /** @type {Map<string, Move>} */
  const moves = new Map();
  for (const type of OFFERED) {
    // A cross looks the same however it is turned.
    const turns = type === "cross" ? [0] : isHalfTurn(type) ? [0, 90] : [0, 90, 180, 270];
    for (const rotation of turns) {
      for (const flip of canFlip(type) ? [false, true] : [false]) {
        /** @type {Tile} */
        const tile = { x: 0, y: 0, type, rotation: /** @type {Tile["rotation"]} */ (rotation) };
        if (flip) tile.flip = true;
        const ends = ports(tile);
        const into = ends.find((p) => p.dir === (dir + 2) % 4 && p.width === width);
        // A cross is left straight across.
        const out = ends.find((p) => p !== into && (type !== "cross" || p.dir === dir));
        if (!into || !out) continue;
        const [at] = into.cells;
        const [onto] = facing(out);
        const placed = { ...tile, x: -at.x, y: -at.y };
        const cells = footprint(placed);
        const move = {
          tile: placed,
          cells,
          x: onto.x - at.x,
          y: onto.y - at.y,
          dir: out.dir,
          width: out.width,
        };
        // A cross lies where a straight would, and is another piece.
        const shape = `${type === "cross" ? type : ""}${cells.map((c) => `${c.x},${c.y}`)}>${move.x},${move.y},${move.dir},${move.width}`;
        if (!moves.has(shape)) moves.set(shape, move);
      }
    }
  }
  return [...moves.values()];
}

/** The moves by direction and width. */
const MOVES = [0, 1, 2, 3].map((dir) => [movesFor(dir, 1), movesFor(dir, 2)]);

/** A road end while searching: the first cell it faces, its direction and width. */
/** @typedef {{ x: number, y: number, dir: number, width: 1 | 2 }} End */

/** @param {Port} port @returns {End} */
const endOf = (port) => ({ ...facing(port)[0], dir: port.dir, width: port.width });

/** The bit of a cross's way across in a direction: north-south 1, west-east 2. @param {number} dir */
const axis = (dir) => 1 << (dir % 2);
/** Both ways across a cross. */
const BOTH = 3;

/**
 * Whether pieces can still lead from a road end back into the start/finish, passing every cross on
 * the way both ways: a search, the pieces that come nearest first, that gives up after `STEPS`.
 * @param {Track} track the pieces so far @param {Port} back the start/finish's back end
 * @param {Map<number, number>} used the ways across each cross the road has passed, by cell index
 * @param {ReadonlySet<string>} off the pieces switched off, never offered nor searched with
 */
function searcher(track, back, used, off) {
  /** The moves by direction and width, of the pieces that are on. */
  const moves = MOVES.map((widths) =>
    widths.map((list) => list.filter((m) => !off.has(m.tile.type))),
  );
  const { cols, rows } = track;
  const size = cols * rows;
  const taken = new Uint8Array(size);
  for (const tile of track.tiles) {
    for (const c of footprint(tile)) if (onGrid(track, c)) taken[c.y * cols + c.x] = 1;
  }
  /** The ways used across each cross, those of the road and of the search. */
  const crosses = new Map(used);
  const incomplete = () => [...crosses].filter(([, ways]) => ways !== BOTH);
  // The road is closed when an end faces the start's own cells, going the way the start does.
  const home = { x: back.cells[0].x, y: back.cells[0].y, dir: (back.dir + 2) % 4 };
  /** @param {End} end */
  const closes = (end) =>
    end.x === home.x && end.y === home.y && end.dir === home.dir && end.width === back.width;
  const behind = facing(back)
    .filter((c) => onGrid(track, c))
    .map((c) => c.y * cols + c.x);

  /**
   * Whether every cross can still be passed both ways: the cells at the ends of an unused way are
   * free, or one is the start line, entered as the lap closes.
   */
  const viable = () =>
    incomplete().every(([at, ways]) => {
      const x = at % cols;
      const y = Math.floor(at / cols);
      return [1, -1].every((way) => {
        const dir = (ways === 1 ? 1 : 0) + (way === 1 ? 0 : 2);
        const end = { x: x + STEP[dir][0], y: y + STEP[dir][1], dir, width: back.width };
        const i = end.y * cols + end.x;
        return onGrid(track, end) && (!taken[i] || crosses.has(i) || closes(end));
      });
    });

  /**
   * How near a next end is to being done with: nearest of all, facing a cross's unused way.
   * @param {End} next @param {Int16Array} far
   */
  const scored = (next, far) => {
    if (!onGrid(track, next)) return -1;
    const i = next.y * cols + next.x;
    const ways = crosses.get(i);
    if (ways !== undefined && !(ways & axis(next.dir))) return 0;
    return far[i] < 0 ? -1 : far[i] + 1;
  };

  /** Where the road still has to get to: a cross's unused arms, else behind the start. */
  const targets = () => {
    const open = incomplete();
    if (open.length === 0) return behind;
    const [at, ways] = open[0];
    return ways === 1 ? [at - 1, at + 1] : [at - cols, at + cols];
  };

  /** How far each free cell is from the targets, over free cells; -1 cut off. */
  const distances = () => {
    const free = (/** @type {number} */ i) =>
      !taken[i] || (crosses.has(i) && crosses.get(i) !== BOTH);
    const far = new Int16Array(size).fill(-1);
    const queue = targets().filter(free);
    for (const i of queue) far[i] = 0;
    /** Take a neighbour into the queue, `cost` further than the cell at hand. */
    const reach = (
      /** @type {number} */ n,
      /** @type {number} */ from,
      /** @type {number} */ cost,
    ) => {
      if (n < 0 || n >= size || !free(n) || far[n] >= 0) return;
      far[n] = far[from] + cost;
      queue.push(n);
    };
    for (let at = 0; at < queue.length; at++) {
      const i = queue[at];
      const x = i % cols;
      if (x > 0) reach(i - 1, i, 1);
      if (x < cols - 1) reach(i + 1, i, 1);
      reach(i - cols, i, 1);
      reach(i + cols, i, 1);
      // A jump gets over a taken cell (spec 32-05).
      if (x > 1 && taken[i - 1]) reach(i - 2, i, 2);
      if (x < cols - 2 && taken[i + 1]) reach(i + 2, i, 2);
      if (taken[i - cols]) reach(i - 2 * cols, i, 2);
      if (taken[i + cols]) reach(i + 2 * cols, i, 2);
    }
    return far;
  };

  /** @param {Move} move @param {End} end */
  const fits = (move, end) =>
    move.cells.every((c) => {
      const x = end.x + c.x;
      const y = end.y + c.y;
      return x >= 0 && y >= 0 && x < cols && y < rows && !taken[y * cols + x];
    });
  /** @param {Move} move @param {End} end @param {0 | 1} value */
  const mark = (move, end, value) => {
    for (const c of move.cells) taken[(end.y + c.y) * cols + end.x + c.x] = value;
    if (move.tile.type !== "cross") return;
    const at = (end.y + move.cells[0].y) * cols + end.x + move.cells[0].x;
    if (value) crosses.set(at, axis(end.dir));
    else crosses.delete(at);
  };

  let steps = 0;
  /** @param {End} from @returns {boolean} */
  const reaches = (from) => {
    // The road goes straight across every cross it meets whose other way is still unused.
    let end = from;
    /** @type {[number, number][]} */
    const passed = [];
    while (end.width === 1 && onGrid(track, end)) {
      const at = end.y * cols + end.x;
      const ways = crosses.get(at);
      if (ways === undefined || ways & axis(end.dir)) break;
      passed.push([at, ways]);
      crosses.set(at, ways | axis(end.dir));
      end = { ...end, x: end.x + STEP[end.dir][0], y: end.y + STEP[end.dir][1] };
    }
    const found = onward(end);
    for (const [at, ways] of passed) crosses.set(at, ways);
    return found;
  };
  /** @param {End} end @returns {boolean} */
  const onward = (end) => {
    if (closes(end)) return incomplete().length === 0;
    if (++steps > STEPS || !onGrid(track, end) || !viable()) return false;
    const far = distances();
    if (far[end.y * cols + end.x] < 0) return false;
    /** @type {{ move: Move, next: End, score: number }[]} */
    const ahead = [];
    for (const move of moves[end.dir][end.width - 1]) {
      if (!fits(move, end)) continue;
      const next = { x: end.x + move.x, y: end.y + move.y, dir: move.dir, width: move.width };
      // An end the targets cannot be reached from is no way on.
      const score = closes(next) ? 0 : scored(next, far);
      if (score < 0 && !closes(next)) continue;
      ahead.push({ move, next, score });
    }
    ahead.sort((a, b) => a.score - b.score);
    for (const { move, next } of ahead) {
      mark(move, end, 1);
      const found = reaches(next);
      mark(move, end, 0);
      if (found) return true;
    }
    return false;
  };

  return {
    /** The pieces that fit at a road end and still allow a loop. @param {End} end */
    offered(end) {
      return moves[end.dir][end.width - 1].filter((move) => {
        if (!fits(move, end)) return false;
        mark(move, end, 1);
        steps = 0;
        const next = { x: end.x + move.x, y: end.y + move.y, dir: move.dir, width: move.width };
        const found = reaches(next);
        mark(move, end, 0);
        return found;
      });
    },
  };
}

/**
 * Follow the road from the start/finish in its driving direction.
 * @param {Track} track @param {ReadonlySet<string>} [off] pieces switched off (spec 34-03)
 * @returns {Guide}
 */
export function guide(track, off = new Set()) {
  if (track.tiles.length === 0) return { state: "empty" };
  // Step by step does not build split roads (spec 32-13).
  if (track.tiles.some((t) => t.type === "junction")) return { state: "other" };
  const starts = track.tiles.filter((t) => isStartFinish(t.type));
  if (starts.length !== 1 || track.tiles.some((t) => t.type === "start" || t.type === "finish")) {
    return { state: "other" };
  }
  const [start] = starts;
  const [front, back] = ports(start);
  const reached = new Set([start]);
  /** The ways across each cross the road has passed, by cell index. @type {Map<number, number>} */
  const used = new Map();
  let end = front;
  let closed = false;
  for (;;) {
    let joined = null;
    for (const tile of track.tiles) {
      const ends = ports(tile);
      const into = ends.find((p) => faces(end, p));
      if (into) joined = { tile, into, ends };
    }
    if (joined?.tile === start) closed = joined.into.dir === back.dir;
    if (!joined) break;
    const { tile, into, ends } = joined;
    const crossing = tile.type === "cross";
    if (crossing) {
      // A cross is passed once each way, straight across.
      const at = tile.y * track.cols + tile.x;
      const ways = used.get(at) ?? 0;
      if (ways & axis(into.dir)) break;
      used.set(at, ways | axis(into.dir));
    } else if (reached.has(tile)) break;
    reached.add(tile);
    end = /** @type {Port} */ (
      ends.find((p) => (crossing ? p.dir === (into.dir + 2) % 4 : p.dir !== into.dir))
    );
  }
  if (reached.size !== track.tiles.length) return { state: "other" };
  // A loop that leaves a cross's other way unused is no road to follow.
  if (closed) {
    return { state: [...used.values()].every((ways) => ways === BOTH) ? "closed" : "other" };
  }
  const at = endOf(end);
  const choices = searcher(track, back, used, off)
    .offered(at)
    .map((move) => {
      const tile = { ...move.tile, x: at.x + move.tile.x, y: at.y + move.tile.y };
      return { tile, track: { ...track, tiles: [...track.tiles, tile] } };
    });
  return { state: "open", end, next: facing(end), choices };
}
