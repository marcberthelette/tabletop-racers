// The solid shapes of the things on the table (spec 39-01): a circle, or a rectangle that lies
// across or down. In tiles, round the thing's point. Pure.
import { SPOT_TYPES } from "./spots.js";

/** @typedef {{ r: number } | { hx: number, hy: number }} Shape a radius, or half the width and depth */

const SHAPES = new Map(
  SPOT_TYPES.map((t) => [
    t.type,
    /** @type {Shape} */ (
      t.box ? { hx: t.box[0] / 2, hy: t.box[1] / 2 } : { r: t.circles?.[0][2] ?? 0 }
    ),
  ]),
);

/** The solid shape of a type of one circle or a box. @param {import("./spots.js").SpotName} type */
export const shapeOf = (type) => /** @type {Shape} */ (SHAPES.get(type));

/**
 * How far the shape reaches from its middle along a direction.
 * @param {Shape} shape @param {number} ux @param {number} uy a unit vector
 */
export const support = (shape, ux, uy) =>
  "r" in shape ? shape.r : Math.abs(ux) * shape.hx + Math.abs(uy) * shape.hy;

/**
 * How far a point is from the shape, below 0 inside it, and the way out from the shape to the point.
 * @param {Shape} shape @param {number} dx @param {number} dy the point from the shape's middle
 */
export function toShape(shape, dx, dy) {
  if ("r" in shape) {
    const far = Math.hypot(dx, dy);
    const [nx, ny] = far ? [dx / far, dy / far] : [1, 0];
    return { far: far - shape.r, nx, ny };
  }
  const x = Math.abs(dx) - shape.hx;
  const y = Math.abs(dy) - shape.hy;
  const [sx, sy] = [Math.sign(dx) || 1, Math.sign(dy) || 1];
  // Inside, the way out is through the nearest side.
  if (x <= 0 && y <= 0) {
    return x > y ? { far: x, nx: sx, ny: 0 } : { far: y, nx: 0, ny: sy };
  }
  const [ox, oy] = [Math.max(x, 0), Math.max(y, 0)];
  const far = Math.hypot(ox, oy);
  return { far, nx: (sx * ox) / far, ny: (sy * oy) / far };
}

/**
 * The room between the edges of two shapes, each standing at its point; 0 or less when they meet.
 * @param {Shape} a @param {{ x: number, y: number }} at @param {Shape} b
 * @param {{ x: number, y: number }} to
 */
export function between(a, at, b, to) {
  const [dx, dy] = [to.x - at.x, to.y - at.y];
  if ("r" in a) return toShape(b, -dx, -dy).far - a.r;
  if ("r" in b) return toShape(a, dx, dy).far - b.r;
  return toShape({ hx: a.hx + b.hx, hy: a.hy + b.hy }, dx, dy).far;
}

/**
 * The stretch of the line from `a`, `t` tiles along the unit way `(ux, uy)`, on which a car's middle
 * is closer than `margin` to the shape standing at `at`: its two values of `t`, or null. A box's
 * corners are taken square.
 * @param {Shape} shape @param {{ x: number, y: number }} at @param {{ x: number, y: number }} a
 * @param {number} ux @param {number} uy @param {number} margin
 * @returns {[number, number] | null}
 */
export function spanOn(shape, at, a, ux, uy, margin) {
  if ("r" in shape) {
    const reach = shape.r + margin;
    const along = (at.x - a.x) * ux + (at.y - a.y) * uy;
    const off = Math.abs((at.y - a.y) * ux - (at.x - a.x) * uy);
    if (off >= reach) return null;
    const wide = Math.sqrt(reach * reach - off * off);
    return [along - wide, along + wide];
  }
  let [from, to] = [-Infinity, Infinity];
  for (const [p, u, half] of [
    [a.x - at.x, ux, shape.hx + margin],
    [a.y - at.y, uy, shape.hy + margin],
  ]) {
    if (u === 0) {
      if (Math.abs(p) >= half) return null;
      continue;
    }
    const [one, two] = [(-half - p) / u, (half - p) / u];
    [from, to] = [Math.max(from, Math.min(one, two)), Math.min(to, Math.max(one, two))];
  }
  return from < to ? [from, to] : null;
}
