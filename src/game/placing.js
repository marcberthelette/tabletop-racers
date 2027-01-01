// Where a spot may not lie (specs 30-05 and 39-01, issue 539). Pure.
import { onRoad } from "./drive.js";
import { onLine } from "./objects.js";
import { centre, footprint, jumpParts, ports } from "./pieces.js";
import { shapeOf, spanOn, toShape } from "./shapes.js";
import { SPOT_TYPES, isObjectKind, spillOf } from "./spots.js";
import { isLine } from "./track.js";

/**
 * @typedef {import("./track.js").Track} Track
 * @typedef {import("./track.js").Tile} Tile
 * @typedef {{ x: number, y: number }} Point
 */

/** How far past the middle of a road an object may reach, in tiles, and what rounding may add. */
const PAST_MIDDLE = 0.05;
const ROUNDING = 1e-9;

/** The middle of each road through a piece. @param {Tile} tile @returns {Point[][]} */
function middles(tile) {
  if (tile.type === "cross") {
    return [centre({ ...tile, rotation: 0 }), centre({ ...tile, rotation: 90 })];
  }
  if (tile.type === "junction") {
    const [stem, , side] = ports(tile);
    return [centre(tile), centre(tile, stem, side)];
  }
  if (tile.type !== "jump") return [centre(tile)];
  // A jump's gap is not road: only what runs over its two ramps.
  const { gap } = jumpParts(tile);
  const list = centre(tile);
  const inGap = (/** @type {Point} */ p) =>
    p.x > gap.x && p.x < gap.x + 1 && p.y > gap.y && p.y < gap.y + 1;
  const first = list.findIndex(inGap);
  const last = list.findLastIndex(inGap);
  return first < 0 ? [list] : [list.slice(0, first), list.slice(last + 1)];
}

/** The road's middle as segments, worked out once for a track. @type {WeakMap<Track, [Point, Point][]>} */
const found = new WeakMap();

/** @param {Track} track */
function segments(track) {
  let list = found.get(track);
  if (!list) {
    list = track.tiles
      .flatMap(middles)
      .flatMap((line) => line.slice(1).map((p, i) => /** @type {[Point, Point]} */ ([line[i], p])));
    found.set(track, list);
  }
  return list;
}

/** Whether a shape at a point passes the middle of any road by more than it may. */
function overRoad(/** @type {Track} */ track, /** @type {import("./spots.js").Spot} */ spot) {
  const shape = shapeOf(spot.type);
  const short = -(PAST_MIDDLE + ROUNDING);
  return segments(track).some(([a, b]) => {
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (length === 0) return false;
    const [ux, uy] = [(b.x - a.x) / length, (b.y - a.y) / length];
    const span = spanOn(shape, spot, a, ux, uy, short);
    return span !== null && span[0] < length && span[1] > 0;
  });
}

/** Whether a shape at a point reaches into a start, finish or start/finish piece. */
function overLine(/** @type {Track} */ track, /** @type {import("./spots.js").Spot} */ spot) {
  const shape = shapeOf(spot.type);
  return track.tiles.some(
    (t) =>
      isLine(t.type) &&
      footprint(t).some((c) => {
        // The nearest point of the cell's square to the spot, seen from the shape.
        if ("r" in shape) {
          const x = Math.min(Math.max(spot.x, c.x), c.x + 1);
          const y = Math.min(Math.max(spot.y, c.y), c.y + 1);
          return toShape(shape, x - spot.x, y - spot.y).far < -ROUNDING;
        }
        return (
          Math.abs(spot.x - c.x - 0.5) < shape.hx + 0.5 - ROUNDING &&
          Math.abs(spot.y - c.y - 0.5) < shape.hy + 0.5 - ROUNDING
        );
      }),
  );
}

/**
 * Why a spot may not lie where it is, on a track that can be raced or not: its shape, or for cereal
 * its middle, reaches a start or finish piece (`line`), or it stands in the road (`road`): an object
 * past the middle of a road, a pitcher with its middle on one. A flat box's spill may not reach a
 * start or finish piece either, but may lie on the road. Else null.
 * @param {Track} track @param {import("./track.js").Mode} mode
 * @param {import("./spots.js").Spot} spot
 * @returns {"line" | "road" | null}
 */
export function spotBar(track, mode, spot) {
  const kind = SPOT_TYPES.find((t) => t.type === spot.type)?.kind;
  if (kind === "cereal") return onLine(track, mode, spot.x, spot.y) ? "line" : null;
  if (kind !== "cup" && !isObjectKind(kind)) return null;
  if (overLine(track, spot)) return "line";
  if (spillOf(spot).some((p) => onLine(track, mode, p.x, p.y))) return "line";
  if (kind === "cup") return onRoad(track, spot.x, spot.y) ? "road" : null;
  return overRoad(track, spot) ? "road" : null;
}
