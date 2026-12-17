// Editing a tile track, and the rules for track names. Pure: every edit returns a new track.
import { MAX_COLS, MAX_ROWS } from "./track.js?v=b2f76df";

/** @typedef {import("./track.js?v=b2f76df").Track} Track */
/** @typedef {import("./track.js?v=b2f76df").Tile} Tile */
/** @typedef {import("./track.js?v=b2f76df").TileType} TileType */

/** The longest name a track can have. */
export const NAME_LENGTH = 30;

/** @returns {Track} the whole grid, with no tiles */
export const emptyTrack = () => ({ cols: MAX_COLS, rows: MAX_ROWS, tiles: [] });

/** @param {Track} track @param {number} x @param {number} y */
export const tileAt = (track, x, y) => track.tiles.find((t) => t.x === x && t.y === y);

/** @param {Track} track @param {Tile[]} tiles @returns {Track} */
const withTiles = (track, tiles) => ({ cols: track.cols, rows: track.rows, tiles });

/**
 * Put a new tile, unturned, on a cell, replacing what was there.
 * @param {Track} track @param {number} x @param {number} y @param {TileType} type
 */
export function place(track, x, y, type) {
  return withTiles(track, [...remove(track, x, y).tiles, { x, y, type, rotation: 0 }]);
}

/** @param {Track} track @param {number} x @param {number} y */
export function remove(track, x, y) {
  return withTiles(
    track,
    track.tiles.filter((t) => t.x !== x || t.y !== y),
  );
}

/**
 * Turn the tile on a cell 90 degrees clockwise. An empty cell stays as it is.
 * @param {Track} track @param {number} x @param {number} y
 */
export function turn(track, x, y) {
  const tile = tileAt(track, x, y);
  if (!tile) return track;
  const rotation = /** @type {Tile["rotation"]} */ ((tile.rotation + 90) % 360);
  return withTiles(
    track,
    track.tiles.map((t) => (t === tile ? { ...t, rotation } : t)),
  );
}

/**
 * Move a placed tile, turned as it is, onto another cell, replacing what was there.
 * @param {Track} track @param {number} fromX @param {number} fromY @param {number} x @param {number} y
 */
export function move(track, fromX, fromY, x, y) {
  const tile = tileAt(track, fromX, fromY);
  if (!tile || (fromX === x && fromY === y)) return track;
  const rest = remove(remove(track, fromX, fromY), x, y).tiles;
  return withTiles(track, [...rest, { ...tile, x, y }]);
}

/** @param {Track} track */
const key = (track) =>
  [
    `${track.cols}x${track.rows}`,
    ...track.tiles.map((t) => `${t.x},${t.y},${t.type},${t.rotation}`).sort(),
  ].join(";");

/** The same grid and the same tiles, turned the same way, in any order. @param {Track} a @param {Track} b */
export const sameTiles = (a, b) => key(a) === key(b);

/**
 * A name without its outer spaces, or null when it is not 1 to 30 characters.
 * @param {string} name
 */
export function cleanName(name) {
  const clean = name.trim();
  return clean.length >= 1 && clean.length <= NAME_LENGTH ? clean : null;
}

/** What makes two names the same: case and outer spaces do not count. @param {string} name */
export const nameKey = (name) => name.trim().toLowerCase();

/**
 * The first free name for a copy: "Short loop copy", then "Short loop copy 2" and on.
 * @param {string} name
 * @param {string[]} taken name keys already used
 */
export function copyName(name, taken) {
  for (let n = 1; ; n++) {
    const suffix = n === 1 ? " copy" : ` copy ${n}`;
    const candidate = `${name.trim().slice(0, NAME_LENGTH - suffix.length)}${suffix}`;
    if (!taken.includes(nameKey(candidate))) return candidate;
  }
}
