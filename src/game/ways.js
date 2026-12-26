// Progress over a road that splits and joins again (spec 32-11): the waypoints of the two ways are
// counted apart, and the join counts once either way is passed. Shared by the race, the check of a
// run, the live standings and the computer cars. Pure.
import { nextWaypoint } from "./layers.js";

/**
 * @typedef {import("./track.js").Tile} Tile
 * @typedef {import("./track.js").Link} Link
 * @typedef {import("./track.js").Side} Side
 * @typedef {{ path: Tile[], links: Link[], sides: Side[] }} Ways
 * @typedef {{ next: number, sideNext: number }} Place `next` is the place in the main path of the
 *   next waypoint; `sideNext` the same on the side way, between a split and its join
 */

/** The side way a car waiting for `next` is between the split and join of. @param {Side[]} sides @param {number} next */
export const sideAt = (sides, next) => sides.find((s) => next > s.split && next <= s.join);

/**
 * Count what a car has done: the next waypoint of the main way, that of the side way, and the join
 * when the side way is passed. Null when nothing counts.
 * @param {Ways} ways @param {Place} at
 * @param {(tile: Tile, link: Link) => boolean} counts whether the car has done this piece
 * @param {Tile | null} [held] a cross whose pass counts no other while the car is on it
 * @returns {(Place & { way: 0 | 1, tile: Tile }) | null} `way` is that of the piece counted last
 */
export function countPieces({ path, links, sides }, at, counts, held = null) {
  const side = sideAt(sides, at.next);
  const done = (/** @type {number} */ i) => path[i] !== held && counts(path[i], links[i]);
  let { next, sideNext } = at;
  /** @type {{ way: 0 | 1, tile: Tile } | null} */
  let last = null;
  if (side && sideNext >= side.path.length && done(side.join)) {
    last = { way: 0, tile: path[side.join] };
    next = nextWaypoint(path, side.join);
  } else if (next < path.length && done(next)) {
    last = { way: 0, tile: path[next] };
    next = nextWaypoint(path, next);
  }
  if (side && sideNext < side.path.length) {
    const tile = side.path[sideNext];
    if (tile !== held && counts(tile, side.links[sideNext])) {
      last = { way: 1, tile };
      sideNext = nextWaypoint(side.path, sideNext);
    }
  }
  if (!last) return null;
  // Past a split, its side way starts from its first waypoint.
  const entered = sideAt(sides, next);
  if (entered && entered !== side) sideNext = nextWaypoint(entered.path, -1);
  return { next, sideNext, ...last };
}

/**
 * How far round the main way a car is, as a place in it: on a side way, its share of the way from
 * the split to the join, so the two compare.
 * @param {Side[]} sides @param {{ next: number, sideNext?: number }} at
 */
export function mainPlace(sides, { next, sideNext = 0 }) {
  const side = sideAt(sides, next);
  if (!side) return next;
  const share = sideNext / side.path.length;
  const from = side.split + 1;
  return Math.max(next, from + share * (side.join - from));
}

/**
 * The lap by every side way: the pieces in the order driven and the ends the road takes.
 * @param {Ways} ways
 */
export function sideRoute({ path, links, sides }) {
  const route = [...path];
  const taken = links.map((link) => ({ ...link }));
  // From the last, so that the places of those before stay.
  for (const side of [...sides].reverse()) {
    taken[side.split].out = side.out;
    taken[side.join].in = side.in;
    const between = side.join - side.split - 1;
    route.splice(side.split + 1, between, ...side.path);
    taken.splice(side.split + 1, between, ...side.links);
  }
  return { path: route, links: taken };
}

/**
 * The place in the side route of the piece a car taking the side ways is waiting for.
 * @param {Side[]} sides @param {Place} at
 */
export function sideRoutePlace(sides, { next, sideNext }) {
  const side = sideAt(sides, next);
  const main = side && sideNext < side.path.length ? side.split + 1 : (side?.join ?? next);
  const on = side && sideNext < side.path.length ? sideNext : 0;
  // Every split before shifts the places by how much longer its side way is.
  return sides
    .filter((s) => s.join <= main)
    .reduce((place, s) => place + s.path.length - (s.join - s.split - 1), main + on);
}
