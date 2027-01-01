// Tiles and tracks as SVG pictures for the builder and the lists, from the same art files the race
// draws (spec 35-04). A tile's picture is unturned; the page turns it. Also gives the page the
// world's table colours.

import { boxOf } from "../game/code.js";
import { TOY_CAR } from "../game/cars.js";
import { GATE_SHAPE, LEAN, POST, gateShape } from "../game/gate-shape.js";
import { createObjects, edgeLoops } from "../game/objects.js";
import { kerbs, sizeOf, spaced } from "../game/pieces.js";
import { SPOT_TYPES, liveSpots, spillOf } from "../game/spots.js";
import { BREAKFAST } from "../game/worlds.js";
import { artNested, lineFile } from "./art.js";
import { padsOf, spillsOf, thingFile } from "./items.js";

/** @param {number} colour */
export const css = (colour) => `#${colour.toString(16).padStart(6, "0")}`;

/**
 * A piece's file, or its line's, placed where the piece lies: its view box centred on the cells the
 * piece covers, mirrored if it is flipped, then turned.
 * @param {import("../game/track.js").Tile} tile
 * @param {import("../game/worlds.js").World} world
 * @param {string} file
 * @param {string} kind its class: "piece", "jump" or "start-line"
 */
function placed(tile, world, file, kind) {
  const { cols, rows } = sizeOf(tile);
  const unturned = sizeOf({ type: tile.type, rotation: 0 });
  const transform = [
    `translate(${tile.x + cols / 2} ${tile.y + rows / 2})`,
    `rotate(${tile.rotation})`,
    ...(tile.flip ? ["scale(-1 1)"] : []),
    `translate(${-unturned.cols / 2} ${-unturned.rows / 2})`,
  ].join(" ");
  return `<g class="${kind}" data-file="${file}" transform="${transform}">${artNested(`worlds/${world.art}`, file)}</g>`;
}

/** The road of a piece; a jump's ramps have a class of their own. @param {import("../game/track.js").Tile} tile @param {import("../game/worlds.js").World} world */
const pieceSvg = (tile, world) =>
  placed(tile, world, `piece-${tile.type}`, tile.type === "jump" ? "jump" : "piece");

/**
 * The line across a start or finish piece, "" on any other.
 * @param {import("../game/track.js").Tile} tile @param {import("../game/worlds.js").World} world
 */
function lineSvg(tile, world) {
  const file = lineFile(tile.type);
  return file ? placed(tile, world, file, "start-line") : "";
}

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
  // A jump's ramps are drawn on an open table too.
  const paths =
    table && type !== "jump"
      ? lineSvg(unturned, world)
      : pieceSvg(unturned, world) + lineSvg(unturned, world);
  const cereal = table === "piece" ? loopsGroup({ cols, rows, tiles: [unturned] }, world) : "";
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

/**
 * An item's file with its view box's origin at its point.
 * @param {import("../game/worlds.js").World} world @param {string} file
 * @param {number} x @param {number} y @param {string} [then] turned or scaled about the point
 */
const itemSvg = (world, file, x, y, then = "") =>
  `<g data-file="${file}" transform="translate(${+x.toFixed(3)} ${+y.toFixed(3)})${then}">${artNested(`worlds/${world.art}`, file)}</g>`;

/** A group, its class naming its item. @param {string} item @param {string[]} parts */
const group = (item, parts) => `<g class="item-${item}">${parts.join("")}</g>`;

/** The cereal along an open table's course. @param {import("../game/track.js").Track} track @param {import("../game/worlds.js").World} world */
const loopsGroup = (track, world) =>
  group(
    "cereal",
    edgeLoops(track).map((l) => itemSvg(world, "loop", l.x, l.y, ` scale(${LOOP_SHOWN})`)),
  );

/**
 * The course of an open table as one layer over the builder's grid, its loops where the race puts
 * them.
 * @param {import("../game/track.js").Track} track @param {import("../game/worlds.js").World} world
 */
export function courseLayerSvg(track, world) {
  return `<svg class="course" viewBox="0 0 ${track.cols} ${track.rows}" preserveAspectRatio="none" aria-hidden="true">${loopsGroup(track, world)}</svg>`;
}

/** @param {import("../game/track.js").Track} track @param {import("../game/worlds.js").World} world */
const spillsGroup = (track, world) =>
  spillsOf(track)
    .map(({ item, file, x, y }) => group(item, [itemSvg(world, file, x, y)]))
    .join("");

/** The speed boost pads. @param {import("../game/track.js").Track} track @param {import("../game/track.js").Mode} mode @param {import("../game/worlds.js").World} world */
const padsGroup = (track, mode, world) =>
  padsOf(track, mode)
    .map(({ item, arrows }) =>
      group(
        item,
        arrows.map(({ file, x, y, heading }) =>
          itemSvg(world, file, x, y, ` rotate(${+((heading * 180) / Math.PI).toFixed(3)})`),
        ),
      ),
    )
    .join("");

/** A number's badge and an empty seam's mark, in tiles. */
const BADGE = { r: 0.24, text: 0.34, mark: 0.14, line: 0.05 };

/**
 * The builder's gates (spec 36-07), one layer over the whole grid: a gate with its number on each
 * gated seam, and an empty mark on every other seam that may have one.
 * @param {import("../game/builder.js").GateMark[]} marks
 * @param {import("../game/track.js").Track} track @param {import("../game/worlds.js").World} world
 */
export function gatesSvg(marks, track, world) {
  const folder = `worlds/${world.art}`;
  const colour = (world.gate ?? BREAKFAST.gate)?.other;
  const n = (/** @type {number} */ v) => +v.toFixed(3);
  /** @param {number[]} m @param {string} inner */
  const placed = (m, inner) => `<g transform="matrix(${m.map(n).join(" ")})">${inner}</g>`;
  const { post } = GATE_SHAPE;
  const gates = marks
    .filter((m) => m.number !== null)
    .map(({ line, place }) => {
      const { feet, bar } = gateShape(line);
      const posts = feet.map(
        (foot) =>
          placed([1, 0, 0, 1, foot.x, foot.y], artNested(folder, "gate-foot")) +
          placed(
            // The file's bottom edge stands on the foot, its top is the post's height up.
            [
              1,
              0,
              -LEAN.x * post,
              -LEAN.y * post,
              foot.x - POST / 2 + LEAN.x * post,
              foot.y + LEAN.y * post,
            ],
            artNested(folder, "gate-post"),
          ),
      );
      const banner = placed(
        [bar.across.x, bar.across.y, bar.down.x, bar.down.y, bar.x, bar.y],
        artNested(folder, "gate-bar", colour),
      );
      return `<g data-bar="${place}">${posts.join("")}${banner}</g>`;
    });
  // Over every gate, so no bar hides a number.
  const seams = marks.map(({ line, place, number }) => {
    const at = `data-place="${place}" data-gate="${number === null ? "off" : "on"}"`;
    const [x, y] = [n(line.x), n(line.y)];
    return number === null
      ? `<circle ${at} cx="${x}" cy="${y}" r="${BADGE.mark}" fill="#ffffff" fill-opacity="0.7" stroke="#1d2129" stroke-width="${BADGE.line}"/>`
      : `<g ${at}><circle cx="${x}" cy="${y}" r="${BADGE.r}" fill="#1d2129"/><text x="${x}" y="${y}" fill="#ffffff" font-size="${BADGE.text}" font-weight="700" text-anchor="middle" dominant-baseline="central">${number}</text></g>`;
  });
  return `<svg class="gates" viewBox="0 0 ${track.cols} ${track.rows}" preserveAspectRatio="none" aria-hidden="true">${gates.join("")}${seams.join("")}</svg>`;
}

/**
 * The cups and heaps of the spots, without an open table's edges.
 * @param {import("../game/track.js").Track} track @param {import("../game/track.js").Mode} mode
 * @param {import("../game/worlds.js").World} world @param {boolean} [loops] false for the things
 *   alone, without a heap's or a spill's loops
 */
const thingsGroup = (track, mode, world, loops = true) =>
  createObjects({ ...track, open: false }, mode, TOY_CAR)
    .objects()
    .filter((t) => loops || t.kind !== "cereal")
    .map((t) => group(t.kind, [itemSvg(world, thingFile(t), t.x, t.y)]))
    .join("");

/** A part of the table as its own picture, which cuts off what reaches past it. */
const clipped = (
  /** @type {import("../game/track.js").Track} */ track,
  /** @type {string} */ body,
) =>
  `<svg x="0" y="0" width="${track.cols}" height="${track.rows}" viewBox="0 0 ${track.cols} ${track.rows}">${body}</svg>`;

/**
 * The spots of a track as one layer over the whole table (spec 30-04), for the builder's grid.
 * @param {import("../game/track.js").Track} track @param {import("../game/worlds.js").World} world
 */
export function spotsSvg(track, world) {
  return `<svg class="spots" viewBox="0 0 ${track.cols} ${track.rows}" preserveAspectRatio="none" aria-hidden="true">${spillsGroup(track, world)}${thingsGroup(track, "laps", world)}</svg>`;
}

/** How far past its circles a honey or milk drawing may reach, in tiles. */
const SPILL_PAST = 0.25;
/** How far the pitcher's handle and spout reach past its body, in tiles: the edge of its art. */
const CUP_PAST = 0.25;

/** The boxes a spot type's shape is made of, `[left, top, right, bottom]` round its point. */
function boundsOf(/** @type {import("../game/spots.js").SpotName} */ type) {
  const { circles, box } = /** @type {typeof SPOT_TYPES[number]} */ (
    SPOT_TYPES.find((t) => t.type === type)
  );
  if (box) return [[-box[0] / 2, -box[1] / 2, box[0] / 2, box[1] / 2]];
  return (circles ?? []).map(([dx, dy, r]) => [dx - r, dy - r, dx + r, dy + r]);
}

/**
 * One spot alone, as a picture cropped to its shape.
 * @param {import("../game/spots.js").SpotName} type @param {import("../game/worlds.js").World} world
 */
export function spotSvg(type, world) {
  // Classic's honey and milk spill past their circles (spec 38-03).
  // The pitcher's handle and spout do too.
  const past = type === "cup" ? CUP_PAST : /^(honey|milk)-/.test(type) ? SPILL_PAST : 0;
  const bounds = boundsOf(type);
  const lows = [0, 1].map((i) => Math.min(...bounds.map((b) => b[i])) - past);
  const sizes = [0, 1].map((i) => Math.max(...bounds.map((b) => b[i + 2])) + past - lows[i]);
  const one = { cols: 1, rows: 1, tiles: [], spots: [{ type, x: 0, y: 0 }] };
  const view = [...lows, ...sizes].map((v) => +v.toFixed(3)).join(" ");
  // A flat box alone, without its spill; a heap is its loops.
  const loops = !/^flatbox-/.test(type);
  return `<svg viewBox="${view}" aria-hidden="true">${spillsGroup(one, world)}${thingsGroup(one, "laps", world, loops)}</svg>`;
}

/**
 * The speed boost pad on one piece of a track, as a picture of the cells it covers: its arrows point
 * the way the track is raced, so this is in the track's coordinates and is not turned by the page.
 * "" for a clean piece.
 * @param {import("../game/track.js").Track} track @param {import("../game/track.js").Mode} mode
 * @param {import("../game/track.js").Tile} tile @param {import("../game/worlds.js").World} world
 */
export function pieceItemsSvg(track, mode, tile, world) {
  if (!tile.item) return "";
  // The other pieces give the way the race runs; only this one keeps its item.
  const only = {
    ...track,
    tiles: track.tiles.map((t) => (t === tile ? t : { ...t, item: undefined })),
  };
  const { cols, rows } = sizeOf(tile);
  return `<svg class="items" viewBox="${tile.x} ${tile.y} ${cols} ${rows}" aria-hidden="true">${padsGroup(only, mode, world)}</svg>`;
}

/**
 * A kind of spot at its smallest, as on its palette button.
 * @param {import("../game/spots.js").SpotKind} kind @param {import("../game/worlds.js").World} world
 */
export const itemIconSvg = (kind, world) =>
  spotSvg(
    /** @type {(typeof SPOT_TYPES)[number]} */ (SPOT_TYPES.find((t) => t.kind === kind)).type,
    world,
  );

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
  for (const spot of liveSpots(track)) {
    // A flat box's spill is part of the picture (spec 39-08).
    const spill = spillOf(spot).map(({ x, y }) => [x - spot.x, y - spot.y, x - spot.x, y - spot.y]);
    for (const [low, high, far, deep] of [...boundsOf(spot.type), ...spill]) {
      left = Math.min(left, Math.max(0, spot.x + low));
      top = Math.min(top, Math.max(0, spot.y + high));
      right = Math.max(right, Math.min(track.cols, spot.x + far));
      bottom = Math.max(bottom, Math.min(track.rows, spot.y + deep));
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
        ...track.tiles.filter((t) => t.type === "jump").map((t) => pieceSvg(t, world)),
      ]
    : track.tiles.map((t) => pieceSvg(t, world));
  const spills = spillsGroup(track, world);
  const lines = track.tiles.map((t) => lineSvg(t, world)).join("");
  const painted = spills ? clipped(track, spills) : "";
  // An object may overhang the table: a picture cuts it at the edge (spec 39-03).
  const things = thingsGroup(track, mode, world);
  const stood = things ? clipped(track, things) : "";
  return `${tiles.join("")}${painted}${lines}${padsGroup(track, mode, world)}${stood}`;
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
