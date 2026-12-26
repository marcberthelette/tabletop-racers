// The middle of the road, point by point: what computer cars steer by and the grid is laid along.
import { isBend, isWide, lane, spaced } from "./pieces.js";
import { linksOf } from "./track.js";

/** @typedef {{ x: number, y: number, tile: number, curve: boolean }} Point on the middle of the road */

/** The points of the road's middle a tile is cut into. */
export const CUTS = 10;

// Edge midpoints of a tile, north, east, south, west, from its top-left corner.
const MID = [
  [0.5, 0],
  [1, 0.5],
  [0.5, 1],
  [0, 0.5],
];

/**
 * The middle of the road from the start tile to the end, point by point.
 * @param {import("./track.js").Tile[]} path @param {import("./track.js").Mode} mode
 * @param {import("./track.js").Link[]} [links] the ends the road takes, given for a side way
 */
export function roadLine(path, mode, links = linksOf(path, mode)) {
  /** @type {Point[]} */
  const line = [];
  /** Where each piece's points start. @type {number[]} */
  const starts = [];
  path.forEach((tile, i) => {
    starts.push(line.length);
    const { in: into, out } = links[i];
    const curve = isBend(tile.type);
    if (isWide(tile.type) || tile.type === "jump") {
      for (const p of spaced(lane(tile, into, links[i].out), 1 / CUTS))
        line.push({ ...p, tile: i, curve });
      return;
    }
    const from = into ? MID[into.dir] : [0.5, 0.5];
    // Past the finish's middle the line goes straight on, so a car aims across it.
    const to = out ? MID[out.dir] : [1 - from[0], 1 - from[1]];
    for (let k = 0; k < CUTS; k++) {
      const t = k / CUTS;
      let u = from[0] + (to[0] - from[0]) * t;
      let v = from[1] + (to[1] - from[1]) * t;
      if (curve) {
        // A quarter circle round the corner between the two open edges.
        const cx = from[0] === 0.5 ? to[0] : from[0];
        const cy = from[1] === 0.5 ? to[1] : from[1];
        const a = Math.atan2(from[1] - cy, from[0] - cx);
        const b = Math.atan2(to[1] - cy, to[0] - cx);
        const angle = a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
        u = cx + Math.cos(angle) / 2;
        v = cy + Math.sin(angle) / 2;
      }
      line.push({ x: tile.x + u, y: tile.y + v, tile: i, curve });
    }
  });
  starts.push(line.length);
  return { line, starts };
}
