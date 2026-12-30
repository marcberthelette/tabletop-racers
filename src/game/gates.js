// Checkpoint gates (spec 36-01). A gate stands on the seam by which a place of the race order is
// entered. A place is an index into `waysOf(check).flat()`: the main way, then each side way. A tile
// flag says where: `gate`, and on a cross `gateAgain` for its second pass. With no flag that leaves
// every route with a gate, a track has the default set. Pure.
import { isWide, sizeOf } from "./pieces.js";
import { STEP, checkTrack, waysOf } from "./track.js";

/**
 * @typedef {import("./track.js").Track} Track
 * @typedef {import("./track.js").Tile} Tile
 * @typedef {import("./track.js").Mode} Mode
 * @typedef {Extract<import("./track.js").Check, { ok: true }>} Road
 * @typedef {{ x: number, y: number, dx: number, dy: number, half: number }} GateLine
 *   the middle of the seam, the unit race direction across it, and half the gate's width
 */

/** Pieces between two default gates. Never changes once shipped: phones and server must agree. */
export const GATE_EVERY = 4;
/** How far past the road's half width a gate reaches, in tiles. Never changes once shipped. */
export const GATE_MARGIN = 0.12;
/** The half width of a narrow road and of a wide one, in tiles. */
const HALF_NARROW = 0.25;
const HALF_WIDE = 0.75;

/**
 * Whether a gate may stand at this place: never at place 0, which is just before the line of a lap
 * and has no seam on A to B; never right before an A to B finish, unless there is no other seam.
 * @param {Road} road @param {Mode} mode @param {number} place
 */
export function mayHaveGate(road, mode, place) {
  const total = waysOf(road).reduce((sum, way) => sum + way.length, 0);
  if (!Number.isInteger(place) || place < 1 || place >= total) return false;
  const last = road.path.length - 1;
  return mode !== "aToB" || place !== last || road.path.length === 2;
}

/** The first place of each side way in the flat order. @param {Road} road */
function sideStarts(road) {
  let at = road.path.length;
  return road.sides.map((side) => {
    const first = at;
    at += side.path.length;
    return first;
  });
}

/**
 * Whether these places leave no route without a gate: one outside every split, or a split with one
 * on both its ways. The gate at a join belongs to the main way of its split.
 * @param {Road} road @param {Iterable<number>} places
 */
export function roadGated(road, places) {
  const set = new Set(places);
  const starts = sideStarts(road);
  const inSplit = (/** @type {number} */ i) => road.sides.some((s) => i > s.split && i <= s.join);
  for (let i = 0; i < road.path.length; i++) if (set.has(i) && !inSplit(i)) return true;
  return road.sides.some((side, n) => {
    const main = [...set].some((i) => i > side.split && i <= side.join);
    const other = side.path.some((_, k) => set.has(starts[n] + k));
    return main && other;
  });
}

/** The default set, ascending. @param {Road} road @param {Mode} mode @returns {number[]} */
export function defaultGates(road, mode) {
  const n = road.path.length;
  const set = new Set();
  for (let i = GATE_EVERY; i <= n - 3; i += GATE_EVERY) set.add(i);
  if (set.size === 0) set.add(Math.floor(n / 2));
  const starts = sideStarts(road);
  road.sides.forEach((side, k) => {
    set.add(starts[k] + Math.floor(side.path.length / 2));
    if (![...set].some((i) => i > side.split && i <= side.join)) {
      set.add(side.split + 1 + Math.floor((side.join - side.split - 1) / 2));
    }
  });
  return [...set].filter((i) => mayHaveGate(road, mode, i)).sort((a, b) => a - b);
}

/** The places the tiles' flags name, ascending. @param {Road} road @param {Mode} mode */
function flagged(road, mode) {
  const places = waysOf(road).flat();
  /** @type {Set<Tile>} the crosses already passed once */
  const passed = new Set();
  return places.flatMap((tile, i) => {
    const again = tile.type === "cross" && passed.has(tile);
    passed.add(tile);
    const on = (again ? tile.gateAgain : tile.gate) === true;
    return on && mayHaveGate(road, mode, i) ? [i] : [];
  });
}

/** The gates of a checked road. @param {Road} road @param {Mode} mode @returns {number[]} */
export function roadGates(road, mode) {
  const own = flagged(road, mode);
  return roadGated(road, own) ? own : defaultGates(road, mode);
}

/**
 * The places with a gate, ascending; null when the track cannot be raced.
 * @param {Track} track @param {Mode} mode @returns {number[] | null}
 */
export function gatesOf(track, mode) {
  const check = checkTrack(track, mode);
  return check.ok ? roadGates(check, mode) : null;
}

/**
 * Whether these places leave no route without a gate; false for a track that cannot be raced.
 * @param {Track} track @param {Mode} mode @param {Iterable<number>} places
 */
export function everyRouteGated(track, mode, places) {
  const check = checkTrack(track, mode);
  return check.ok && roadGated(check, places);
}

/**
 * A copy of the track with `gate` and `gateAgain` set for these places and nowhere else.
 * @param {Track} track @param {Road} road of this same track @param {Iterable<number>} places
 * @returns {Track}
 */
export function withGates(track, road, places) {
  const set = new Set(places);
  /** @type {Map<Tile, { gate?: true, gateAgain?: true }>} */
  const flags = new Map();
  /** @type {Set<Tile>} */
  const passed = new Set();
  waysOf(road)
    .flat()
    .forEach((tile, i) => {
      const again = tile.type === "cross" && passed.has(tile);
      passed.add(tile);
      if (set.has(i)) flags.set(tile, { ...flags.get(tile), [again ? "gateAgain" : "gate"]: true });
    });
  return {
    ...track,
    tiles: track.tiles.map((tile) => {
      const rest = { ...tile };
      delete rest.gate;
      delete rest.gateAgain;
      return { ...rest, ...flags.get(tile) };
    }),
  };
}

/** The line of the gate at a place of a checked road, or null. @param {Road} road @param {Mode} mode @param {number} place @returns {GateLine | null} */
export function roadGateLine(road, mode, place) {
  if (!mayHaveGate(road, mode, place)) return null;
  const links = [road.links, ...road.sides.map((s) => s.links)].flat();
  const into = links[place].in;
  if (!into) return null;
  const [sx, sy] = STEP[into.dir];
  const mean = (/** @type {"x" | "y"} */ axis) =>
    into.cells.reduce((sum, c) => sum + c[axis] + 0.5, 0) / into.cells.length;
  return {
    x: mean("x") + sx / 2,
    y: mean("y") + sy / 2,
    // The port faces out of the piece, so the race crosses the other way.
    dx: sx === 0 ? 0 : -sx,
    dy: sy === 0 ? 0 : -sy,
    half: (into.cells.length > 1 ? HALF_WIDE : HALF_NARROW) + GATE_MARGIN,
  };
}

/**
 * The line over which the finish banner stands (spec 36-06): the middle of the piece holding the
 * finish line, across the race direction, as wide as a gate there would be.
 * @param {Road} road @param {Mode} mode @returns {GateLine}
 */
export function finishLine(road, mode) {
  const last = road.path.length - 1;
  const piece = road.path[mode === "laps" ? 0 : last];
  const out = road.links[mode === "laps" ? 0 : last];
  const heading = mode === "laps" ? (out.out?.dir ?? 0) : ((out.in?.dir ?? 0) + 2) % 4;
  const [dx, dy] = STEP[heading];
  const { cols, rows } = sizeOf(piece);
  return {
    x: piece.x + cols / 2,
    y: piece.y + rows / 2,
    dx,
    dy,
    half: (isWide(piece.type) ? HALF_WIDE : HALF_NARROW) + GATE_MARGIN,
  };
}

/**
 * The line of the gate at a place; null where no gate can be or the track cannot be raced.
 * @param {Track} track @param {Mode} mode @param {number} place @returns {GateLine | null}
 */
export function gateLine(track, mode, place) {
  const check = checkTrack(track, mode);
  return check.ok ? roadGateLine(check, mode, place) : null;
}

/**
 * Whether the straight segment from `from` to `to` crosses the gate forwards: from behind its line
 * to on it or past it, at most `half + slack` from its middle where it meets the line.
 * @param {GateLine} line @param {{ x: number, y: number }} from @param {{ x: number, y: number }} to
 * @param {number} [slack]
 */
export function crossesGate(line, from, to, slack = 0) {
  const along = (/** @type {{ x: number, y: number }} */ p) =>
    (p.x - line.x) * line.dx + (p.y - line.y) * line.dy;
  const [before, after] = [along(from), along(to)];
  if (before >= 0 || after < 0) return false;
  const t = before / (before - after);
  const x = from.x + (to.x - from.x) * t - line.x;
  const y = from.y + (to.y - from.y) * t - line.y;
  return Math.abs(x * line.dy - y * line.dx) <= line.half + slack;
}

/**
 * How a lap is raced (spec 36-02): the gates in race order, cut into segments. A segment is one gate
 * outside every split, or a split with its gates on the main way and on the side way, counted apart.
 * @typedef {{ at: number, main: number[], side: number[] | null }} Segment
 * @typedef {{ road: Road, gates: number[], lines: Map<number, GateLine>, segments: Segment[] }} Course
 * @typedef {{ seg: number, a: number, b: number }} Passed the segment reached, and how many of its
 *   main and side gates have counted
 */

/** @type {WeakMap<Track, Map<Mode, Course>>} worked out once per track */
const courses = new WeakMap();

/** @param {Road} road @param {Mode} mode @returns {Course} */
export function courseOfRoad(road, mode) {
  const gates = roadGates(road, mode);
  const starts = sideStarts(road);
  const inSplit = (/** @type {number} */ i) => road.sides.find((s) => i > s.split && i <= s.join);
  /** @type {Segment[]} */
  const segments = gates
    .filter((p) => p < road.path.length && !inSplit(p))
    .map((p) => ({ at: p, main: [p], side: null }));
  road.sides.forEach((side, n) => {
    const main = gates.filter((p) => p > side.split && p <= side.join);
    const other = gates.filter((p) => p >= starts[n] && p < starts[n] + side.path.length);
    if (main.length || other.length) segments.push({ at: side.split + 1, main, side: other });
  });
  segments.sort((a, b) => a.at - b.at);
  const lines = new Map(
    gates.map((p) => [p, /** @type {GateLine} */ (roadGateLine(road, mode, p))]),
  );
  return { road, gates, lines, segments };
}

/** The course of a track that can be raced. @param {Track} track @param {Mode} mode @returns {Course} */
export function courseOf(track, mode) {
  let byMode = courses.get(track);
  if (!byMode) courses.set(track, (byMode = new Map()));
  let course = byMode.get(mode);
  if (!course) {
    const check = checkTrack(track, mode);
    if (!check.ok) throw new Error("This track cannot be raced");
    byMode.set(mode, (course = courseOfRoad(check, mode)));
  }
  return course;
}

/** A split with a way that has no gate asks for nothing. @param {Segment} s */
const optional = (s) => s.side !== null && (s.main.length === 0 || s.side.length === 0);

/** @returns {Passed} */
export const nothingPassed = () => ({ seg: 0, a: 0, b: 0 });

/**
 * The places waited for, and whether the line would count: every segment left asks for nothing.
 * @param {Course} course @param {Passed} passed
 */
export function waiting({ segments }, { seg, a, b }) {
  /** @type {number[]} */
  const places = [];
  for (let j = seg; j < segments.length; j++) {
    const s = segments[j];
    const [i, k] = j === seg ? [a, b] : [0, 0];
    if (i < s.main.length) places.push(s.main[i]);
    if (s.side && k < s.side.length) places.push(s.side[k]);
    if (!optional(s)) return { places, finish: false };
  }
  return { places, finish: true };
}

/**
 * What has been passed after the gate at `place`; null when it is not waited for.
 * @param {Course} course @param {Passed} passed @param {number} place @returns {Passed | null}
 */
export function passGate({ segments }, { seg, a, b }, place) {
  for (let j = seg; j < segments.length; j++) {
    const s = segments[j];
    let [i, k] = j === seg ? [a, b] : [0, 0];
    if (s.main[i] === place) i += 1;
    else if (s.side?.[k] === place) k += 1;
    else if (optional(s)) continue;
    else return null;
    const whole =
      (s.main.length > 0 && i === s.main.length) ||
      (s.side !== null && s.side.length > 0 && k === s.side.length);
    return whole ? { seg: j + 1, a: 0, b: 0 } : { seg: j, a: i, b: k };
  }
  return null;
}

/**
 * The next gate on each way, as places in that way (spec 36-02): `next` in the main path, its length
 * when none is left; `sideNext` in the side way of the split reached, 0 when not at one.
 * @param {Course} course @param {Passed} passed
 */
export function gatePlaces({ road, segments }, { seg, a, b }) {
  let next = road.path.length;
  for (let j = seg; j < segments.length; j++) {
    const main = segments[j].main[j === seg ? a : 0];
    if (main !== undefined) {
      next = main;
      break;
    }
  }
  const at = segments[seg];
  if (!at?.side) return { next, sideNext: 0 };
  const n = road.sides.findIndex((s) => s.split + 1 === at.at);
  const gate = at.side[b];
  const { length } = road.sides[n].path;
  return { next, sideNext: gate === undefined ? length : gate - sideStarts(road)[n] };
}

/**
 * The piece at a place: its way (a side way's index, or null), its index there, and how far round
 * the main way it is, a side way's piece by its share of the way from the split to the join.
 * @param {Road} road @param {number} place
 */
export function pieceAt(road, place) {
  if (place < road.path.length) return { side: null, index: place, along: place };
  const starts = sideStarts(road);
  const side = starts.findLastIndex((first) => place >= first);
  const index = place - starts[side];
  const { split, join, path } = road.sides[side];
  return { side, index, along: split + ((index + 1) * (join - split)) / (path.length + 1) };
}
