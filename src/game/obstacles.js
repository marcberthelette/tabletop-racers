// Obstacles laid at random on and beside a track's course (specs 33-03 and 39-04): the solid
// objects, mostly off the road, then spills and cereal heaps, leaving the start clear, the ramps of
// a jump free and a narrow road passable. Pure: the seed comes in as an argument.
import { LOOP_RADIUS, roadLine } from "./objects.js";
import { below, shuffled } from "./extras.js";
import { footprint, jumpParts } from "./pieces.js";
import { spotBar } from "./placing.js";
import { mulberry32 } from "./rng.js";
import { between, shapeOf, toShape } from "./shapes.js";
import { MAX_SPOTS, OBJECT_KINDS, SPOT_TYPES, cleanSpots, spillOf } from "./spots.js";
import { checkTrack, placesOf } from "./track.js";

/**
 * @typedef {import("./track.js").Track} Track
 * @typedef {import("./spots.js").Spot} Spot
 * @typedef {"few" | "some" | "many"} Amount
 * @typedef {{ x: number, y: number, half: number, at: number }} Sample a point of the road's middle,
 *   the half of its width there, and how far along the lap it lies
 */

/** Cells of road to a spill or heap, the fewest of them, and the solid objects laid beside them. */
const AMOUNTS = { few: [8, 2, 2], some: [4, 4, 4], many: [2.5, 6, 6] };
/** The farthest the centre of a spill or heap, and of a solid, lies from the road's middle. */
const REACH = 1;
const SOLID_REACH = 1.5;
/** The closest the centres of two spills or heaps come, and the edges of two solids. */
const APART = 1.5;
const BETWEEN = 0.5;
/** How often a solid may stand partly on the road; else off it while there is room. */
const ON_ROAD = 0.25;
/** The kinds that stand solid. */
const SOLIDS = /** @type {const} */ (["cup", ...OBJECT_KINDS]);
/** The sides a flat box opens to, each with its way (spec 39-09). */
const OPENINGS = /** @type {const} */ ([
  ["flatbox-up", 0, -1],
  ["flatbox-right", 1, 0],
  ["flatbox-down", 0, 1],
  ["flatbox-left", -1, 0],
]);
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
/** The kinds a car drives over or through, and the type of a name. */
const FLAT = /** @type {const} */ (["honey", "milk", "cereal"]);
const TYPES = new Map(SPOT_TYPES.map((t) => [t.type, t]));
const typeOf = (/** @type {Spot["type"]} */ name) =>
  /** @type {typeof SPOT_TYPES[number]} */ (TYPES.get(name));

/** The road's points, the main way first. @param {Extract<ReturnType<typeof checkTrack>, { ok: true }>} check */
function sampled(check) {
  /** @type {Sample[]} */
  const road = [];
  let length = 0;
  let lap = 0;
  for (const [index, [tile, link]] of placesOf(check).entries()) {
    let last = null;
    const line = roadLine(tile, link.in);
    for (let i = 0; i <= STEPS; i++) {
      const here = line(i / STEPS, 0);
      const side = line(i / STEPS, 0.5);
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
 * Every half tile within reach of the road, off the rim, where half of a spot would be off the
 * table, with how far it is from the road's middle and from that of a narrow road. Each sample looks
 * only around itself.
 * @param {Track} track @param {Sample[]} road @param {number} reach
 */
function nearRoad(track, road, reach) {
  const across = 2 * track.cols + 1;
  /** @type {({ x: number, y: number, middle: number } | undefined)[]} */
  const found = new Array(across * (2 * track.rows + 1));
  const around = 2 * reach;
  for (const p of road) {
    const narrow = p.half * 2 < NARROW;
    for (let j = Math.ceil(2 * p.y) - around; j <= 2 * p.y + around; j++) {
      for (let i = Math.ceil(2 * p.x) - around; i <= 2 * p.x + around; i++) {
        if (i < 1 || j < 1 || i >= 2 * track.cols || j >= 2 * track.rows) continue;
        const [x, y] = [i / 2, j / 2];
        const far = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
        if (far > reach * reach) continue;
        const point = (found[j * across + i] ??= { x, y, middle: Infinity });
        if (narrow) point.middle = Math.min(point.middle, Math.sqrt(far));
      }
    }
  }
  return found.filter((p) => p !== undefined);
}

/**
 * The track with its spots replaced by new ones, `amount` of them: solid objects, and spills and
 * heaps for its length. A track that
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
  const [per, fewest, solids] = AMOUNTS[amount];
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

  const points = nearRoad(track, road, REACH);
  const wide = nearRoad(track, road, SOLID_REACH);

  /** Whether a type of spill or heap may lie on a point. @param {typeof SPOT_TYPES[number]} type @param {typeof points[number]} point */
  const clear = (type, point) => {
    if (type.kind === "cereal" && point.middle < PASSABLE) return false;
    return (type.circles ?? []).every(([dx, dy, r]) => {
      const x = point.x + dx;
      const y = point.y + dy;
      return (
        squares.every((c) => fromCell(x, y, c) >= r) &&
        near.every((p) => (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y) >= (r + p.half) ** 2)
      );
    });
  };

  /** The room a solid of this shape keeps to a cell's square. */
  const fromSquare = (
    /** @type {import("./shapes.js").Shape} */ shape,
    /** @type {{ x: number, y: number }} */ at,
    /** @type {{ x: number, y: number }} */ c,
  ) => between(shape, at, { hx: 0.5, hy: 0.5 }, { x: c.x + 0.5, y: c.y + 0.5 });
  /**
   * Whether a solid may stand on a point, and whether it is then partly on the road.
   * @param {Spot["type"]} type @param {typeof points[number]} point
   */
  const stand = (type, point) => {
    const spot = { type, x: point.x, y: point.y };
    const shape = shapeOf(type);
    const room = (/** @type {Sample} */ p) => toShape(shape, p.x - spot.x, p.y - spot.y).far;
    if (squares.some((c) => fromSquare(shape, spot, c) < 0)) return null;
    if (near.some((p) => room(p) < p.half) || spotBar(track, "laps", spot)) return null;
    // Nor is a pitcher's middle on the road as laid, which a wide piece's outline may miss.
    const middle = (/** @type {Sample} */ p) => Math.hypot(p.x - spot.x, p.y - spot.y);
    if (type === "cup" && road.some((p) => middle(p) < p.half)) return null;
    // A flat box's spill too is on the table, off the start and its stretch of road.
    const spilled = spillOf(spot).every(
      ({ x, y }) =>
        x > 0 &&
        x < track.cols &&
        y > 0 &&
        y < track.rows &&
        squares.every((c) => fromCell(x, y, c) > LOOP_RADIUS) &&
        near.every((p) => Math.hypot(p.x - x, p.y - y) >= LOOP_RADIUS + p.half),
    );
    if (!spilled) return null;
    return { on: road.some((p) => room(p) < p.half) };
  };
  /** The openings of a flat box on a point, the one towards the road's nearest point first. */
  const facing = (/** @type {{ x: number, y: number }} */ at) => {
    const far = (/** @type {Sample} */ p) => Math.hypot(p.x - at.x, p.y - at.y);
    const to = road.reduce((best, p) => (far(p) < far(best) ? p : best));
    const towards = (/** @type {typeof OPENINGS[number]} */ [, x, y]) =>
      x * (to.x - at.x) + y * (to.y - at.y);
    return [...OPENINGS].sort((a, b) => towards(b) - towards(a)).map(([type]) => type);
  };
  /** Whether a spot's shape keeps out of another's spill. */
  const outOfSpill = (/** @type {Spot} */ spot, /** @type {Spot} */ spilled) =>
    spillOf(spilled).every(
      (l) => toShape(shapeOf(spot.type), l.x - spot.x, l.y - spot.y).far >= LOOP_RADIUS,
    );
  /** What a check said of a type on a point, asked once. @template T @param {(type: Spot["type"], point: typeof points[number]) => T} check */
  const once = (check) => {
    /** @type {Map<string, Map<object, T>>} */
    const said = new Map(SPOT_TYPES.map((t) => [t.type, new Map()]));
    return (/** @type {Spot["type"]} */ type, /** @type {typeof points[number]} */ point) => {
      const known = /** @type {Map<object, T>} */ (said.get(type));
      let answer = known.get(point);
      if (answer === undefined) known.set(point, (answer = check(type, point)));
      return answer;
    };
  };
  const standing = once(stand);
  const fits = once((type, point) => clear(typeOf(type), point));

  /** The types of the kinds drawn, the kinds in a random order, each from a random one of its sizes. */
  const drawn = (
    /** @type {() => number} */ random,
    /** @type {readonly import("./spots.js").SpotKind[]} */ kinds,
  ) =>
    shuffled(random, [...kinds]).flatMap((kind) => {
      const sizes = SPOT_TYPES.filter((t) => t.kind === kind);
      const first = below(random, sizes.length);
      return [...sizes.slice(first), ...sizes.slice(0, first)];
    });

  /** The solid objects, at least half a tile between them. @param {() => number} random */
  const layObjects = (random) => {
    /** @type {Spot[]} */
    const spots = [];
    const open = shuffled(random, wide);
    while (spots.length < solids) {
      const onToo = random() < ON_ROAD;
      let placed = null;
      // One flat box a layout at most.
      const kinds = spots.some((s) => spillOf(s).length)
        ? SOLIDS.filter((k) => k !== "flatbox")
        : SOLIDS;
      for (const { type, kind } of drawn(random, kinds)) {
        const free = (/** @type {Spot["type"]} */ as, /** @type {typeof points[number]} */ p) => {
          const found = standing(as, p);
          const spot = { type: as, x: p.x, y: p.y };
          return (
            found !== null &&
            (onToo || !found.on) &&
            spots.every(
              (o) =>
                between(shapeOf(as), p, shapeOf(o.type), o) >= BETWEEN &&
                outOfSpill(o, spot) &&
                outOfSpill(spot, o),
            )
          );
        };
        // A flat box takes any side that fits a point, the one towards the road first.
        const sides = (/** @type {typeof points[number]} */ p) =>
          kind === "flatbox" ? facing(p) : [type];
        const point = open.find((p) => sides(p).some((as) => free(as, p)));
        if (!point) continue;
        const as = /** @type {Spot["type"]} */ (sides(point).find((t) => free(t, point)));
        placed = { type: as, x: point.x, y: point.y };
        break;
      }
      if (!placed) break;
      spots.push(placed);
    }
    return spots;
  };

  /** @param {() => number} random */
  const lay = (random) => {
    const objects = layObjects(random);
    /** @type {Spot[]} */
    const spots = [];
    /** Whether no solid reaches into a type laid on a point. */
    const free = (
      /** @type {typeof SPOT_TYPES[number]} */ type,
      /** @type {Spot | typeof points[number]} */ p,
    ) =>
      (type.circles ?? []).every(([dx, dy, r]) =>
        objects.every(
          (o) =>
            toShape(shapeOf(o.type), p.x + dx - o.x, p.y + dy - o.y).far >= r &&
            spillOf(o).every((l) => Math.hypot(l.x - p.x - dx, l.y - p.y - dy) >= r + LOOP_RADIUS),
        ),
      );
    let open = shuffled(random, points);
    while (spots.length < Math.min(wanted, MAX_SPOTS - objects.length)) {
      // A kind drawn evenly, then one of its sizes; another of either when it fits nowhere.
      let placed = null;
      for (const type of drawn(random, FLAT)) {
        const point = open.find((p) => fits(type.type, p) && free(type, p));
        if (!point) continue;
        placed = { type: type.type, x: point.x, y: point.y };
        break;
      }
      if (!placed) break;
      const { x, y } = placed;
      spots.push(placed);
      open = open.filter((p) => Math.hypot(p.x - x, p.y - y) >= APART);
    }
    return cleanSpots([...objects, ...spots]);
  };

  const there = JSON.stringify(cleanSpots(track.spots));
  for (let n = 0; n < AGAIN; n++) {
    const spots = lay(mulberry32((seed + n) >>> 0));
    if (spots.length && JSON.stringify(spots) !== there) return { ...track, spots };
  }
  return track;
}
