// The jumps and split roads a generated lap gains (spec 33-02). Each is laid on a track that is
// already one loop: a split adds a second way across empty cells between two straights, and a jump
// takes the place of three straights in a line. A cross comes from the loop's own shape
// (generate.js). Pure: the random numbers come in as an argument.
import { footprint } from "./pieces.js";

/**
 * @typedef {import("./track.js").Tile} Tile
 * @typedef {Tile["rotation"]} Rotation
 */

// Directions clockwise from north, as in track.js.
export const STEP = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

/** The most cells a side way runs. */
const LONGEST_SIDE = 10;
/** The pairs of straights tried for a split before giving up. */
const PAIRS = 40;

/** The turn of a curve with these two open sides. @param {number} a @param {number} b */
export function curveRotation(a, b) {
  // A curve at rotation 0 opens south and east; turned by k quarters it opens 2 + k and 1 + k.
  const k = [0, 1, 2, 3].find((r) => [a, b].includes((2 + r) % 4) && [a, b].includes((1 + r) % 4));
  return /** @type {Rotation} */ ((k ?? 0) * 90);
}

/** A straight entered or left by this side. @param {number} side @returns {Rotation} */
export const along = (side) => (side % 2 === 0 ? 0 : 90);

/** @param {() => number} random @param {number} n a whole number below n */
export const below = (random, n) => Math.floor(random() * n);

/** The list in an order drawn from the random numbers. @template T @param {() => number} random @param {T[]} list */
export function shuffled(random, list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = below(random, i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** The pieces on the cells they cover. @param {Tile[]} tiles */
const occupied = (tiles) =>
  new Map(tiles.flatMap((t) => footprint(t).map((c) => [`${c.x},${c.y}`, t])));

/**
 * The shortest way over empty cells between two cells, both of them part of it, or null.
 * @param {() => number} random @param {{ x: number, y: number }} from
 * @param {{ x: number, y: number }} to @param {(x: number, y: number) => boolean} free
 */
function route(random, from, to, free) {
  if (!free(from.x, from.y) || !free(to.x, to.y)) return null;
  const dirs = shuffled(random, [0, 1, 2, 3]);
  /** @type {Map<string, { x: number, y: number } | null>} */
  const came = new Map([[`${from.x},${from.y}`, null]]);
  const queue = [from];
  for (const at of queue) {
    if (at.x === to.x && at.y === to.y) {
      const way = [];
      for (let c = /** @type {typeof at | null} */ (at); c; c = came.get(`${c.x},${c.y}`) ?? null) {
        way.unshift(c);
      }
      return way.length <= LONGEST_SIDE ? way : null;
    }
    for (const d of dirs) {
      const x = at.x + STEP[d][0];
      const y = at.y + STEP[d][1];
      if (came.has(`${x},${y}`) || !free(x, y)) continue;
      came.set(`${x},${y}`, at);
      queue.push({ x, y });
    }
  }
  return null;
}

/** The side of `a` that faces its neighbour `b`. @param {{ x: number, y: number }} a @param {{ x: number, y: number }} b */
const towards = (a, b) => STEP.findIndex(([dx, dy]) => a.x + dx === b.x && a.y + dy === b.y);

/**
 * The junction on a straight driven towards `ahead`, its side arm on `side`.
 * @param {Tile} tile @param {number} ahead the straight arm's direction @param {number} side
 * @returns {Tile}
 */
function junction(tile, ahead, side) {
  const { x, y } = tile;
  const rotation = /** @type {Rotation} */ (ahead * 90);
  const piece = /** @type {Tile} */ ({ x, y, type: "junction", rotation });
  return side === (ahead + 3) % 4 ? { ...piece, flip: true } : piece;
}

/**
 * The side way's pieces, cell by cell, between the two junctions it leaves and meets.
 * @param {{ x: number, y: number }[]} way @param {{ x: number, y: number }} split
 * @param {{ x: number, y: number }} join
 * @returns {Tile[]}
 */
function sidePieces(way, split, join) {
  return way.map((c, i) => {
    const a = towards(c, way[i - 1] ?? split);
    const b = towards(c, way[i + 1] ?? join);
    if ((a + 2) % 4 === b) return { x: c.x, y: c.y, type: "straight", rotation: along(a) };
    return { x: c.x, y: c.y, type: "curve", rotation: curveRotation(a, b) };
  });
}

/**
 * The pieces with a split road added, or null when none fits.
 * @param {() => number} random
 * @param {Tile[]} tiles the pieces
 * @param {Tile[]} walk the same pieces in the order driven, a cross twice, the start first
 * @param {{ cols: number, rows: number }} size
 * @returns {Tile[] | null}
 */
export function addSplit(random, tiles, walk, size) {
  const taken = occupied(tiles);
  const free = (/** @type {number} */ x, /** @type {number} */ y) =>
    x >= 0 && y >= 0 && x < size.cols && y < size.rows && !taken.has(`${x},${y}`);
  /** The way each straight is driven, by its place in the walk. @param {number} i */
  const heading = (i) => {
    const t = walk[i];
    const before = walk[i - 1];
    const after = walk[(i + 1) % walk.length];
    const axis = t.rotation % 180 === 0 ? [0, 2] : [1, 3];
    // Towards whichever neighbour lies on its axis, wide pieces never being asked.
    return axis.find(
      (d) =>
        (t.x + STEP[d][0] === after.x && t.y + STEP[d][1] === after.y) ||
        (t.x - STEP[d][0] === before.x && t.y - STEP[d][1] === before.y),
    );
  };
  /** @type {[number, number][]} */
  const pairs = [];
  for (let i = 1; i < walk.length; i++) {
    for (let j = i + 2; j < walk.length; j++) {
      if (walk[i].type === "straight" && walk[j].type === "straight") pairs.push([i, j]);
    }
  }
  for (const [i, j] of shuffled(random, pairs).slice(0, PAIRS)) {
    const [a, b] = [heading(i), heading(j)];
    if (a === undefined || b === undefined) continue;
    const split = walk[i];
    const join = walk[j];
    for (const s of shuffled(random, [(a + 1) % 4, (a + 3) % 4])) {
      for (const e of shuffled(random, [(b + 1) % 4, (b + 3) % 4])) {
        const way = route(
          random,
          { x: split.x + STEP[s][0], y: split.y + STEP[s][1] },
          { x: join.x + STEP[e][0], y: join.y + STEP[e][1] },
          free,
        );
        if (!way) continue;
        // The split's stem faces back; the join's faces on, its straight arm back to the split.
        const ends = new Map([
          [split, junction(split, a, s)],
          [join, junction(join, (b + 2) % 4, e)],
        ]);
        return [...tiles.map((t) => ends.get(t) ?? t), ...sidePieces(way, split, join)];
      }
    }
  }
  return null;
}

/**
 * The pieces with a jump in place of three straights in a line, with a straight before and after
 * them, or null when none fits. The road under the gap may be a cross's other road.
 * @param {() => number} random @param {Tile[]} tiles
 * @returns {Tile[] | null}
 */
export function addJump(random, tiles) {
  const taken = occupied(tiles);
  /** @type {{ three: Tile[], gap: Tile[], jump: Tile }[]} */
  const found = [];
  for (const first of tiles) {
    if (first.type !== "straight") continue;
    const upright = first.rotation % 180 === 0;
    const at = (/** @type {number} */ n) =>
      taken.get(`${first.x + (upright ? 0 : n)},${first.y + (upright ? n : 0)}`);
    const line = (/** @type {Tile | undefined} */ t) =>
      t && (t.type === "straight" || t.type === "startFinish") && t.rotation === first.rotation;
    const [before, middle, last, after] = [at(-1), at(1), at(2), at(3)];
    if (!line(before) || !line(after) || last?.type !== "straight" || !line(last) || !middle) {
      continue;
    }
    /** @type {Tile[] | null} */
    let gap = null;
    if (middle.type === "straight" && line(middle)) gap = [];
    else if (middle.type === "cross") {
      const rotation = upright ? 90 : 0;
      gap = [{ x: middle.x, y: middle.y, type: "straight", rotation }];
    }
    if (!gap) continue;
    const { x, y, rotation } = first;
    found.push({ three: [first, middle, last], gap, jump: { x, y, type: "jump", rotation } });
  }
  if (!found.length) return null;
  const { three, gap, jump } = found[below(random, found.length)];
  return [...tiles.filter((t) => !three.includes(t)), ...gap, jump];
}
