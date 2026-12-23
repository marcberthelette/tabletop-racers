// The start grid (spec 23-05): eight places behind the line on a lap track, in two staggered
// columns along the middle of the road. Pure rules.
import { roadLine } from "./road.js";

export const GRID_PLACES = 8;
/** From one place to the next along the road, and each column's distance from its middle, in tiles. */
const GAP = 0.2;
const SIDE = 0.1;

/**
 * Where place 0 (front) to 7 stands, facing along the road.
 * @param {{ x: number, y: number }[]} path the track's tiles in race order, from the start tile
 * @param {number} place
 * @returns {{ x: number, y: number, heading: number }}
 */
export function gridPose(path, place) {
  if (!Number.isInteger(place) || place < 0 || place >= GRID_PLACES) {
    throw new Error(`Grid places are 0 to ${GRID_PLACES - 1}`);
  }
  const { line, starts } = roadLine(/** @type {import("./track.js").Tile[]} */ (path), "laps");
  // The line is across the middle of the start tile: walk back from there, round the loop.
  let i = Math.round((starts[0] + starts[1]) / 2);
  let left = place * GAP;
  for (;;) {
    const at = line[i];
    const back = line[(i - 1 + line.length) % line.length];
    const length = Math.hypot(at.x - back.x, at.y - back.y);
    if (left > length) {
      left -= length;
      i = (i - 1 + line.length) % line.length;
      continue;
    }
    // Ahead is the way from the point behind; on the line itself, the way to the point after.
    const next = line[(i + 1) % line.length];
    const [from, to] = left === 0 ? [at, next] : [back, at];
    const step = Math.hypot(to.x - from.x, to.y - from.y);
    const [fx, fy] = [(to.x - from.x) / step, (to.y - from.y) / step];
    const t = length ? left / length : 0;
    const side = place % 2 ? SIDE : -SIDE;
    return {
      x: at.x + (back.x - at.x) * t - fy * side,
      y: at.y + (back.y - at.y) * t + fx * side,
      heading: Math.atan2(fx, -fy),
    };
  }
}
