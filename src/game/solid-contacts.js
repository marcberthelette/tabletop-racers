// How one car meets the posts and walls of solids.js (spec 38-02). Pure rules.
import { BOUNCE, circles } from "./collision.js";
import { POST } from "./gate-shape.js";

/** How far past a wall's line a circle may be and still be taken back, in tiles. */
const THROUGH = 0.2;

/**
 * @typedef {import("./solids.js").Solid} Solid
 * @typedef {import("./solids.js").Wall} Wall
 * @typedef {import("./solids.js").Point} Point
 */

/**
 * Where a circle of a car overlaps a solid thing: how deep, and the way out.
 * @param {Solid} solid @param {Point} c the circle's middle @param {number} radius
 * @param {Point} from the car's middle before the step, which says which side of a wall it is on
 */
function overlap(solid, c, radius, from) {
  if (!("post" in solid)) {
    const { a, ux, uy, nx, ny, length } = solid;
    const t = (c.x - a.x) * ux + (c.y - a.y) * uy;
    const side = (from.x - a.x) * nx + (from.y - a.y) * ny >= 0 ? 1 : -1;
    const beyond = side * ((c.x - a.x) * nx + (c.y - a.y) * ny);
    if (t >= 0 && t <= length) {
      if (beyond >= radius || beyond <= -THROUGH) return null;
      return { deep: radius - beyond, nx: side * nx, ny: side * ny };
    }
  }
  const [p, reach] =
    "post" in solid ? [solid.post, radius + POST / 2] : [nearestEnd(solid, c), radius];
  const far = Math.hypot(c.x - p.x, c.y - p.y);
  if (far >= reach) return null;
  const [nx, ny] = far ? [(c.x - p.x) / far, (c.y - p.y) / far] : [1, 0];
  return { deep: reach - far, nx, ny };
}

/** @param {Wall} wall @param {Point} c */
const nearestEnd = ({ a, b }, c) =>
  Math.hypot(c.x - a.x, c.y - a.y) <= Math.hypot(c.x - b.x, c.y - b.y) ? a : b;

/**
 * The solid things as one car meets them. `hits` is asked after each move on the ground with where
 * the car was before it, and answers the knocks to give it. A car is not stopped by a thing it
 * already overlaps when first seen, nor by a raised end it left by, until no part of it touches.
 * `clear` forgets what it overlapped: a car back from the air or from a fall is first seen again.
 * @param {Solid[]} solids @param {{ length: number, width: number }} size the car's
 */
export function createSolidContacts(solids, size) {
  /** @type {Set<Solid>} */
  const inside = new Set();
  let fresh = true;
  return {
    clear() {
      fresh = true;
    },
    /** @param {import("./drive.js").DriveState} state @param {Point} from */
    hits(state, from) {
      /** @type {import("./collision.js").Push[]} */
      const knocks = [];
      let [x, y, vx, vy] = [state.x, state.y, state.vx, state.vy];
      for (const solid of solids) {
        let deepest = null;
        for (const c of circles({ x, y, heading: state.heading, ...size })) {
          const found = overlap(solid, c, size.width / 2, from);
          if (found && found.deep > (deepest?.deep ?? 0)) deepest = found;
        }
        // The raised end lets a car whose middle is on the ramp's side through.
        const through =
          !("post" in solid) &&
          solid.end &&
          (from.x - solid.a.x) * solid.nx + (from.y - solid.a.y) * solid.ny <= 0;
        if (!deepest) {
          inside.delete(solid);
          continue;
        }
        if (fresh || through) inside.add(solid);
        if (inside.has(solid)) continue;
        const { deep, nx, ny } = deepest;
        const bounce = Math.max(0, -(vx * nx + vy * ny)) * (1 + BOUNCE);
        knocks.push({ dx: nx * deep, dy: ny * deep, dvx: nx * bounce, dvy: ny * bounce });
        [x, y] = [x + nx * deep, y + ny * deep];
        [vx, vy] = [vx + nx * bounce, vy + ny * bounce];
      }
      fresh = false;
      return knocks;
    },
  };
}
