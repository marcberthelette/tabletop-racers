// A tile as a small SVG picture for the builder, drawn as the race draws it: a lane half a tile
// wide, and a white line where a race starts or ends. Unturned; the page turns it.
import { LINE, ROAD, css } from "./colours.js";

/** The road's width, in tiles. */
export const LANE = 0.5;

/** @type {Record<import("../game/track.js").TileType, string>} */
const ROADS = {
  straight: "M.5 0V1",
  curve: "M.5 1A.5 .5 0 0 1 1 .5",
  startFinish: "M.5 0V1",
  start: "M.5 0V.5",
  finish: "M.5 .5V1",
};

/** @param {import("../game/track.js").TileType} type */
export function tileSvg(type) {
  const cap = type === "start" || type === "finish" ? "round" : "butt";
  const line =
    type === "straight" || type === "curve"
      ? ""
      : `<path d="M.25 .5H.75" stroke="${css(LINE)}" stroke-width=".06"/>`;
  return (
    `<svg viewBox="0 0 1 1" aria-hidden="true"><path d="${ROADS[type]}" fill="none" ` +
    `stroke="${css(ROAD)}" stroke-width="${LANE}" stroke-linecap="${cap}"/>${line}</svg>`
  );
}
