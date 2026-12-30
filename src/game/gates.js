// Checkpoint gates (spec 36-01). A gate stands on the seam by which a place of the race order is
// entered. A place is an index into `waysOf(check).flat()`: the main way, then each side way. A tile
// flag says where: `gate`, and on a cross `gateAgain` for its second pass. With no flag that leaves
// every route with a gate, a track has the default set. Pure.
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
