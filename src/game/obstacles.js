// Obstacles laid at random on and beside a track's course (spec 33-03): spills, crumbs, cereal
// heaps and cups, leaving the start clear, the ramps of a jump free and a narrow road passable.
// Pure: the seed comes in as an argument.
import { roadPoint } from "./objects.js";
import { below, shuffled } from "./extras.js";
import { footprint, jumpParts } from "./pieces.js";
import { mulberry32 } from "./rng.js";
import { MAX_SPOTS, SPOT_TYPES, cleanSpots } from "./spots.js";
import { checkTrack, placesOf } from "./track.js";

/**
 * @typedef {import("./track.js").Track} Track
 * @typedef {import("./spots.js").Spot} Spot
 * @typedef {"few" | "some" | "many"} Amount
 * @typedef {{ x: number, y: number, half: number, at: number }} Sample a point of the road's middle,
 *   the half of its width there, and how far along the lap it lies
 */

/** Cells of road to a spot, and the fewest placed. */
const AMOUNTS = { few: [8, 2], some: [4, 4], many: [2.5, 6] };
/** The farthest a spot's centre lies from the road's middle, in tiles. */
const REACH = 1;
/** The closest two centres come. */
const APART = 1.5;
/** The road kept clear after the start/finish piece, and before it, where the grid stands. */
const AFTER = 2;
const BEFORE = 1;
/** The closest a cup or heap comes to the middle of a narrow road. */
const PASSABLE = 0.25;
/** A road narrower than this, in tiles, is the narrow one. */
const NARROW = 0.75;
/** Points taken along each piece. */
const STEPS = 16;
/** Seeds tried for a set that differs from the one there. */
const AGAIN = 5;

/** The road's points, the main way first. @param {Extract<ReturnType<typeof checkTrack>, { ok: true }>} check */
function sampled(check) {
  /** @type {Sample[]} */
  const road = [];
  let length = 0;
  let lap = 0;
  for (const [index, [tile, link]] of placesOf(check).entries()) {
    let last = null;
    for (let i = 0; i <= STEPS; i++) {
      const here = roadPoint(tile, link.in, i / STEPS, 0);
      const side = roadPoint(tile, link.in, i / STEPS, 0.5);
      if (last) length += Math.hypot(here.x - last.x, here.y - last.y);
      last = here;
      // A jump's road flies over its gap: what lies there is another piece's.
      if (tile.type === "jump") continue;
      road.push({ ...here, half: Math.hypot(side.x - here.x, side.y - here.y), at: length });
    }
    if (index === check.path.length - 1) lap = length;
  }
  return { road, length, lap };
}

/** How far a point is from a cell's square. @param {number} x @param {number} y @param {{ x: number, y: number }} c */
const fromCell = (x, y, c) =>
  Math.hypot(Math.max(c.x - x, 0, x - c.x - 1), Math.max(c.y - y, 0, y - c.y - 1));

/**
 * The track with its spots replaced by new ones, `amount` of them for its length. A track that
 * cannot be raced as a lap, or that takes no other set, comes back as it is.
 * @param {number} seed a whole 32-bit number
 * @param {Track} track
 * @param {Amount} amount
 * @returns {Track}
 */
export function generateSpots(seed, track, amount) {
  const check = checkTrack(track, "laps");
  if (!check.ok) return track;
  const { road, length, lap } = sampled(check);
  const [per, fewest] = AMOUNTS[amount];
  const wanted = Math.min(MAX_SPOTS, Math.max(fewest, Math.round(length / per)));

  // What no shape may reach: the start piece and the jumps' ramps as squares, and the road after
  // and before the start, measured from its piece along the main way.
  const start = check.path[0];
  const squares = [
    ...footprint(start),
    ...track.tiles.filter((t) => t.type === "jump").flatMap((t) => jumpParts(t).ramps),
  ];
  const own = Math.max(...road.slice(0, STEPS + 1).map((p) => p.at));
  const main = road.filter((p) => p.at <= lap);
  const near = main.filter(
    (p) => (p.at > own && p.at <= own + AFTER) || (p.at > lap - BEFORE && p.at > own),
  );
  const narrow = road.filter((p) => p.half * 2 < NARROW);

  /** Every half tile near the road. @type {{ x: number, y: number, middle: number }[]} */
  const points = [];
  // Off the rim, where half of a spot would be off the table.
  for (let y = 0.5; y < track.rows; y += 0.5) {
    for (let x = 0.5; x < track.cols; x += 0.5) {
      if (!road.some((p) => Math.hypot(p.x - x, p.y - y) <= REACH)) continue;
      const middle = Math.min(...narrow.map((p) => Math.hypot(p.x - x, p.y - y)));
      points.push({ x, y, middle });
    }
  }

  /** Whether a type may lie on a point. @param {typeof SPOT_TYPES[number]} type @param {typeof points[number]} point */
  const fits = (type, point) => {
    const solid = type.kind === "cup" || type.kind === "cereal";
    if (solid && point.middle < PASSABLE) return false;
    return type.circles.every(([dx, dy, r]) => {
      const x = point.x + dx;
      const y = point.y + dy;
      return (
        squares.every((c) => fromCell(x, y, c) >= r) &&
        near.every((p) => Math.hypot(p.x - x, p.y - y) >= r + p.half)
      );
    });
  };

  const kinds = [...new Set(SPOT_TYPES.map((t) => t.kind))];
  /** @param {() => number} random */
  const lay = (random) => {
    /** @type {Spot[]} */
    const spots = [];
    let open = shuffled(random, points);
    while (spots.length < wanted) {
      // A kind drawn evenly, then one of its sizes; another of either when it fits nowhere.
      const types = shuffled(random, kinds).flatMap((kind) => {
        const sizes = SPOT_TYPES.filter((t) => t.kind === kind);
        const first = below(random, sizes.length);
        return [...sizes.slice(first), ...sizes.slice(0, first)];
      });
      let placed = null;
      for (const type of types) {
        const point = open.find((p) => fits(type, p));
        if (!point) continue;
        placed = { type: type.type, x: point.x, y: point.y };
        break;
      }
      if (!placed) break;
      const { x, y } = placed;
      spots.push(placed);
      open = open.filter((p) => Math.hypot(p.x - x, p.y - y) >= APART);
    }
    return cleanSpots(spots);
  };

  const there = JSON.stringify(cleanSpots(track.spots));
  for (let n = 0; n < AGAIN; n++) {
    const spots = lay(mulberry32((seed + n) >>> 0));
    if (spots.length && JSON.stringify(spots) !== there) return { ...track, spots };
  }
  return track;
}
