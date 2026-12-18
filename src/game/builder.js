// Editing a tile track. Pure: every edit returns a new track.
import { MAX_COLS, MAX_ROWS } from "./track.js?v=d7e8a44";

/** @typedef {import("./track.js?v=d7e8a44").Track} Track */
/** @typedef {import("./track.js?v=d7e8a44").Tile} Tile */
/** @typedef {import("./track.js?v=d7e8a44").TileType} TileType */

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
 * Which Save this is (spec 10-04): "new" for a track with no id yet, "rename" for a saved track
 * whose tiles and mode are as they were when it was opened or last saved, "changed" otherwise.
 * @param {{ id?: string, mode: "laps" | "aToB", track: Track }} opened the track as it was opened or last saved
 * @param {{ mode: "laps" | "aToB", track: Track }} now the track as it is now
 * @returns {"new" | "rename" | "changed"}
 */
export function saveCase(opened, now) {
  if (opened.id === undefined) return "new";
  return opened.mode === now.mode && sameTiles(opened.track, now.track) ? "rename" : "changed";
}

/** What makes two names the same: case and outer spaces do not count. @param {string} name */
export const nameKey = (name) => name.trim().toLowerCase();
