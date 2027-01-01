// What can be placed anywhere on the table (specs 30-01 and 39-01): spills, cereal heaps, cups and
// objects. A spot is a type and a point in tiles, on a half tile. Its shape is the union of its
// circles, `[dx, dy, r]` in tiles round the point, or a box `[width, depth]` centred on it. Pure.

/**
 * In the order of their index in a layers string: append only, and a shipped shape never changes (the cup, now a juice pitcher (spec 38-01, issue 539), is the one exception).
 * A retired type is kept, read and written, but nothing shows or applies it (spec 38-05, issue 538).
 * @type {readonly { type: SpotName, kind: SpotKind, circles?: readonly (readonly [number, number, number])[],
 *   box?: readonly [number, number], retired?: true }[]}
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
  // True to scale with the cars, 1 tile being 5.5 in (spec 39-01).
  { type: "mug", kind: "mug", circles: [[0, 0, 0.3]] },
  { type: "bowl", kind: "bowl", circles: [[0, 0, 0.55]] },
  { type: "plate", kind: "plate", circles: [[0, 0, 0.95]] },
  { type: "box-across", kind: "box", box: [1.45, 0.45] },
  { type: "box-down", kind: "box", box: [0.45, 1.45] },
  // A cereal box lying flat (spec 39-06), named for the side it is open at.
  { type: "flatbox-up", kind: "flatbox", box: [1.45, 2] },
  { type: "flatbox-right", kind: "flatbox", box: [2, 1.45] },
  { type: "flatbox-down", kind: "flatbox", box: [1.45, 2] },
  { type: "flatbox-left", kind: "flatbox", box: [2, 1.45] },
];

/**
 * @typedef {"mug" | "bowl" | "plate" | "box" | "flatbox"} ObjectKind
 * @typedef {"honey" | "milk" | "juice" | "crumbs" | "cereal" | "cup" | ObjectKind} SpotKind
 * @typedef {"honey-s" | "honey-m" | "honey-l" | "milk-s" | "milk-m" | "milk-l" | "juice-s" |
 *   "juice-m" | "juice-l" | "crumbs-s" | "crumbs-l" | "cereal-s" | "cereal-l" | "cup" | "mug" |
 *   "bowl" | "plate" | "box-across" | "box-down" | "flatbox-up" | "flatbox-right" |
 *   "flatbox-down" | "flatbox-left"} SpotName
 * @typedef {{ type: SpotName, x: number, y: number }} Spot
 */

export const MAX_SPOTS = 40;

/** The kinds of the solid objects of spec 39-01; the pitcher, older, has rules of its own. */
export const OBJECT_KINDS = /** @type {const} */ (["mug", "bowl", "plate", "box", "flatbox"]);
/** @param {unknown} kind @returns {kind is ObjectKind} */
export const isObjectKind = (kind) =>
  /** @type {readonly unknown[]} */ (OBJECT_KINDS).includes(kind);

/** Where the loops spilled from a flat box open upwards lie from its point, in tiles. */
const SPILL = [
  [-0.18, -1.12],
  [0.12, -1.15],
  [-0.34, -1.3],
  [0.02, -1.33],
  [0.31, -1.29],
  [-0.16, -1.48],
  [0.18, -1.5],
  [0.47, -1.45],
  [-0.42, -1.56],
  [0.03, -1.67],
];
/** The other sides, as quarter turns of that one. @type {Partial<Record<SpotName, (dx: number, dy: number) => number[]>>} */
const TURNS = {
  "flatbox-up": (dx, dy) => [dx, dy],
  "flatbox-right": (dx, dy) => [-dy, dx],
  "flatbox-down": (dx, dy) => [-dx, -dy],
  "flatbox-left": (dx, dy) => [dy, -dx],
};

/** Where the loops of a spot's spill start: none but for a flat box. @param {Spot} spot */
export function spillOf({ type, x, y }) {
  const turn = TURNS[type];
  if (!turn) return [];
  return SPILL.map(([dx, dy]) => {
    const [ox, oy] = turn(dx, dy);
    return { x: x + ox, y: y + oy };
  });
}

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
