// Layers on top of a track's tiles (spec 21-01), written apart from the track code, which they
// never change. Sections joined by ".", each a kind letter, a version digit and a body, in this
// order:
// - waypoints, "W1": bit i (six to a character, most significant first) says that the tile at
//   place i + 1 of the race order is not a waypoint (`skip: true`);
// - surfaces and objects, "S1" (spec 27-01): character i is the item of the tile at place i + 1,
//   0 for none, then the items in the order of `ITEMS`.
// Trailing zeros are cut and a section with none left is not written. Surfaces, unlike waypoints,
// are part of a track's identity: its id is its code, then "." and the "S1" section. Pure.
import { readCode, writeCode } from "./code.js";
import { ITEMS, isItem } from "./items.js";
import { MAX_COLS, MAX_ROWS, checkTrack, isLine as isLineType } from "./track.js";

/**
 * @typedef {import("./track.js").Track} Track
 * @typedef {import("./track.js").Tile} Tile
 * @typedef {import("./track.js").Mode} Mode
 * @typedef {{ ok: true, track: Track } | { ok: false, reason: "bad" | "newer" }} ReadLayers
 * @typedef {{ ok: true, mode: Mode, track: Track } | { ok: false, reason: "bad" | "newer" }} ReadId
 */

const B = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/** The pieces that can have a waypoint or an item: every one but the first. */
const PLACES = MAX_COLS * MAX_ROWS - 1;
/** The longest layers string: a full "W1" section, a dot and a full "S1" section. */
export const MAX_LAYERS = 2 + Math.ceil(PLACES / 6) + 1 + 2 + PLACES;

/** Whether a tile is the start/finish, a start or a finish. @param {Tile} tile */
export const isLine = (tile) => isLineType(tile.type);

/** @param {string} text @param {"W" | "S"} kind */
const section = (text, kind) => text.split(".").find((s) => s.startsWith(`${kind}1`)) ?? "";
/** The "S1" section of a layers string alone, or "". @param {string} layers */
export const surfacesOf = (layers) => section(layers, "S");
/** The "W1" section of a layers string alone, or "". @param {string} layers */
export const waypointsOf = (layers) => section(layers, "W");
/** The code alone of a track's id. @param {string} id */
export const plainCode = (id) => id.split(".")[0];
/**
 * Waypoints, from anywhere, with the surfaces of a track's id: the layers that track is raced with.
 * @param {string} layers @param {string} id
 */
export const joinLayers = (layers, id) =>
  [waypointsOf(layers), surfacesOf(id)].filter((s) => s !== "").join(".");
/**
 * An id as the server's calls carry it (spec 27-07): the code, and a surfaced track's `S1` apart.
 * @param {string} id @returns {{ code: string, surfaces?: string }}
 */
export const sentAs = (id) => {
  const surfaces = surfacesOf(id);
  return surfaces === "" ? { code: id } : { code: plainCode(id), surfaces };
};
/**
 * A server's answer with its `code` and `surfaces` joined into the id; anything else is unchanged.
 * @param {any} row
 */
export const withId = (row) => {
  if (typeof row?.code !== "string" || typeof row.surfaces !== "string") return row;
  const { surfaces, ...rest } = row;
  return surfaces === "" ? rest : { ...rest, code: `${row.code}.${surfaces}` };
};
/**
 * A lobby message with each `track` and its `surfaces` joined into the id (spec 27-10): `state`,
 * `suggestion` and the items of `suggestions`. One without surfaces is unchanged.
 * @param {any} message
 */
export const withTrackId = (message) => {
  if (Array.isArray(message?.items)) {
    return { ...message, items: message.items.map(withTrackId) };
  }
  if (typeof message?.track !== "string" || !message.surfaces) return message;
  const { surfaces, ...rest } = message;
  return { ...rest, track: `${message.track}.${surfaces}` };
};
/** Whether an id is a track with surfaces. @param {string} id */
export const isSurfaced = (id) => surfacesOf(id) !== "";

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

/** @param {Tile[]} path the race order @param {Mode} mode */
function waypointSection(path, mode) {
  const gone = path.slice(1).map((t) => !isWaypoint(t));
  if (!gone.includes(true) || (mode === "laps" && !gone.includes(false))) return "";
  let body = "";
  for (let i = 0; i <= gone.lastIndexOf(true); i += 6) {
    let n = 0;
    for (let k = 0; k < 6; k++) if (gone[i + k]) n |= 32 >> k;
    body += B[n];
  }
  return `W1${body}`;
}

/** @param {Tile[]} path the race order */
function surfaceSection(path) {
  const body = path
    .slice(1)
    .map((t) => B[isItem(t.item) && !isLine(t) ? ITEMS.indexOf(t.item) + 1 : 0])
    .join("")
    .replace(/A+$/, "");
  return body === "" ? "" : `S1${body}`;
}

/**
 * The layers string of a track: "" when it has no item and every tile is a waypoint, null when the
 * track cannot be raced. A lap left with no waypoint besides the line writes no "W1".
 * @param {Track} track @param {Mode} mode @returns {string | null}
 */
export function writeLayers(track, mode) {
  const check = checkTrack(track, mode);
  if (!check.ok) return null;
  const sections = [waypointSection(check.path, mode), surfaceSection(check.path)];
  return sections.filter((s) => s !== "").join(".");
}

/**
 * What names a track: its code, and its surfaces when it has any; null when it cannot be raced.
 * @param {Track} track @param {Mode} mode @returns {string | null}
 */
export function trackId(track, mode) {
  const code = writeCode(track, mode);
  const surfaces = surfacesOf(writeLayers(track, mode) ?? "");
  return code === null || surfaces === "" ? code : `${code}.${surfaces}`;
}

/**
 * The track of an id, placed as `readCode` places it. Never throws.
 * @param {string} id
 * @param {{ cols: number, rows: number, x: number, y: number }} [at]
 * @returns {ReadId}
 */
export function readTrackId(id, at) {
  const bad = /** @type {const} */ ({ ok: false, reason: "bad" });
  if (typeof id !== "string") return bad;
  const dot = id.indexOf(".");
  const code = dot < 0 ? id : id.slice(0, dot);
  const surfaces = dot < 0 ? "" : id.slice(dot + 1);
  const read = readCode(code, at);
  if (!read.ok) return /^T[04-9]/.test(code) ? { ok: false, reason: "newer" } : bad;
  if (dot >= 0 && (surfaces === "" || surfaces.startsWith("W1"))) return bad;
  const marked = readLayers(read.track, read.mode, surfaces);
  return marked.ok ? { ok: true, mode: read.mode, track: marked.track } : marked;
}

/** @param {Track} track @param {Set<Tile>} gone @param {Map<Tile, Tile["item"]>} items */
const marked = (track, gone, items) => ({
  cols: track.cols,
  rows: track.rows,
  tiles: track.tiles.map((tile) => {
    const rest = { ...tile };
    delete rest.skip;
    delete rest.item;
    const item = items.get(tile);
    return { ...rest, ...(gone.has(tile) && { skip: true }), ...(item && { item }) };
  }),
});

/**
 * A copy of the track with `skip` and `item` set from `text` alone. Never throws.
 * @param {Track} track @param {Mode} mode @param {string} text @returns {ReadLayers}
 */
export function readLayers(track, mode, text) {
  const bad = /** @type {const} */ ({ ok: false, reason: "bad" });
  const newer = /** @type {const} */ ({ ok: false, reason: "newer" });
  const check = checkTrack(track, mode);
  if (!check.ok || typeof text !== "string") return bad;
  /** @type {Set<Tile>} */
  const gone = new Set();
  /** @type {Map<Tile, Tile["item"]>} */
  const items = new Map();
  if (text === "") return { ok: true, track: marked(track, gone, items) };
  const sections = text.split(".");
  if (!sections.every((s) => /^[A-Za-z][0-9][A-Za-z0-9_-]+$/.test(s))) return bad;
  const kinds = sections.map((s) => s.slice(0, 2));
  if (new Set(kinds.map((k) => k[0])).size !== kinds.length) return bad;
  if (kinds.some((k) => k !== "W1" && k !== "S1")) return newer;
  // One spelling: waypoints first, no empty tail, nothing past the end of the track.
  if (text.length > MAX_LAYERS || kinds.join() === "S1,W1") return bad;
  if (sections.some((s) => s.endsWith("A"))) return bad;
  const { path } = check;
  const waypoints = waypointsOf(text).slice(2);
  for (let i = 0; i < waypoints.length * 6; i++) {
    if (!(B.indexOf(waypoints[Math.floor(i / 6)]) & (32 >> (i % 6)))) continue;
    const tile = path[i + 1];
    if (!tile || isWaypoint({ ...tile, skip: true })) return bad;
    gone.add(tile);
  }
  if (mode === "laps" && gone.size === path.length - 1) return bad;
  for (const [i, c] of [...surfacesOf(text).slice(2)].entries()) {
    const value = B.indexOf(c);
    if (value === 0) continue;
    if (value > ITEMS.length) return newer;
    const tile = path[i + 1];
    if (!tile || isLine(tile)) return bad;
    items.set(tile, ITEMS[value - 1]);
  }
  return { ok: true, track: marked(track, gone, items) };
}

/**
 * Whether `after` has every removed waypoint of `before` and the same surfaces; false when either
 * does not read.
 * @param {Track} track @param {Mode} mode @param {string} before @param {string} after
 */
export function onlyRemoves(track, mode, before, after) {
  const a = readLayers(track, mode, before);
  const b = readLayers(track, mode, after);
  if (!a.ok || !b.ok || surfacesOf(before) !== surfacesOf(after)) return false;
  return a.track.tiles.every((t, i) => !t.skip || b.track.tiles[i].skip);
}
