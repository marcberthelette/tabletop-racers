// What can be placed anywhere on the table (spec 30-01): spills, cereal heaps and cups.
// A spot is a type and a point in tiles, on a half tile. Its shape is the union of its circles,
// `[dx, dy, r]` in tiles round the point. Pure.

/**
 * In the order of their index in a layers string: append only, and a shipped shape never changes (the cup, now a juice pitcher (spec 38-01, issue 539), is the one exception).
 * A retired type is kept, read and written, but nothing shows or applies it (spec 38-05, issue 538).
 * @type {readonly { type: SpotName, kind: SpotKind, circles: readonly (readonly [number, number, number])[], retired?: true }[]}
 */
export const SPOT_TYPES = [
  {
    type: "honey-s",
    kind: "honey",
    circles: [
      [-0.15, 0, 0.35],
      [0.2, 0.08, 0.3],
      [0.02, -0.14, 0.26],
    ],
  },
  {
    type: "honey-m",
    kind: "honey",
    circles: [
      [-0.3, -0.05, 0.45],
      [0.3, 0.1, 0.45],
      [0.02, -0.2, 0.38],
    ],
  },
  {
    type: "honey-l",
    kind: "honey",
    circles: [
      [-0.45, 0.05, 0.55],
      [0.4, -0.08, 0.6],
      [-0.02, 0.28, 0.5],
    ],
  },
  {
    type: "milk-s",
    kind: "milk",
    circles: [
      [0.14, -0.04, 0.36],
      [-0.2, 0.1, 0.3],
      [-0.06, -0.18, 0.24],
    ],
  },
  {
    type: "milk-m",
    kind: "milk",
    circles: [
      [0.27, -0.08, 0.48],
      [-0.33, 0.1, 0.42],
      [0, 0.28, 0.34],
    ],
  },
  {
    type: "milk-l",
    kind: "milk",
    circles: [
      [0.38, 0.05, 0.62],
      [-0.45, -0.12, 0.55],
      [-0.1, 0.34, 0.46],
    ],
  },
  { type: "juice-s", kind: "juice", circles: [[0, 0, 0.75]], retired: true },
  { type: "juice-m", kind: "juice", circles: [[0, 0, 1]], retired: true },
  { type: "juice-l", kind: "juice", circles: [[0, 0, 1.25]], retired: true },
  { type: "crumbs-s", kind: "crumbs", circles: [[0, 0, 0.25]], retired: true },
  { type: "crumbs-l", kind: "crumbs", circles: [[0, 0, 0.4]], retired: true },
  { type: "cereal-s", kind: "cereal", circles: [[0, 0, 0.25]] },
  { type: "cereal-l", kind: "cereal", circles: [[0, 0, 0.4]] },
  { type: "cup", kind: "cup", circles: [[0, 0, 0.55]] },
];

/**
 * @typedef {"honey" | "milk" | "juice" | "crumbs" | "cereal" | "cup"} SpotKind
 * @typedef {"honey-s" | "honey-m" | "honey-l" | "milk-s" | "milk-m" | "milk-l" | "juice-s" |
 *   "juice-m" | "juice-l" | "crumbs-s" | "crumbs-l" | "cereal-s" | "cereal-l" | "cup"} SpotName
 * @typedef {{ type: SpotName, x: number, y: number }} Spot
 */

export const MAX_SPOTS = 40;

const RETIRED = new Set(SPOT_TYPES.filter((t) => t.retired).map((t) => t.type));

/** Whether a spot is of a type nothing shows or applies. @param {{ type: SpotName }} spot */
export const isRetiredSpot = ({ type }) => RETIRED.has(type);

/** The spots that show and apply. @param {{ spots?: readonly Spot[] }} track */
export const liveSpots = (track) => (track.spots ?? []).filter((s) => !isRetiredSpot(s));

/** The index of a spot type, or -1. @param {unknown} type */
export const spotIndex = (type) => SPOT_TYPES.findIndex((t) => t.type === type);

/** The order spots are written in: by row, then column. @param {Spot} a @param {Spot} b */
const byPlace = (a, b) => a.y - b.y || a.x - b.x;

/**
 * The spots that can be kept, sorted: known types on a half tile, one to a point, at most 40.
 * @param {unknown} spots @returns {Spot[]}
 */
export function cleanSpots(spots) {
  if (!Array.isArray(spots)) return [];
  const half = (/** @type {unknown} */ n) =>
    Number.isInteger(Number(n) * 2) && typeof n === "number";
  return spots
    .filter((s) => spotIndex(s?.type) >= 0 && half(s.x) && half(s.y))
    .map(({ type, x, y }) => /** @type {Spot} */ ({ type, x, y }))
    .sort(byPlace)
    .filter((s, i, all) => i === 0 || byPlace(all[i - 1], s) !== 0)
    .slice(0, MAX_SPOTS);
}

/**
 * A track's options and spots, each left out when off or empty.
 * @param {{ open?: unknown, boosts?: unknown, spots?: unknown }} track
 * @returns {{ open?: true, boosts?: true, spots?: Spot[] }}
 */
export function extrasOf(track) {
  const spots = cleanSpots(track.spots);
  return {
    ...(track.open === true && { open: /** @type {const} */ (true) }),
    ...(track.boosts === true && { boosts: /** @type {const} */ (true) }),
    ...(spots.length > 0 && { spots }),
  };
}
