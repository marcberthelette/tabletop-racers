// Layers on top of a track's tiles (spec 21-01), written apart from the track code, which they
// never change. Sections joined by ".", each a kind letter, a version digit and a body, in this
// order:
// - waypoints, "W1": bit i (six to a character, most significant first) says that the tile at
//   place i + 1 of the race order is not a waypoint (`skip: true`);
// - checkpoint gates, "G1" (spec 36-01): bit i, as "W1", says that a gate stands at the entry of
//   place i + 1; written only when the gates differ from the default;
// - what lies on a piece, "S1" (spec 27-01): character i is the item of the tile at place i + 1,
//   0 for none, or 8 for a boost pad; 1 to 7 are retired (spec 30-01);
// - options, "O1" (spec 30-01): one character, the sum of 1 for an open table, 2 for random boosts,
//   4 for a Small table and 8 for a Large one (spec 34-01); Medium writes neither;
// - spots, "P1" (spec 30-01): three characters each, the index in `SPOT_TYPES`, then dx + 32 and
//   dy + 32 in half tiles from the centre of the top-left cell of the first piece of the race
//   order, sorted by dy then dx.
// Trailing zeros are cut and a section with none left is not written. All but waypoints and gates are part of
// a track's identity, its "surfaces": its id is its code, then "." and those sections. Pure.
import { boxOf, readCode, writeCode } from "./code.js";
import { defaultGates, mayHaveGate, roadGated, roadGates, withGates } from "./gates.js";
import { ITEMS, isItem } from "./items.js";
import { MAX_SPOTS, SPOT_TYPES, cleanSpots, spotIndex } from "./spots.js";
import {
  MAX_COLS,
  MAX_ROWS,
  TABLES,
  checkTrack,
  tableSize,
  alwaysPassed,
  holdsItem,
  isLine as isLineType,
  waysOf,
} from "./track.js";

/**
 * @typedef {import("./track.js").Track} Track
 * @typedef {import("./track.js").Tile} Tile
 * @typedef {import("./track.js").Mode} Mode
 * @typedef {{ ok: false, reason: "bad" | "newer", track?: undefined }} Unread
 * @typedef {{ ok: true, track: Track } | Unread | { ok: false, reason: "retired", track: Track }} ReadLayers
 *   `retired`: it names an item tracks no longer keep; `track` is the track without those
 * @typedef {{ ok: true, mode: Mode, track: Track } | Unread |
 *   { ok: false, reason: "retired", mode: Mode, track: Track }} ReadId
 */

const B = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/**
 * The places of a race order that can have a waypoint or an item, every one but the first: a place
 * for each piece, and one more for each cross, which only an inner cell can hold.
 */
const PLACES = MAX_COLS * MAX_ROWS + (MAX_COLS - 2) * (MAX_ROWS - 2) - 1;
/** The longest "W1" or "G1" section. */
const BITS = 2 + Math.ceil(PLACES / 6);
/** The longest layers string: a full "W1", "G1", "S1", "O1" and "P1" section, with their dots. */
export const MAX_LAYERS = BITS + 1 + BITS + 1 + (2 + PLACES) + 1 + 3 + 1 + (2 + MAX_SPOTS * 3);
/** The sections, in the one order they are written. */
const KINDS = ["W1", "G1", "S1", "O1", "P1"];
/**
 * The farthest a spot is written from the start cell's centre, in half tiles, on a track's table. A
 * grid that is no table, such as a built-in track's own, keeps Medium's reach.
 * @param {Track} track
 */
const reachOf = (track) => {
  const [cols, rows] = TABLES[tableSize(track) ?? "medium"];
  return { dx: 2 * cols - 1, dy: 2 * rows - 1 };
};
/** The bits of an "O1" character that name a table; Medium has none. */
const SIZE_BITS = { small: 4, large: 8 };
/** An "O1" character above this is a newer version's. */
const MAX_OPTIONS = 3 + SIZE_BITS.small + SIZE_BITS.large;

/** Whether a tile is the start/finish, a start or a finish. @param {Tile} tile */
export const isLine = (tile) => isLineType(tile.type);

/** @param {string} text @param {"W" | "G" | "S" | "O" | "P"} kind */
const section = (text, kind) => text.split(".").find((s) => s.startsWith(`${kind}1`)) ?? "";
/** The identity sections of a layers string alone, or "". @param {string} layers */
export const surfacesOf = (layers) =>
  layers
    .split(".")
    .filter((s) => /^[SOP]1/.test(s))
    .join(".");
/** A track with no tile marked removed: only an older version's "W1" marks one (spec 36-04). @param {Track} track */
export const withoutSkips = (track) =>
  track.tiles.some((t) => t.skip)
    ? {
        ...track,
        tiles: track.tiles.map((t) => {
          const tile = { ...t };
          delete tile.skip;
          return tile;
        }),
      }
    : track;
/** The "W1" section of a layers string alone, or "". @param {string} layers */
export const waypointsOf = (layers) => section(layers, "W");
/** The "G1" section of a layers string alone, or "": what of it is not identity (spec 36-01). @param {string} layers */
export const routeOf = (layers) => section(layers, "G");
/**
 * Whether a track's id names a spill or object that tracks no longer keep (spec 30-08): it is
 * never raced, sent or published.
 * @param {string} id
 */
export const isRetiredId = (id) => {
  if (!id.includes(".S1")) return false;
  const read = readTrackId(id);
  return !read.ok && read.reason === "retired";
};
/** The code alone of a track's id. @param {string} id */
export const plainCode = (id) => id.split(".")[0];
/**
 * Waypoints and gates, from anywhere, with the surfaces of a track's id: the layers that track is
 * raced with.
 * @param {string} layers @param {string} id
 */
export const joinLayers = (layers, id) =>
  [waypointsOf(layers), routeOf(layers), surfacesOf(id)].filter((s) => s !== "").join(".");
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
 * Whether a tile must be passed. The start/finish, start and finish pieces, a jump, a cross and a
 * junction always are.
 * @param {Tile} tile
 */
export const isWaypoint = (tile) => !tile.skip || isLine(tile) || alwaysPassed(tile.type);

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
 * @param {Tile[]} path every place: the race order, then each side way
 * @param {Mode} mode @param {number} main the places of the main way
 */
function waypointSection(path, mode, main) {
  const gone = path.slice(1).map((t) => !isWaypoint(t));
  // A lap keeps a waypoint on its main way.
  const none = mode === "laps" && !gone.slice(0, main - 1).includes(false);
  if (!gone.includes(true) || none) return "";
  return `W1${bitsOf(gone)}`;
}

/** Bits as base64 characters, six to each, trailing zero characters left off. @param {boolean[]} bits */
function bitsOf(bits) {
  let body = "";
  for (let i = 0; i <= bits.lastIndexOf(true); i += 6) {
    let n = 0;
    for (let k = 0; k < 6; k++) if (bits[i + k]) n |= 32 >> k;
    body += B[n];
  }
  return body;
}

/** The bit places set in a section's body, counted from 0. @param {string} body */
const setBits = (body) =>
  Array.from({ length: body.length * 6 }, (_, i) => i).filter(
    (i) => B.indexOf(body[Math.floor(i / 6)]) & (32 >> (i % 6)),
  );

/** @param {import("./gates.js").Road} road @param {Mode} mode */
function gateSection(road, mode) {
  const gates = roadGates(road, mode);
  if (gates.join() === defaultGates(road, mode).join()) return "";
  const set = new Set(gates);
  const total = waysOf(road).flat().length;
  return `G1${bitsOf(Array.from({ length: total - 1 }, (_, i) => set.has(i + 1)))}`;
}

/** @param {Tile[]} path the race order */
function surfaceSection(path) {
  const body = path
    .slice(1)
    .map((t) => B[isItem(t.item) && holdsItem(t.type) ? ITEMS.indexOf(t.item) + 1 : 0])
    .join("")
    .replace(/A+$/, "");
  return body === "" ? "" : `S1${body}`;
}

/** @param {Track} track */
function optionSection(track) {
  const size = tableSize(track);
  const value =
    (track.open === true ? 1 : 0) +
    (track.boosts === true ? 2 : 0) +
    (size === "small" || size === "large" ? SIZE_BITS[size] : 0);
  return value === 0 ? "" : `O1${B[value]}`;
}

/** @param {Track} track @param {Tile} first the first piece of the race order */
function spotSection(track, first) {
  const reach = reachOf(track);
  let body = "";
  for (const s of cleanSpots(track.spots)) {
    const dx = (s.x - first.x - 0.5) * 2;
    const dy = (s.y - first.y - 0.5) * 2;
    if (Math.abs(dx) > reach.dx || Math.abs(dy) > reach.dy) continue;
    body += B[spotIndex(s.type)] + B[dx + 32] + B[dy + 32];
  }
  return body === "" ? "" : `P1${body}`;
}

/**
 * The spots of a "P1" body, or why it does not read.
 * @param {string} body @param {Tile} first @param {Track} track
 * @returns {import("./spots.js").Spot[] | "bad" | "newer"}
 */
function readSpots(body, first, track) {
  const reach = reachOf(track);
  if (body.length % 3 !== 0 || body.length > MAX_SPOTS * 3) return "bad";
  /** @type {import("./spots.js").Spot[]} */
  const spots = [];
  let last = -Infinity;
  for (let i = 0; i < body.length; i += 3) {
    const type = B.indexOf(body[i]);
    const dx = B.indexOf(body[i + 1]) - 32;
    const dy = B.indexOf(body[i + 2]) - 32;
    if (type >= SPOT_TYPES.length) return "newer";
    // One spelling: in range, by row then column, one to a point.
    const place = dy * 64 + dx;
    if (Math.abs(dx) > reach.dx || Math.abs(dy) > reach.dy || place <= last) return "bad";
    last = place;
    spots.push({
      type: SPOT_TYPES[type].type,
      x: first.x + 0.5 + dx / 2,
      y: first.y + 0.5 + dy / 2,
    });
  }
  return spots;
}

/**
 * The layers string of a track: "" when it has nothing on it and every tile is a waypoint, null when the
 * track cannot be raced. A lap left with no waypoint besides the line writes no "W1".
 * @param {Track} track @param {Mode} mode @returns {string | null}
 */
export function writeLayers(track, mode) {
  const check = checkTrack(track, mode);
  if (!check.ok) return null;
  const places = waysOf(check).flat();
  const sections = [
    waypointSection(places, mode, check.path.length),
    gateSection(check, mode),
    surfaceSection(places),
    optionSection(track),
    spotSection(track, check.path[0]),
  ];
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
 * The table the options of a layers string name, or null when they name none that is known: both
 * bits, or a newer version's character, which `readLayers` refuses.
 * @param {string} layers @returns {import("./track.js").TableSize | null}
 */
export function sizeOfLayers(layers) {
  const body = section(layers, "O").slice(2);
  const value = body === "" ? 0 : B.indexOf(body);
  if (value < 0 || value > MAX_OPTIONS) return null;
  const small = (value & SIZE_BITS.small) !== 0;
  if ((value & SIZE_BITS.large) !== 0) return small ? null : "large";
  return small ? "small" : "medium";
}

/**
 * A track read from a code, on the table its layers name (spec 34-01): its pieces in the middle of
 * it, or at `at`'s cell. Null when the box does not fit there, or a version 7 code is not said to
 * be on the Large table. Options that name no table leave it for `readLayers` to refuse.
 * @param {string} code @param {Track} track as `readCode` gives it
 * @param {string} layers @param {{ x: number, y: number }} [at]
 * @returns {Track | null}
 */
export function sizeTrack(code, track, layers, at) {
  const size = sizeOfLayers(layers);
  if (size === null) return track;
  if (code.startsWith("T7") && size !== "large") return null;
  const [cols, rows] = TABLES[size];
  const box = boxOf(track);
  const x = at?.x ?? Math.floor((cols - box.cols) / 2);
  const y = at?.y ?? Math.floor((rows - box.rows) / 2);
  if (x < 0 || y < 0 || x + box.cols > cols || y + box.rows > rows) return null;
  return {
    ...track,
    cols,
    rows,
    tiles: track.tiles.map((t) => ({ ...t, x: t.x - box.x + x, y: t.y - box.y + y })),
  };
}

/**
 * The track of an id, on the table it names, in the middle of it or with its box at `at`. Never
 * throws.
 * @param {string} id
 * @param {{ x: number, y: number }} [at]
 * @returns {ReadId}
 */
export function readTrackId(id, at) {
  const bad = /** @type {const} */ ({ ok: false, reason: "bad" });
  if (typeof id !== "string") return bad;
  const dot = id.indexOf(".");
  const code = dot < 0 ? id : id.slice(0, dot);
  const surfaces = dot < 0 ? "" : id.slice(dot + 1);
  const read = readCode(code);
  if (!read.ok) return /^T[089]/.test(code) ? { ok: false, reason: "newer" } : bad;
  if (dot >= 0 && (surfaces === "" || /^[WG]1/.test(surfaces))) return bad;
  const sized = sizeTrack(code, read.track, surfaces, at);
  if (!sized) return bad;
  const marked = readLayers(sized, read.mode, surfaces);
  if (marked.ok) return { ok: true, mode: read.mode, track: marked.track };
  return marked.reason === "retired" ? { ...marked, mode: read.mode } : marked;
}

/**
 * @param {Track} track @param {Set<Tile>} gone @param {Map<Tile, Tile["item"]>} items
 * @param {ReturnType<typeof import("./spots.js").extrasOf>} extras
 */
const marked = (track, gone, items, extras = {}) => ({
  cols: track.cols,
  rows: track.rows,
  ...extras,
  tiles: track.tiles.map((tile) => {
    const rest = { ...tile };
    delete rest.skip;
    delete rest.item;
    delete rest.gate;
    delete rest.gateAgain;
    const item = items.get(tile);
    return { ...rest, ...(gone.has(tile) && { skip: true }), ...(item && { item }) };
  }),
});

/**
 * A copy of the track with `skip`, `item`, `open`, `boosts` and `spots` set from `text` alone.
 * Never throws.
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
  if (text.length > MAX_LAYERS) return bad;
  const sections = text.split(".");
  if (!sections.every((s) => /^[A-Za-z][0-9][A-Za-z0-9_-]+$/.test(s))) return bad;
  const kinds = sections.map((s) => s.slice(0, 2));
  if (new Set(kinds.map((k) => k[0])).size !== kinds.length) return bad;
  if (kinds.some((k) => !KINDS.includes(k))) return newer;
  // One spelling: the sections in order, no empty tail, nothing past the end of the track.
  if (kinds.some((k, i) => i > 0 && KINDS.indexOf(k) < KINDS.indexOf(kinds[i - 1]))) return bad;
  if (sections.some((s) => s.endsWith("A"))) return bad;
  const path = waysOf(check).flat();
  for (const i of setBits(waypointsOf(text).slice(2))) {
    const tile = path[i + 1];
    if (!tile || isWaypoint({ ...tile, skip: true })) return bad;
    gone.add(tile);
  }
  if (mode === "laps" && check.path.slice(1).every((t) => gone.has(t))) return bad;
  let retired = false;
  for (const [i, c] of [...section(text, "S").slice(2)].entries()) {
    const value = B.indexOf(c);
    if (value === 0) continue;
    if (value > ITEMS.length) return newer;
    const tile = path[i + 1];
    if (!tile || !holdsItem(tile.type)) return bad;
    if (isItem(ITEMS[value - 1])) items.set(tile, ITEMS[value - 1]);
    else retired = true;
  }
  const options = section(text, "O").slice(2);
  if (options.length > 1) return bad;
  const value = options === "" ? 0 : B.indexOf(options);
  if (value > MAX_OPTIONS) return newer;
  if ((value & (SIZE_BITS.small | SIZE_BITS.large)) === SIZE_BITS.small + SIZE_BITS.large)
    return bad;
  const spots = readSpots(section(text, "P").slice(2), path[0], track);
  if (spots === "bad") return bad;
  if (spots === "newer") return newer;
  /** @type {Track} */
  let read = marked(track, gone, items, {
    ...((value & 1) !== 0 && { open: true }),
    ...((value & 2) !== 0 && { boosts: true }),
    ...(spots.length > 0 && { spots }),
  });
  const written = routeOf(text).slice(2);
  if (written !== "") {
    const gates = setBits(written).map((i) => i + 1);
    // One spelling: only gates that may be, on every route, and not the default set.
    const road = /** @type {import("./gates.js").Road} */ (checkTrack(read, mode));
    if (!gates.every((p) => mayHaveGate(road, mode, p)) || !roadGated(road, gates)) return bad;
    if (gates.join() === defaultGates(road, mode).join()) return bad;
    read = withGates(read, road, gates);
  }
  return retired ? { ok: false, reason: "retired", track: read } : { ok: true, track: read };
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

/**
 * Whether `after` has no gate that `before` lacks, and the same surfaces; false when either does not
 * read, and when `after` is from a game that knows no gates (a "W1" and no "G1") while `before` has
 * gates of its own (spec 36-01).
 * @param {Track} track @param {Mode} mode @param {string} before @param {string} after
 */
export function onlyRemovesGates(track, mode, before, after) {
  const a = readLayers(track, mode, before);
  const b = readLayers(track, mode, after);
  if (!a.ok || !b.ok || surfacesOf(before) !== surfacesOf(after)) return false;
  if (routeOf(before) !== "" && routeOf(after) === "" && waypointsOf(after) !== "") return false;
  const gates = (/** @type {Track} */ t) =>
    roadGates(/** @type {import("./gates.js").Road} */ (checkTrack(t, mode)), mode);
  const had = new Set(gates(a.track));
  return gates(b.track).every((p) => had.has(p));
}
