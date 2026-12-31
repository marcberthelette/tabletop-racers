// Where a pitcher may stand beside each piece: the builder refuses the road (issue 539).
import { dragSpot } from "../src/game/builder.js";
import { TOY_CAR } from "../src/game/cars.js";
import { CUP_RADIUS } from "../src/game/objects.js";

/**
 * For each piece but the start's, the first half tile next to its middle that takes a pitcher and
 * leaves a car room past those already there: two facing each other may close a road (spec 39-01).
 * @param {import("../src/game/track.js").Track} track
 * @returns {{ type: "cup", x: number, y: number }[]}
 */
export function pitchersBeside(track) {
  const offsets = [
    [0.5, 0],
    [-0.5, 0],
    [0, 0.5],
    [0, -0.5],
    [0.5, 0.5],
    [-0.5, -0.5],
  ];
  /** @type {{ type: "cup", x: number, y: number }[]} */
  const found = [];
  const apart = 2 * CUP_RADIUS + TOY_CAR.width;
  for (const t of track.tiles) {
    for (const [dx, dy] of offsets) {
      const spot = { type: /** @type {const} */ ("cup"), x: t.x + 0.5 + dx, y: t.y + 0.5 + dy };
      if (found.some((o) => Math.hypot(o.x - spot.x, o.y - spot.y) < apart)) continue;
      const laid = dragSpot({ ...track, spots: [] }, "laps", spot, spot);
      if (laid.ok && laid.track.spots?.length) {
        found.push(spot);
        break;
      }
    }
  }
  return found;
}
