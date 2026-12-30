// A tile as a small SVG picture for the builder, drawn as the race draws it: the world's road with
// its raised edges, and a line where a race starts or ends. Unturned; the page turns it. Also gives
// the page the world's table colours.

import { boxOf } from "../game/code.js";
import { TOY_CAR } from "../game/cars.js";
import { createObjects, edgeLoops } from "../game/objects.js";
import { borders, isWide, kerbs, sizeOf, spaced } from "../game/pieces.js";
import { isLine } from "../game/track.js";
import { SPOT_TYPES } from "../game/spots.js";
import { jumpShapes, roadShapes, spillsOf, thingShapes } from "./items.js";

/** The road's width, in tiles. */
export const LANE = 0.5;

/** @param {number} colour */
export const css = (colour) => `#${colour.toString(16).padStart(6, "0")}`;

/**
 * The roads of the pieces of one cell; the bigger ones are drawn from their borders.
 * @type {Partial<Record<import("../game/track.js").TileType, string>>}
 */
const ROADS = {
  straight: "M.5 0V1",
  curve: "M.5 1A.5 .5 0 0 1 1 .5",
  startFinish: "M.5 0V1",
  start: "M.5 0V.5",
  finish: "M.5 .5V1",
  // Both roads in one path: both edges lie under both roads (spec 32-08).
  cross: "M.5 0V1M0 .5H1",
  // A straight road with its side road, mirrored when flipped (spec 32-12).
  junction: "M.5 0V1M.5 1A.5 .5 0 0 1 1 .5",
};

/**
 * A tile's road, unturned, in a 1 by 1 square.
 * @param {import("../game/track.js").TileType} type
 * @param {import("../game/worlds.js").World} world
 * @param {boolean} [flip] mirrored, which shows on a junction
 */
function tilePaths(type, world, flip = false) {
  const { road, edge, line } = world.colours;
  const cap = type === "start" || type === "finish" ? "round" : "butt";
  const path = (/** @type {number} */ colour, /** @type {number} */ width) =>
    `<path d="${ROADS[type]}" fill="none" stroke="${css(colour)}" stroke-width="${width}" stroke-linecap="${cap}"/>`;
  const mark =
    type === "straight" || type === "curve" || type === "cross" || type === "junction"
      ? ""
      : `<path d="M.25 .5H.75" stroke="${css(line)}" stroke-width=".06"/>`;
  const paths = `${path(edge, LANE + 2 * world.track.edge)}${path(road, LANE)}${mark}`;
  return flip && type === "junction"
    ? `<g transform="translate(1 0) scale(-1 1)">${paths}</g>`
    : paths;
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

/** A jump's ramps, in the track's coordinates. @param {import("../game/track.js").Tile} tile @param {import("../game/worlds.js").World} world */
const jumpPaths = (tile, world) =>
  `<g class="jump">${jumpShapes(tile, world).map(shapeSvg).join("")}</g>`;

/**
 * A piece unturned, in a box of its columns by rows. `table` draws it as an open table has it
 * (spec 33-01), with no road: `"piece"` with its own cereal, `"grid"` without, where one layer
 * lays the cereal of the whole course.
 * @param {import("../game/track.js").TileType} type
 * @param {import("../game/worlds.js").World} world
 * @param {boolean} [flip] mirrored left to right
 * @param {"piece" | "grid" | null} [table]
 */
export function tileSvg(type, world, flip = false, table = null) {
  const { cols, rows } = sizeOf({ type, rotation: 0 });
  const unturned = { x: 0, y: 0, type, rotation: /** @type {const} */ (0), flip };
  const paths =
    type === "jump"
      ? jumpPaths(unturned, world)
      : table
        ? lineSvg(unturned, world)
        : isWide(type)
          ? widePaths(unturned, world)
          : tilePaths(type, world, flip);
  const cereal = table === "piece" ? loopsGroup({ cols, rows, tiles: [unturned] }) : "";
  return `<svg viewBox="0 0 ${cols} ${rows}" aria-hidden="true">${paths}${cereal}</svg>`;
}

/**
 * A piece as its palette button shows it: a jump is three cells long and unreadably small whole, so
 * its button shows the ramp of its last cell alone (#485).
 * @param {import("../game/track.js").TileType} type
 * @param {import("../game/worlds.js").World} world
 * @param {"piece" | "grid" | null} table
 */
export function paletteSvg(type, world, table) {
  const svg = tileSvg(type, world, false, table);
  // Clipped, or the other ramp would lie over the button above.
  return type === "jump"
    ? svg.replace(/viewBox="[^"]*"/, 'viewBox="0 2 1 1" style="overflow: hidden"')
    : svg;
}

/** How much larger than the race's a loop is drawn in the builder, to show in a 24 pixel cell. */
const LOOP_SHOWN = 2.4;

/** A loop's ring, larger. @param {import("./items.js").Shape} shape */
const larger = (shape) =>
  shape.kind === "ring"
    ? { ...shape, r: shape.r * LOOP_SHOWN, width: shape.width * LOOP_SHOWN }
    : shape;

/** The cereal along an open table's course. @param {import("../game/track.js").Track} track */
const loopsGroup = (track) =>
  group(
    "cereal",
    edgeLoops(track)
      .flatMap((loop) => thingShapes(loop))
      .map(larger),
  );

/**
 * The course of an open table as one layer over the builder's grid, its loops where the race puts
 * them.
 * @param {import("../game/track.js").Track} track
 */
export function courseLayerSvg(track) {
  return `<svg class="course" viewBox="0 0 ${track.cols} ${track.rows}" preserveAspectRatio="none" aria-hidden="true">${loopsGroup(track)}</svg>`;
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

/** One group of shapes, its class naming its item. */
const group = (/** @type {string} */ item, /** @type {import("./items.js").Shape[]} */ shapes) =>
  `<g class="item-${item}">${shapes.map(shapeSvg).join("")}</g>`;

/** @param {import("../game/track.js").Track} track */
const spillsGroup = (track) =>
  spillsOf(track)
    .map(({ item, shapes }) => group(item, shapes))
    .join("");

/** The speed boost pads. @param {import("../game/track.js").Track} track @param {import("../game/track.js").Mode} mode */
const padsGroup = (track, mode) =>
  roadShapes(track, mode)
    .map(({ item, shapes }) => group(item, shapes))
    .join("");

/**
 * The cups and heaps of the spots, without an open table's edges.
 * @param {import("../game/track.js").Track} track @param {import("../game/track.js").Mode} mode
 */
const thingsGroup = (track, mode) =>
  createObjects({ ...track, open: false }, mode, TOY_CAR)
    .objects()
    .map((t) => group(t.kind, thingShapes(t)))
    .join("");

/** A part of the table as its own picture, which cuts off what reaches past it. */
const clipped = (
  /** @type {import("../game/track.js").Track} */ track,
  /** @type {string} */ body,
) =>
  `<svg x="0" y="0" width="${track.cols}" height="${track.rows}" viewBox="0 0 ${track.cols} ${track.rows}">${body}</svg>`;

/**
 * The spots of a track as one layer over the whole table (spec 30-04), for the builder's grid.
 * @param {import("../game/track.js").Track} track
 */
export function spotsSvg(track) {
  return `<svg class="spots" viewBox="0 0 ${track.cols} ${track.rows}" preserveAspectRatio="none" aria-hidden="true">${spillsGroup(track)}${thingsGroup(track, "laps")}</svg>`;
}

/**
 * One spot alone, as a picture cropped to its circles.
 * @param {import("../game/spots.js").SpotName} type
 */
export function spotSvg(type) {
  const { circles } = /** @type {typeof SPOT_TYPES[number]} */ (
    SPOT_TYPES.find((t) => t.type === type)
  );
  const lows = [0, 1].map((i) => Math.min(...circles.map((c) => c[i] - c[2])));
  const sizes = [0, 1].map((i) => Math.max(...circles.map((c) => c[i] + c[2])) - lows[i]);
  const one = { cols: 1, rows: 1, tiles: [], spots: [{ type, x: 0, y: 0 }] };
  const view = [...lows, ...sizes].map((v) => +v.toFixed(3)).join(" ");
  return `<svg viewBox="${view}" aria-hidden="true">${spillsGroup(one)}${thingsGroup(one, "laps")}</svg>`;
}

/**
 * The speed boost pad on one piece of a track, as a picture of the cells it covers: its arrows point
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
  return `<svg class="items" viewBox="${tile.x} ${tile.y} ${cols} ${rows}" aria-hidden="true">${padsGroup(only, mode)}</svg>`;
}

/**
 * A kind of spot at its smallest, as on its palette button.
 * @param {import("../game/spots.js").SpotKind} kind
 */
export const itemIconSvg = (kind) =>
  spotSvg(
    /** @type {(typeof SPOT_TYPES)[number]} */ (SPOT_TYPES.find((t) => t.kind === kind)).type,
  );

/**
 * The line across a start or finish piece, "" on any other: drawn again above the spills.
 * @param {import("../game/track.js").Tile} tile @param {import("../game/worlds.js").World} world
 */
function lineSvg(tile, world) {
  if (!isLine(tile.type)) return "";
  const colour = css(world.colours.line);
  if (tile.type === "wideStartFinish") {
    const [a, b] = startLine(tile);
    return `<path class="start-line" d="M${a.x} ${a.y}L${b.x} ${b.y}" stroke="${colour}" stroke-width=".06"/>`;
  }
  return `<path class="start-line" transform="translate(${tile.x} ${tile.y}) rotate(${tile.rotation} .5 .5)" d="M.25 .5H.75" stroke="${colour}" stroke-width=".06"/>`;
}

/**
 * The course of an open table: two rows of small dots along the borders of every piece.
 * @param {import("../game/track.js").Track} track @param {import("../game/worlds.js").World} world
 */
function courseSvg(track, world) {
  const d = track.tiles
    .filter((t) => t.type !== "jump")
    .flatMap(kerbs)
    // A few points are enough to run the dots along a border.
    .map((side) => [...spaced(side, 0.15), side[side.length - 1]])
    .map((side) => `M${side.map((p) => `${+p.x.toFixed(2)} ${+p.y.toFixed(2)}`).join("L")}`)
    .join("");
  return `<path d="${d}" fill="none" stroke="${css(world.colours.edge)}" stroke-width=".08" stroke-linecap="round" stroke-dasharray="0 .25"/>`;
}

/**
 * The part of the table a picture shows: the pieces' cells, widened to every spot on the table.
 * @param {import("../game/track.js").Track} track
 */
function cropOf(track) {
  const box = boxOf(track);
  let [left, top, right, bottom] = [box.x, box.y, box.x + box.cols, box.y + box.rows];
  for (const spot of track.spots ?? []) {
    for (const [dx, dy, r] of SPOT_TYPES.find((t) => t.type === spot.type)?.circles ?? []) {
      left = Math.min(left, Math.max(0, spot.x + dx - r));
      top = Math.min(top, Math.max(0, spot.y + dy - r));
      right = Math.max(right, Math.min(track.cols, spot.x + dx + r));
      bottom = Math.max(bottom, Math.min(track.rows, spot.y + dy + r));
    }
  }
  return [left, top, right - left, bottom - top].map((v) => +v.toFixed(3)).join(" ");
}

/**
 * What a picture of a layout draws: its road or course, spots, lines and objects.
 * @param {import("../game/track.js").Track} track
 * @param {import("../game/worlds.js").World} world
 * @param {import("../game/track.js").Mode} mode which way it is raced, for its items
 */
function drawing(track, world, mode) {
  const open = track.open === true;
  // A jump's ramps are drawn on an open table too.
  const tiles = open
    ? [
        courseSvg(track, world),
        ...track.tiles.filter((t) => t.type === "jump").map((t) => jumpPaths(t, world)),
      ]
    : track.tiles.map((t) =>
        t.type === "jump"
          ? jumpPaths(t, world)
          : isWide(t.type)
            ? widePaths(t, world)
            : `<g transform="translate(${t.x} ${t.y}) rotate(${t.rotation} .5 .5)">${tilePaths(t.type, world, t.flip)}</g>`,
      );
  const spills = spillsGroup(track);
  const lines = open || spills ? track.tiles.map((t) => lineSvg(t, world)).join("") : "";
  const painted = spills ? clipped(track, spills) : "";
  return `${tiles.join("")}${painted}${lines}${padsGroup(track, mode)}${thingsGroup(track, mode)}`;
}

/**
 * A whole layout as one picture, cropped to its tiles and spots (specs 19-01 and 30-04).
 * @param {import("../game/track.js").Track} track
 * @param {import("../game/worlds.js").World} world
 * @param {import("../game/track.js").Mode} [mode]
 */
export function trackSvg(track, world, mode = "laps") {
  return `<svg viewBox="${cropOf(track)}" aria-hidden="true">${drawing(track, world, mode)}</svg>`;
}

/**
 * The whole table with whatever is on it, finished or not (spec 34-04).
 * @param {import("../game/track.js").Track} track
 * @param {import("../game/worlds.js").World} world
 * @param {import("../game/track.js").Mode} [mode]
 */
export function tableSvg(track, world, mode = "laps") {
  const { cols, rows } = track;
  const table = `<rect width="${cols}" height="${rows}" fill="${css(world.colours.table)}" stroke="${css(world.colours.rim)}" stroke-width=".25"/>`;
  return `<svg class="table" viewBox="0 0 ${cols} ${rows}" data-cols="${cols}" data-rows="${rows}" data-tiles="${track.tiles.length}" data-spots="${track.spots?.length ?? 0}" aria-hidden="true">${table}${drawing(track, world, mode)}</svg>`;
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
