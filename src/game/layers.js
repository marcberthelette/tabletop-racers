// Layers on top of a track's tiles (spec 21-01), written apart from the track code, which they
// never change. Sections joined by ".", each a kind letter, a version digit and a body. One exists
// today, waypoints, "W1": bit i (six to a character, most significant first) says that the tile at
// place i + 1 of the race order is not a waypoint (`skip: true`). Pure.
import { isStartFinish } from "./pieces.js";
import { MAX_COLS, MAX_ROWS, checkTrack } from "./track.js";

/**
 * @typedef {import("./track.js").Track} Track
 * @typedef {import("./track.js").Tile} Tile
 * @typedef {import("./track.js").Mode} Mode
 * @typedef {{ ok: true, track: Track } | { ok: false, reason: "bad" | "newer" }} ReadLayers
 */

const B = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/** The longest layers string: "W1" and a bit for every tile but the first. */
export const MAX_LAYERS = 2 + Math.ceil((MAX_COLS * MAX_ROWS - 1) / 6);

/** Whether a tile is the start/finish, a start or a finish. @param {Tile} tile */
export const isLine = (tile) =>
  isStartFinish(tile.type) || tile.type === "start" || tile.type === "finish";

/**
 * Whether a tile must be passed. The start/finish, start and finish pieces always are.
 * @param {Tile} tile
 */
export const isWaypoint = (tile) => !tile.skip || isLine(tile);

/**
 * The place of the first waypoint after `i` in the race order, or the path's length.
 * @param {{ x: number, y: number }[]} path @param {number} i
 */
export function nextWaypoint(path, i) {
  let n = i + 1;
  while (n < path.length && !isWaypoint(/** @type {Tile} */ (path[n]))) n++;
  return n;
}

/**
 * The place of the last waypoint before `n`; the start when there is none.
 * @param {{ x: number, y: number }[]} path @param {number} n
 */
export function previousWaypoint(path, n) {
  let i = n - 1;
  while (i > 0 && !isWaypoint(/** @type {Tile} */ (path[i]))) i--;
  return i;
}

/**
 * The layers string of a track: "" when every tile is a waypoint, null when the track cannot be
 * raced. A lap left with no waypoint besides the line writes "".
 * @param {Track} track @param {Mode} mode @returns {string | null}
 */
export function writeLayers(track, mode) {
  const check = checkTrack(track, mode);
  if (!check.ok) return null;
  const gone = check.path.slice(1).map((t) => !isWaypoint(t));
  if (!gone.includes(true) || (mode === "laps" && !gone.includes(false))) return "";
  let body = "";
  for (let i = 0; i <= gone.lastIndexOf(true); i += 6) {
    let n = 0;
    for (let k = 0; k < 6; k++) if (gone[i + k]) n |= 32 >> k;
    body += B[n];
  }
  return `W1${body}`;
}

/** @param {Track} track @param {Set<Tile>} gone */
const marked = (track, gone) => ({
  cols: track.cols,
  rows: track.rows,
  tiles: track.tiles.map((tile) => {
    const rest = { ...tile };
    delete rest.skip;
    return gone.has(tile) ? { ...rest, skip: true } : rest;
  }),
});

/**
 * A copy of the track with `skip` set from `text` alone. Never throws.
 * @param {Track} track @param {Mode} mode @param {string} text @returns {ReadLayers}
 */
export function readLayers(track, mode, text) {
  const bad = /** @type {const} */ ({ ok: false, reason: "bad" });
  const check = checkTrack(track, mode);
  if (!check.ok || typeof text !== "string") return bad;
  if (text === "") return { ok: true, track: marked(track, new Set()) };
  const sections = text.split(".");
  if (!sections.every((s) => /^[A-Za-z][0-9][A-Za-z0-9_-]+$/.test(s))) return bad;
  const kinds = sections.map((s) => s.slice(0, 2));
  if (new Set(kinds.map((k) => k[0])).size !== kinds.length) return bad;
  if (kinds.some((k) => k !== "W1")) return { ok: false, reason: "newer" };
  const body = sections[0].slice(2);
  // One spelling: no empty tail, nothing past the end of the track.
  if (text.length > MAX_LAYERS || body.endsWith("A")) return bad;
  const { path } = check;
  /** @type {Set<Tile>} */
  const gone = new Set();
  for (let i = 0; i < body.length * 6; i++) {
    if (!(B.indexOf(body[Math.floor(i / 6)]) & (32 >> (i % 6)))) continue;
    const tile = path[i + 1];
    if (!tile || isWaypoint({ ...tile, skip: true })) return bad;
    gone.add(tile);
  }
  if (mode === "laps" && gone.size === path.length - 1) return bad;
  return { ok: true, track: marked(track, gone) };
}

/**
 * Whether `after` has every removed waypoint of `before`; false when either does not read.
 * @param {Track} track @param {Mode} mode @param {string} before @param {string} after
 */
export function onlyRemoves(track, mode, before, after) {
  const a = readLayers(track, mode, before);
  const b = readLayers(track, mode, after);
  if (!a.ok || !b.ok) return false;
  return a.track.tiles.every((t, i) => !t.skip || b.track.tiles[i].skip);
}
