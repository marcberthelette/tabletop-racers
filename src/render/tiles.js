// A tile as a small SVG picture for the builder, drawn as the race draws it: the world's road with
// its raised edges, and a line where a race starts or ends. Unturned; the page turns it. Also gives
// the page the world's table colours.

import { boxOf } from "../game/code.js";
import { borders, isWide, sizeOf } from "../game/pieces.js";

/** The road's width, in tiles. */
export const LANE = 0.5;

/** @param {number} colour */
export const css = (colour) => `#${colour.toString(16).padStart(6, "0")}`;

/**
 * The roads of the five pieces of one cell; the bigger ones are drawn from their borders.
 * @type {Partial<Record<import("../game/track.js").TileType, string>>}
 */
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
 * The road of a piece bigger than a cell, in the track's coordinates: what is drawn as road is what
 * drives as road, both from the piece's borders.
 * @param {import("../game/track.js").Tile} tile @param {import("../game/worlds.js").World} world
 */
function widePaths(tile, world) {
  const { road, edge } = world.colours;
  const [left, right] = borders(tile);
  const path = (/** @type {{ x: number, y: number }[]} */ points) =>
    points.map((p, i) => `${i ? "L" : "M"}${+p.x.toFixed(3)} ${+p.y.toFixed(3)}`).join("");
  // Each border's raised edge is stroked first, and the road covers its inner half.
  const sides = [left, right]
    .map(
      (side) =>
        `<path d="${path(side)}" fill="none" stroke="${css(edge)}" stroke-width="${2 * world.track.edge}"/>`,
    )
    .join("");
  const line =
    tile.type === "wideStartFinish"
      ? `<path d="${path(startLine(tile))}" stroke="${css(world.colours.line)}" stroke-width=".06"/>`
      : "";
  return `${sides}<path d="${path([...left, ...[...right].reverse()])}Z" fill="${css(road)}"/>${line}`;
}

/**
 * The two ends of the start line of a wide start: across the whole road, at the middle of the piece.
 * @param {import("../game/track.js").Tile} tile
 */
function startLine(tile) {
  const { cols, rows } = sizeOf(tile);
  const [x, y] = [tile.x + cols / 2, tile.y + rows / 2];
  const [dx, dy] = tile.rotation % 180 === 0 ? [0.75, 0] : [0, 0.75];
  return [
    { x: x - dx, y: y - dy },
    { x: x + dx, y: y + dy },
  ];
}

/**
 * A piece unturned, in a box of its columns by rows.
 * @param {import("../game/track.js").TileType} type
 * @param {import("../game/worlds.js").World} world
 * @param {boolean} [flip] mirrored left to right
 */
export function tileSvg(type, world, flip = false) {
  const { cols, rows } = sizeOf({ type, rotation: 0 });
  const paths = isWide(type)
    ? widePaths({ x: 0, y: 0, type, rotation: 0, flip }, world)
    : tilePaths(type, world);
  return `<svg viewBox="0 0 ${cols} ${rows}" aria-hidden="true">${paths}</svg>`;
}

/**
 * A whole layout as one picture, cropped to its tiles (spec 19-01).
 * @param {import("../game/track.js").Track} track
 * @param {import("../game/worlds.js").World} world
 */
export function trackSvg(track, world) {
  const { x, y, cols, rows } = boxOf(track);
  const tiles = track.tiles.map((t) =>
    isWide(t.type)
      ? widePaths(t, world)
      : `<g transform="translate(${t.x} ${t.y}) rotate(${t.rotation} .5 .5)">${tilePaths(t.type, world)}</g>`,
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
