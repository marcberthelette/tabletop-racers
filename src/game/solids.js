// The solid things that stand with the road (spec 38-02): the posts of every gate and of the finish
// line, and the walls of each jump ramp. A car bounces off them as off a pitcher. Pure rules.
import { POST, gateShape } from "./gate-shape.js";
import { finishLine, roadGateLine, roadGates } from "./gates.js";
import { solidSpots } from "./objects.js";
import { RAMP_HALF, jumpParts } from "./pieces.js";
import { spanOn, support } from "./shapes.js";

/**
 * @typedef {{ x: number, y: number }} Point
 * @typedef {{ post: Point }} Post
 * @typedef {{ a: Point, b: Point, ux: number, uy: number, nx: number, ny: number, length: number,
 *   end: boolean }} Wall from `a` to `b`, with its unit way and normal; a ramp's raised `end`
 *   stops only a car whose middle is on the side its normal points to
 * @typedef {Post | Wall} Solid
 * @typedef {Point & { free: number }} Limit a passage a computer car keeps to: how far from its
 *   middle the car's middle may be
 * @typedef {{ solids: Solid[], limits: Limit[] }} Solids
 */

/** @param {Point} a @param {Point} b @param {Point} normal @param {boolean} [end] @returns {Wall} */
function wall(a, b, normal, end = false) {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const [ux, uy] = [(b.x - a.x) / length, (b.y - a.y) / length];
  return { a, b, ux, uy, nx: normal.x, ny: normal.y, length, end };
}

/** Whether the stretches leave none of `from` to `to` uncovered. @param {number[][]} blocked */
function covered(blocked, /** @type {number} */ from, /** @type {number} */ to) {
  let at = from;
  for (const [low, high] of blocked.sort((p, q) => p[0] - q[0])) {
    if (low > at) break;
    at = Math.max(at, high);
  }
  return at >= to;
}

/**
 * The posts and walls of a checked track raced this way, by cars this wide. Where pitchers and
 * objects leave no room between a gate's posts, neither is solid; where one leaves none on a ramp,
 * its sides are not.
 * @param {import("./track.js").Track} track @param {import("./track.js").Mode} mode
 * @param {Extract<import("./track.js").Check, { ok: true }>} check @param {number} width
 * @returns {Solids}
 */
export function solidsOf(track, mode, check, width) {
  const standing = solidSpots(track, mode);
  const half = width / 2;
  /** @type {Solid[]} */
  const solids = [];
  /** @type {Limit[]} */
  const limits = [];

  const lines = [
    ...roadGates(check, mode).flatMap((place) => roadGateLine(check, mode, place) ?? []),
    finishLine(check, mode),
  ];
  for (const line of lines) {
    const [a, b] = gateShape(line).feet;
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const [ux, uy] = [(b.x - a.x) / length, (b.y - a.y) / length];
    const blocked = standing.flatMap((o) => {
      const span = spanOn(o.shape, o, a, ux, uy, half);
      return span ? [span] : [];
    });
    const near = POST / 2 + half;
    if (covered(blocked, near, length - near)) continue;
    for (const post of [a, b]) {
      const held = solids.some(
        (s) => "post" in s && Math.hypot(s.post.x - post.x, s.post.y - post.y) < 1e-6,
      );
      if (!held) solids.push({ post });
    }
    limits.push({ x: line.x, y: line.y, free: length / 2 - near });
  }

  for (const tile of track.tiles) {
    if (tile.type !== "jump") continue;
    const { ramps, gap } = jumpParts(tile);
    for (const ramp of ramps) {
      const middle = { x: ramp.x + 0.5, y: ramp.y + 0.5 };
      // The way to the raised end, and across the ramp.
      const d = { x: gap.x - ramp.x, y: gap.y - ramp.y };
      const p = { x: -d.y, y: d.x };
      const at = (/** @type {number} */ along, /** @type {number} */ across) => ({
        x: middle.x + d.x * along + p.x * across,
        y: middle.y + d.y * along + p.y * across,
      });
      solids.push(wall(at(0.5, -RAMP_HALF), at(0.5, RAMP_HALF), d, true));
      const blocked = standing.flatMap((o) => {
        const along = (o.x - middle.x) * d.x + (o.y - middle.y) * d.y;
        const across = (o.x - middle.x) * p.x + (o.y - middle.y) * p.y;
        const deep = support(o.shape, d.x, d.y) + half;
        const wide = support(o.shape, p.x, p.y) + half;
        return Math.abs(along) < 0.5 + deep ? [[across - wide, across + wide]] : [];
      });
      const free = RAMP_HALF - half;
      if (covered(blocked, -free, free)) continue;
      for (const side of [-RAMP_HALF, RAMP_HALF]) {
        solids.push(wall(at(-0.5, side), at(0.5, side), p));
      }
      limits.push({ ...middle, free });
    }
  }
  return { solids, limits };
}
