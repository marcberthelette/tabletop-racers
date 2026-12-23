// Editing a tile track. Pure: every edit returns a new track.
import { isWaypoint } from "./layers.js";
import { MAX_COLS, MAX_ROWS } from "./track.js";

/** @typedef {import("./track.js").Track} Track */
/** @typedef {import("./track.js").Tile} Tile */
/** @typedef {import("./track.js").TileType} TileType */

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

/**
 * The same tiles and the same choice of waypoints: whether the player has changed anything (spec
 * 21-08).
 * @param {Track} a @param {Track} b
 */
export const sameEdit = (a, b) => {
  /** @param {Track} track */
  const skipped = (track) =>
    track.tiles
      .filter((t) => !isWaypoint(t))
      .map((t) => `${t.x},${t.y}`)
      .sort()
      .join(";");
  return sameTiles(a, b) && skipped(a) === skipped(b);
};

/**
 * Change whether the tile on a cell is a waypoint. The start/finish, start and finish pieces
 * always are, and a lap keeps one more.
 * @param {Track} track @param {"laps" | "aToB"} mode @param {number} x @param {number} y
 * @returns {{ ok: true, track: Track } | { ok: false, reason: "empty" | "locked" | "last" }}
 */
export function toggleWaypoint(track, mode, x, y) {
  const tile = tileAt(track, x, y);
  if (!tile) return { ok: false, reason: "empty" };
  if (tile.type !== "straight" && tile.type !== "curve") return { ok: false, reason: "locked" };
  const { skip, ...kept } = tile;
  const next = skip ? kept : { ...kept, skip: true };
  const tiles = track.tiles.map((t) => (t === tile ? next : t));
  const passed = tiles.filter((t) => t.type !== "startFinish" && isWaypoint(t));
  if (mode === "laps" && passed.length === 0) return { ok: false, reason: "last" };
  return { ok: true, track: withTiles(track, tiles) };
}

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

/** The track the builder opens on: a saved one by its id, a built-in one by its code. @typedef {{ id: string } | { code: string }} BuiltRef */

/** A stored reference, or null when it is neither. @param {any} data @returns {BuiltRef | null} */
export function readBuilt(data) {
  if (typeof data?.id === "string" && data.id) return { id: data.id };
  return typeof data?.code === "string" && data.code ? { code: data.code } : null;
}

/**
 * The saved or built-in track a reference points to, or null when it is gone.
 * @template {{ id: string }} S
 * @template {{ code: string | null }} B
 * @param {BuiltRef | null} ref @param {readonly S[]} saved @param {readonly B[]} builtIn
 * @returns {{ saved: S } | { builtIn: B } | null}
 */
export function findBuilt(ref, saved, builtIn) {
  if (ref === null) return null;
  if ("id" in ref) {
    const found = saved.find((t) => t.id === ref.id);
    return found ? { saved: found } : null;
  }
  const found = builtIn.find((t) => t.code === ref.code);
  return found ? { builtIn: found } : null;
}
