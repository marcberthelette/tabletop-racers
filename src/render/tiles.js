// A tile as a small SVG picture for the builder, drawn as the race draws it: the world's road with
// its raised edges, and a line where a race starts or ends. Unturned; the page turns it. Also gives
// the page the world's table colours.

import { boxOf } from "../game/code.js";

/** The road's width, in tiles. */
export const LANE = 0.5;

/** @param {number} colour */
export const css = (colour) => `#${colour.toString(16).padStart(6, "0")}`;

/** @type {Record<import("../game/track.js").TileType, string>} */
const ROADS = {
  straight: "M.5 0V1",
  curve: "M.5 1A.5 .5 0 0 1 1 .5",
  startFinish: "M.5 0V1",
  start: "M.5 0V.5",
  finish: "M.5 .5V1",
};

/**
 * A tile's road, unturned, in a 1 by 1 square.
 * @param {import("../game/track.js").TileType} type
 * @param {import("../game/worlds.js").World} world
 */
function tilePaths(type, world) {
  const { road, edge, line } = world.colours;
  const cap = type === "start" || type === "finish" ? "round" : "butt";
  const path = (/** @type {number} */ colour, /** @type {number} */ width) =>
    `<path d="${ROADS[type]}" fill="none" stroke="${css(colour)}" stroke-width="${width}" stroke-linecap="${cap}"/>`;
  const mark =
    type === "straight" || type === "curve"
      ? ""
      : `<path d="M.25 .5H.75" stroke="${css(line)}" stroke-width=".06"/>`;
  return `${path(edge, LANE + 2 * world.track.edge)}${path(road, LANE)}${mark}`;
}

/**
 * @param {import("../game/track.js").TileType} type
 * @param {import("../game/worlds.js").World} world
 */
export function tileSvg(type, world) {
  return `<svg viewBox="0 0 1 1" aria-hidden="true">${tilePaths(type, world)}</svg>`;
}

/**
 * A whole layout as one picture, cropped to its tiles (spec 19-01).
 * @param {import("../game/track.js").Track} track
 * @param {import("../game/worlds.js").World} world
 */
export function trackSvg(track, world) {
  const { x, y, cols, rows } = boxOf(track);
  const tiles = track.tiles.map(
    (t) =>
      `<g transform="translate(${t.x} ${t.y}) rotate(${t.rotation} .5 .5)">${tilePaths(t.type, world)}</g>`,
  );
  return `<svg viewBox="${x} ${y} ${cols} ${rows}" aria-hidden="true">${tiles.join("")}</svg>`;
}

/** Give the page the world's table, for the builder's grid, and its menu panel (spec 07-01). @param {import("../game/worlds.js").World} world */
export function useWorldColours(world) {
  const root = document.documentElement.style;
  root.setProperty("--table", css(world.colours.table));
  root.setProperty("--rim", css(world.colours.rim));
  const { panel } = world;
  const shadow = world.colours.shadow;
  const rgb = `${shadow >> 16} ${(shadow >> 8) & 0xff} ${shadow & 0xff}`;
  root.setProperty("--panel-bg", css(panel.background));
  root.setProperty("--panel-text", css(panel.text));
  root.setProperty("--panel-muted", css(panel.muted));
  root.setProperty("--panel-border", css(panel.border));
  root.setProperty("--panel-accent", css(panel.accent));
  root.setProperty("--panel-radius", `${panel.radius}px`);
  const { dx, dy, blur, alpha } = panel.shadow;
  root.setProperty("--panel-shadow", `${dx}px ${dy}px ${blur}px rgb(${rgb} / ${alpha})`);
  root.setProperty("--dim", `rgb(${rgb} / 30%)`);
  // The driving and pause buttons (spec 07-04).
  const b = world.buttons;
  const rgba = (/** @type {{ colour: number, alpha: number }} */ c) =>
    `rgb(${c.colour >> 16} ${(c.colour >> 8) & 0xff} ${c.colour & 0xff} / ${c.alpha * 100}%)`;
  root.setProperty("--btn-glass", rgba(b.glass));
  root.setProperty("--btn-rim", rgba(b.rim));
  root.setProperty("--btn-icon", css(b.icon));
  root.setProperty("--btn-icon-held", css(b.iconHeld));
  root.setProperty("--btn-held", rgba(b.heldFill));
  root.setProperty("--btn-brake", css(b.brake));
  root.setProperty("--btn-gas", css(b.gas));
  // The start lights (spec 07-08); a world without them leaves the page's red on dark.
  const lights = world.startLights;
  /** @type {[string, number | undefined][]} */
  const lightColours = [
    ["lit", lights?.lit],
    ["unlit", lights?.unlit],
    ["board", lights?.board],
    ["rim", lights?.rim],
  ];
  for (const [name, colour] of lightColours) {
    if (colour === undefined) root.removeProperty(`--lights-${name}`);
    else root.setProperty(`--lights-${name}`, css(colour));
  }
}
