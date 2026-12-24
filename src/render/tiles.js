// A tile as a small SVG picture for the builder, drawn as the race draws it: the world's road with
// its raised edges, and a line where a race starts or ends. Unturned; the page turns it. Also gives
// the page the world's table colours.

import { boxOf } from "../game/code.js";
import { TOY_CAR } from "../game/cars.js";
import { createObjects } from "../game/objects.js";
import { borders, isWide, sizeOf } from "../game/pieces.js";
import {
  boostShapes,
  cupShapes,
  loopShapes,
  roadShapes,
  spillShapes,
  thingShapes,
} from "./items.js";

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

/** @param {import("./items.js").Shape} s */
function shapeSvg(s) {
  const n = (/** @type {number} */ v) => +v.toFixed(3);
  const colour = css(s.colour);
  if (s.kind === "area") {
    return `<path d="M${s.points.map((p) => `${n(p.x)} ${n(p.y)}`).join("L")}Z" fill="${colour}" opacity="${s.alpha}"/>`;
  }
  if (s.kind === "line") {
    return `<path d="M${s.points.map((p) => `${n(p.x)} ${n(p.y)}`).join("L")}" fill="none" stroke="${colour}" stroke-width="${s.width}" stroke-linecap="round" opacity="${s.alpha}"/>`;
  }
  const fill =
    s.kind === "dot"
      ? `fill="${colour}"`
      : `fill="none" stroke="${colour}" stroke-width="${s.width}"`;
  return `<circle cx="${n(s.x)}" cy="${n(s.y)}" r="${n(s.r)}" ${fill} opacity="${s.alpha}"/>`;
}

/**
 * The items of a track as SVG in the track's coordinates: the spills and speed boosts, then the
 * cups and cereal.
 * Each group's class names its item.
 * @param {import("../game/track.js").Track} track @param {import("../game/track.js").Mode} mode
 */
export function itemsSvg(track, mode) {
  const painted = roadShapes(track, mode).map(
    ({ item, shapes }) => `<g class="item-${item}">${shapes.map(shapeSvg).join("")}</g>`,
  );
  const things = createObjects(track, mode, TOY_CAR)
    .objects()
    .map((t) => `<g class="item-${t.kind}">${thingShapes(t).map(shapeSvg).join("")}</g>`);
  return [...painted, ...things].join("");
}

/**
 * The items of one piece of a track, as a picture of the cells it covers: cups sit left or right of
 * the way the track is raced, so this is in the track's coordinates and is not turned by the page.
 * "" for a clean piece.
 * @param {import("../game/track.js").Track} track @param {import("../game/track.js").Mode} mode
 * @param {import("../game/track.js").Tile} tile
 */
export function pieceItemsSvg(track, mode, tile) {
  if (!tile.item) return "";
  // The other pieces give the way the race runs; only this one keeps its item.
  const only = {
    ...track,
    tiles: track.tiles.map((t) => (t === tile ? t : { ...t, item: undefined })),
  };
  const { cols, rows } = sizeOf(tile);
  return `<svg class="items" viewBox="${tile.x} ${tile.y} ${cols} ${rows}" aria-hidden="true">${itemsSvg(only, mode)}</svg>`;
}

/** The viewBox round each item's picture on its palette button, and where its shapes sit. */
const ICONS = {
  cup: { view: "0.34 0.34 0.32 0.32", shapes: () => cupShapes(0.5, 0.5) },
  cereal: {
    view: "0.38 0.38 0.26 0.26",
    shapes: () => [...loopShapes(0.46, 0.46), ...loopShapes(0.56, 0.48), ...loopShapes(0.49, 0.56)],
  },
};

/**
 * One item as a palette picture (spec 27-06): a spill or speed boost on a straight, or the cup or
 * cereal alone.
 * @param {Exclude<import("../game/items.js").Item, "cupLeft" | "cupRight"> | "cup"} pick
 * @param {import("../game/worlds.js").World} world
 */
export function itemIconSvg(pick, world) {
  if (pick === "cup" || pick === "cereal") {
    const { view, shapes } = ICONS[pick];
    return `<svg viewBox="${view}" aria-hidden="true">${shapes().map(shapeSvg).join("")}</svg>`;
  }
  const piece = /** @type {const} */ ({ x: 0, y: 0, type: "straight", rotation: 0, item: pick });
  const painted = pick === "boost" ? boostShapes(piece, null) : spillShapes(piece);
  return `<svg viewBox="0 0 1 1" aria-hidden="true">${tilePaths("straight", world)}${painted.map(shapeSvg).join("")}</svg>`;
}

/**
 * A whole layout as one picture, cropped to its tiles (spec 19-01).
 * @param {import("../game/track.js").Track} track
 * @param {import("../game/worlds.js").World} world
 * @param {import("../game/track.js").Mode} [mode] which way it is raced, for its items
 */
export function trackSvg(track, world, mode = "laps") {
  const { x, y, cols, rows } = boxOf(track);
  const tiles = track.tiles.map((t) =>
    isWide(t.type)
      ? widePaths(t, world)
      : `<g transform="translate(${t.x} ${t.y}) rotate(${t.rotation} .5 .5)">${tilePaths(t.type, world)}</g>`,
  );
  return `<svg viewBox="${x} ${y} ${cols} ${rows}" aria-hidden="true">${tiles.join("")}${itemsSvg(track, mode)}</svg>`;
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
