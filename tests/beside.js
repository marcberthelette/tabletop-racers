// Where a pitcher may stand beside each piece: the builder refuses the road (issue 539).
import { dragSpot } from "../src/game/builder.js";

/**
 * For each piece but the start's, the first half tile next to its middle that takes a pitcher.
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
  return track.tiles.flatMap((t) => {
    for (const [dx, dy] of offsets) {
      const spot = { type: /** @type {const} */ ("cup"), x: t.x + 0.5 + dx, y: t.y + 0.5 + dy };
      const laid = dragSpot({ ...track, spots: [] }, "laps", spot, spot);
      if (laid.ok && laid.track.spots?.length) return [spot];
    }
    return [];
  });
}
