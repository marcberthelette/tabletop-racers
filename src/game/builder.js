// Editing a tile track. Pure: every edit returns a new track.
import { replacementOf } from "./tracks.js";
import { gatesOf, roadGateLine, roadGates, everyRouteGated, withGates } from "./gates.js";
import { surfacesOf, trackId, writeLayers } from "./layers.js";
import { roadPoint } from "./objects.js";
import { spotBar } from "./placing.js";
import { boxOf } from "./code.js";
import { canFlip, footprint, isHalfTurn, sizeOf } from "./pieces.js";
import { shapeOf, toShape } from "./shapes.js";
import {
  MAX_SPOTS,
  SPOT_TYPES,
  cleanSpots,
  isObjectKind,
  isRetiredSpot,
  liveSpots,
} from "./spots.js";
import { TABLES, checkTrack, placesOf, tableSize, waysOf } from "./track.js";

/** @typedef {import("./track.js").Track} Track */
/** @typedef {import("./track.js").Tile} Tile */
/** @typedef {import("./track.js").TileType} TileType */
/** @typedef {import("./track.js").Mode} Mode */
/** @typedef {import("./spots.js").Spot} Spot */
/** @typedef {import("./spots.js").SpotKind} SpotKind */

/** @param {import("./track.js").TableSize} [size] @returns {Track} a whole table, with no tiles */
export const emptyTrack = (size = "medium") => ({
  cols: TABLES[size][0],
  rows: TABLES[size][1],
  tiles: [],
});

/** Whether a spot's centre is off a table of this size. @param {Spot} s @param {number} cols @param {number} rows */
const offGrid = (s, cols, rows) => s.x < 0 || s.y < 0 || s.x > cols || s.y > rows;

/**
 * The track on another table: its pieces' box and its spots moved together and centred, spots that
 * fall off dropped. Null when the box does not fit. A grid with no pieces only changes size.
 * @param {Track} track @param {import("./track.js").TableSize} size @returns {Track | null}
 */
export function resize(track, size) {
  const [cols, rows] = TABLES[size];
  if (track.cols === cols && track.rows === rows) return track;
  let dx = 0;
  let dy = 0;
  if (track.tiles.length > 0) {
    const box = boxOf(track);
    if (box.cols > cols || box.rows > rows) return null;
    dx = Math.floor((cols - box.cols) / 2) - box.x;
    dy = Math.floor((rows - box.rows) / 2) - box.y;
  }
  const spots = (track.spots ?? [])
    .map((s) => ({ ...s, x: s.x + dx, y: s.y + dy }))
    .filter((s) => !offGrid(s, cols, rows));
  return withSpots(
    { ...track, cols, rows, tiles: track.tiles.map((t) => ({ ...t, x: t.x + dx, y: t.y + dy })) },
    spots,
  );
}

/**
 * The track on another table, as `resize` gives it. Back on the table it was saved on, with its
 * pieces otherwise as saved, they go back where they were.
 * @param {Track} track @param {import("./track.js").TableSize} size @param {Track | null} [saved]
 */
export function changeSize(track, size, saved = null) {
  const moved = resize(track, size);
  if (!moved || !saved || tableSize(saved) !== size || moved.tiles.length === 0) return moved;
  const from = boxOf(moved);
  const to = boxOf(saved);
  const shift = (/** @type {{ x: number, y: number }} */ at) => ({
    ...at,
    x: at.x + to.x - from.x,
    y: at.y + to.y - from.y,
  });
  const back = { ...moved, tiles: moved.tiles.map((t) => /** @type {Tile} */ (shift(t))) };
  const bare = (/** @type {Track} */ t) => ({ ...t, spots: undefined });
  if (!sameEdit(bare(back), bare(saved))) return moved;
  return withSpots(
    back,
    (moved.spots ?? []).map((s) => /** @type {Spot} */ (shift(s))),
  );
}

/** The piece covering a cell. @param {Track} track @param {number} x @param {number} y */
export const tileAt = (track, x, y) =>
  track.tiles.find((t) => footprint(t).some((c) => c.x === x && c.y === y));

/** @param {Track} track @param {Tile[]} tiles @returns {Track} */
const withTiles = (track, tiles) => ({ ...track, tiles });

/** The piece moved as little as it takes to lie inside the grid. @param {Track} track @param {Tile} tile @returns {Tile} */
function inside(track, tile) {
  const { cols, rows } = sizeOf(tile);
  return {
    ...tile,
    x: Math.max(0, Math.min(tile.x, track.cols - cols)),
    y: Math.max(0, Math.min(tile.y, track.rows - rows)),
  };
}

/** Whether two pieces share a cell. @param {Tile} a @param {Tile} b */
const overlaps = (a, b) => {
  const cells = footprint(b);
  return footprint(a).some((p) => cells.some((q) => p.x === q.x && p.y === q.y));
};

/** The track with `tile` on it and every piece under it gone. @param {Track} track @param {Tile} tile */
const put = (track, tile) =>
  withTiles(track, [...track.tiles.filter((t) => !overlaps(t, tile)), tile]);

/**
 * Put a new tile, unturned, with its top-left on a cell, replacing what it covers.
 * @param {Track} track @param {number} x @param {number} y @param {TileType} type
 */
export function place(track, x, y, type) {
  return put(track, inside(track, { x, y, type, rotation: 0 }));
}

/** @param {Track} track @param {number} x @param {number} y */
export function remove(track, x, y) {
  const tile = tileAt(track, x, y);
  return withTiles(
    track,
    track.tiles.filter((t) => t !== tile),
  );
}

/** The track with one of its pieces swapped. @param {Track} track @param {Tile} from @param {Tile} to */
const swapped = (track, from, to) =>
  withTiles(
    track,
    track.tiles.map((t) => (t === from ? to : t)),
  );

/**
 * Turn the tile on a cell 90 degrees clockwise. An empty cell stays as it is, and so does a piece
 * that would land on another.
 * @param {Track} track @param {number} x @param {number} y
 */
export function turn(track, x, y) {
  const tile = tileAt(track, x, y);
  // A cross looks the same turned (spec 32-09).
  if (!tile || tile.type === "cross") return track;
  const round = isHalfTurn(tile.type) ? 180 : 360;
  const rotation = /** @type {Tile["rotation"]} */ ((tile.rotation + 90) % round);
  // A jump turns about its gap, the middle of its box (spec 32-05).
  const about = tile.type === "jump" ? (tile.rotation % 180 === 0 ? 1 : -1) : 0;
  const turned = inside(track, { ...tile, x: tile.x - about, y: tile.y + about, rotation });
  if (track.tiles.some((t) => t !== tile && overlaps(t, turned))) return track;
  return swapped(track, tile, turned);
}

/**
 * Mirror the piece on a cell, if it has a mirror image of its own.
 * @param {Track} track @param {number} x @param {number} y
 */
export function flip(track, x, y) {
  const tile = tileAt(track, x, y);
  if (!tile || !canFlip(tile.type)) return track;
  const { flip: was, ...kept } = tile;
  return swapped(track, tile, was ? kept : { ...kept, flip: true });
}

/**
 * Move a placed tile, turned as it is, to a new top-left cell, replacing what it covers there.
 * @param {Track} track @param {number} fromX @param {number} fromY any cell of the piece
 * @param {number} x @param {number} y
 */
export function move(track, fromX, fromY, x, y) {
  const tile = tileAt(track, fromX, fromY);
  if (!tile || (fromX === x && fromY === y)) return track;
  const moved = inside(track, { ...tile, x, y });
  if (moved.x === tile.x && moved.y === tile.y) return track;
  return put(
    withTiles(
      track,
      track.tiles.filter((t) => t !== tile),
    ),
    moved,
  );
}

/** @param {Track} track */
const key = (track) =>
  [
    `${track.cols}x${track.rows}`,
    ...track.tiles
      .map((t) => `${t.x},${t.y},${t.type},${t.rotation}${t.flip ? ",flip" : ""},${t.item ?? ""}`)
      .sort(),
    itemsKey(track),
  ].join(";");

/**
 * The gates in effect, or what the pieces are flagged with while the track cannot be raced.
 * @param {Track} track
 */
const gatesKey = (track) => {
  const mode = track.tiles.some((t) => t.type === "start") ? "aToB" : "laps";
  return (
    gatesOf(track, mode)?.join() ??
    track.tiles
      .filter((t) => t.gate || t.gateAgain)
      .map((t) => `${t.x},${t.y},${!!t.gate},${!!t.gateAgain}`)
      .sort()
      .join(";")
  );
};

/**
 * The same tiles and the same gates: whether the player has changed anything (spec 36-07).
 * @param {Track} a @param {Track} b
 */
export const sameEdit = (a, b) => sameTiles(a, b) && gatesKey(a) === gatesKey(b);

/** @typedef {{ place: number, line: import("./gates.js").GateLine, number: number | null }} GateMark */

/**
 * Every seam that may have a gate, in race order with the side ways last, each gate with its number;
 * none for a track that cannot be raced.
 * @param {Track} track @param {Mode} mode @returns {GateMark[]}
 */
export function gateMarks(track, mode) {
  const check = checkTrack(track, mode);
  if (!check.ok) return [];
  const gates = roadGates(check, mode);
  return waysOf(check)
    .flat()
    .flatMap((_, place) => {
      const line = roadGateLine(check, mode, place);
      const at = gates.indexOf(place);
      return line ? [{ place, line, number: at < 0 ? null : at + 1 }] : [];
    });
}

/** How near a seam's middle a tap must be to change its gate, in tiles. */
const GATE_REACH = 0.5;

/**
 * The mark nearest a point of the table and within reach, the lower place on a tie; or null.
 * @param {GateMark[]} marks @param {number} x @param {number} y
 */
export function markAt(marks, x, y) {
  /** @type {GateMark | null} */
  let found = null;
  let least = GATE_REACH + 1e-9;
  for (const mark of marks) {
    const away = Math.hypot(mark.line.x - x, mark.line.y - y);
    if (away > least || (found && away > least - 1e-9)) continue;
    [found, least] = [mark, away];
  }
  return found;
}

/**
 * Add the gate at a place, or remove it. Every route keeps a gate.
 * @param {Track} track @param {Mode} mode @param {number} place
 * @returns {{ ok: true, track: Track } | { ok: false, reason: "none" | "last" }}
 */
export function toggleGate(track, mode, place) {
  const check = checkTrack(track, mode);
  if (!check.ok || !roadGateLine(check, mode, place)) return { ok: false, reason: "none" };
  const places = new Set(roadGates(check, mode));
  if (!places.delete(place)) places.add(place);
  if (!everyRouteGated(track, mode, places)) return { ok: false, reason: "last" };
  return { ok: true, track: withGates(track, check, places) };
}

/**
 * Whether `now` has a gate where `was`, the same layout, has none.
 * @param {Track} was @param {Track} now @param {Mode} mode
 */
export function gatesAdded(was, now, mode) {
  const had = new Set(gatesOf(was, mode));
  return (gatesOf(now, mode) ?? []).some((place) => !had.has(place));
}

/** How near its centre a tap must be to change a spot, in tiles. */
const TAP_REACH = 0.5;

/** The track with these spots on it, in the order they are saved. @param {Track} track @param {Spot[]} spots @returns {Track} */
function withSpots(track, spots) {
  const next = { ...track, spots: cleanSpots(spots) };
  if (next.spots.length === 0) delete (/** @type {Partial<Track>} */ (next).spots);
  return next;
}

/** @param {Spot} spot */
export const kindOf = (spot) =>
  /** @type {SpotKind} */ (SPOT_TYPES.find((t) => t.type === spot.type)?.kind);

/** The nearest half tile on the table. @param {Track} track @param {number} x @param {number} y */
const snap = (track, x, y) => ({
  x: Math.min(track.cols, Math.max(0, Math.round(x * 2) / 2)),
  y: Math.min(track.rows, Math.max(0, Math.round(y * 2) / 2)),
});

/**
 * The spot a tap at a point changes: the nearest within half a tile, or an object whose shape holds
 * the point, then the one drawn on top.
 * @param {Track} track @param {number} x @param {number} y in tiles
 */
export function spotAt(track, x, y) {
  let found;
  let best = Infinity;
  for (const spot of liveSpots(track)) {
    const far = Math.hypot(spot.x - x, spot.y - y);
    const held =
      isObjectKind(kindOf(spot)) && toShape(shapeOf(spot.type), x - spot.x, y - spot.y).far <= 0;
    if ((far < TAP_REACH || held) && far <= best) [found, best] = [spot, far];
  }
  return found;
}

/** The piece whose boost pad's arrows are tapped. @param {Track} track @param {Mode} mode @param {number} x @param {number} y */
function padAt(track, mode, x, y) {
  const check = checkTrack(track, mode);
  if (!check.ok) return undefined;
  return placesOf(check).find(([tile, link]) => {
    if (tile.item !== "boost") return false;
    const middle = roadPoint(tile, link.in, 0.5, 0);
    return Math.hypot(middle.x - x, middle.y - y) < TAP_REACH;
  })?.[0];
}

/**
 * Tap a point of the table with a kind picked (spec 30-05): an empty one takes its smallest size,
 * a spot of the kind goes one size up and after the largest goes, and another kind's spot is
 * replaced. A box's second size is the same box turned down, and one that may not lie so goes. A
 * flat box takes the first side it may open to, and at each tap the next, after the last it goes
 * (spec 39-08). With no spot there, a boost pad's arrows take the pad off.
 * @param {Track} track @param {Mode} mode @param {SpotKind} kind
 * @param {number} x @param {number} y in tiles
 * @returns {{ ok: true, track: Track } | { ok: false, reason: "full" | "line" | "road" }}
 */
export function tapSpot(track, mode, kind, x, y) {
  const spots = track.spots ?? [];
  const hit = spotAt(track, x, y);
  const sizes = SPOT_TYPES.filter((t) => t.kind === kind).map((t) => t.type);
  const smallest = sizes[0];
  if (!hit) {
    const pad = padAt(track, mode, x, y);
    if (pad) {
      const bare = { ...pad };
      delete bare.item;
      return { ok: true, track: swapped(track, pad, bare) };
    }
  }
  const others = spots.filter((s) => s !== hit);
  // One that lies where none may, from a link or an older save, only goes.
  if (hit && spotBar(track, mode, hit)) return { ok: true, track: withSpots(track, others) };
  let next = { type: smallest, ...snap(track, x, y) };
  if (hit) {
    next = { type: smallest, x: hit.x, y: hit.y };
    if (kindOf(hit) === kind) {
      const up = SPOT_TYPES[SPOT_TYPES.findIndex((t) => t.type === hit.type) + 1];
      if (up?.kind !== kind) return { ok: true, track: withSpots(track, others) };
      next.type = up.type;
    }
  }
  // A hidden spot on the point goes, and one of them gives way on a full track (spec 38-05).
  const kept = others.filter((s) => !(isRetiredSpot(s) && s.x === next.x && s.y === next.y));
  if (!hit && kept.length >= MAX_SPOTS) {
    const hidden = kept.findIndex(isRetiredSpot);
    if (hidden < 0) return { ok: false, reason: "full" };
    kept.splice(hidden, 1);
  }
  // A flat box passes over the sides it may not open to.
  const turned = kind === "flatbox" ? sizes.slice(sizes.indexOf(next.type)) : [next.type];
  next.type = turned.find((type) => !spotBar(track, mode, { ...next, type })) ?? next.type;
  const bar = spotBar(track, mode, next);
  if (bar) {
    // A box that cannot be turned goes, as at the last tap (spec 39-03).
    if ((kind === "box" || kind === "flatbox") && hit && kindOf(hit) === kind) {
      return { ok: true, track: withSpots(track, others) };
    }
    return { ok: false, reason: bar };
  }
  return { ok: true, track: withSpots(track, [...kept, next]) };
}

/**
 * Drag a spot to a point, replacing one it lands on, or off the grid (null) to remove it.
 * @param {Track} track @param {Mode} mode @param {Spot} spot @param {{ x: number, y: number } | null} to
 * @returns {{ ok: true, track: Track } | { ok: false, reason: "line" | "road" }}
 */
export function dragSpot(track, mode, spot, to) {
  const others = (track.spots ?? []).filter((s) => s !== spot);
  if (!to) return { ok: true, track: withSpots(track, others) };
  const moved = { type: spot.type, ...snap(track, to.x, to.y) };
  const bar = spotBar(track, mode, moved);
  if (bar) return { ok: false, reason: bar };
  const left = others.filter((s) => s.x !== moved.x || s.y !== moved.y);
  return { ok: true, track: withSpots(track, [...left, moved]) };
}

/**
 * The track after a piece edit: a pitcher, heap or object that now newly lies where none may is
 * gone.
 * @param {Track} before @param {Track} after @param {Mode} mode
 * @returns {{ track: Track, removed: boolean }}
 */
export function uncover(before, after, mode) {
  const spots = after.spots ?? [];
  const kept = spots.filter((s) => !spotBar(after, mode, s) || spotBar(before, mode, s));
  const removed = kept.length < spots.length;
  return { track: removed ? withSpots(after, kept) : after, removed };
}

/** Turn one of the two switches on or off. @param {Track} track @param {"open" | "boosts"} option @param {boolean} on @returns {Track} */
export function setOption(track, option, on) {
  const next = { ...track };
  if (on) next[option] = true;
  else delete next[option];
  return next;
}

/** The table of a track when it is not Medium, as its identity names it. @param {Track} track */
const sizeKey = (track) => {
  const size = tableSize(track);
  return size && size !== "medium" ? [size] : [];
};

/** What lies where on a track, its switches and table, to tell whether that changed. @param {Track} track */
export const itemsKey = (track) =>
  [
    ...sizeKey(track),
    ...track.tiles.filter((t) => t.item).map((t) => `${t.x},${t.y},${t.item}`),
    ...(track.spots ?? []).map((s) => `${s.x},${s.y},${s.type}`),
    ...(track.open ? ["open"] : []),
    ...(track.boosts ? ["boosts"] : []),
  ]
    .sort()
    .join();

/**
 * Whether a published layout's surfaces have changed, which makes it another track: by its
 * surfaces string while both can be raced, else by what lies on it.
 * @param {{ mode: Mode, track: Track }} was @param {{ mode: Mode, track: Track }} now
 */
export function resurfaced(was, now) {
  const [a, b] = [was, now].map(({ mode, track }) =>
    trackId(track, mode) === null ? null : surfacesOf(writeLayers(track, mode) ?? ""),
  );
  return a === null || b === null ? itemsKey(was.track) !== itemsKey(now.track) : a !== b;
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
 * The saved or built-in track a reference points to, or null when it is gone. A reference to a
 * built-in that has been redrawn (spec 40-02) points to the new one of the same name.
 * @template {{ id: string }} S
 * @template {{ id: string, code: string | null }} B
 * @param {BuiltRef | null} ref @param {readonly S[]} saved @param {readonly B[]} builtIn
 * @returns {{ saved: S } | { builtIn: B } | null}
 */
export function findBuilt(ref, saved, builtIn) {
  if (ref === null) return null;
  if ("id" in ref) {
    const found = saved.find((t) => t.id === ref.id);
    return found ? { saved: found } : null;
  }
  const id = replacementOf(ref.code);
  const found = builtIn.find((t) => t.code === ref.code) ?? builtIn.find((t) => t.id === id);
  return found ? { builtIn: found } : null;
}
