// What the items on a track look like (specs 27-04 and 28-03), as plain shapes in tiles: the race draws them
// with PixiJS and the track pictures and builder as SVG, from the same list. Spills are told apart
// by shape as well as colour: honey has long glossy streaks, milk round splashes, juice drops and
// crumbs many dots. A speed boost is yellow arrows pointing the way of the race.
import { CUP_RADIUS, LOOP_RADIUS, roadPoint } from "../game/objects.js";
import { borders } from "../game/pieces.js";
import { checkTrack, linksOf } from "../game/track.js";

/**
 * @typedef {{ x: number, y: number }} Point
 * @typedef {{ kind: "area", points: Point[], colour: number, alpha: number }
 *   | { kind: "line", points: Point[], width: number, colour: number, alpha: number }
 *   | { kind: "dot", x: number, y: number, r: number, colour: number, alpha: number }
 *   | { kind: "ring", x: number, y: number, r: number, width: number, colour: number,
 *       alpha: number }} Shape
 */

/** How far a spill stays inside the road's borders, as a share of the road's width. */
const INSIDE = 0.04;

/** The road of a piece, a little inside its borders. @param {import("../game/track.js").Tile} tile */
function area(tile) {
  const [left, right] = borders(tile);
  const pull = (/** @type {Point} */ p, /** @type {Point} */ to) => ({
    x: p.x + (to.x - p.x) * INSIDE,
    y: p.y + (to.y - p.y) * INSIDE,
  });
  return [
    ...left.map((p, i) => pull(p, right[i])),
    ...right.map((p, i) => pull(p, left[i])).reverse(),
  ];
}

/**
 * The spots of a spill: how far along the piece, how far across it (as a share of its width), and
 * how big, in tiles.
 */
const MILK = [
  [0.22, -0.16, 0.085],
  [0.4, 0.18, 0.06],
  [0.58, -0.06, 0.1],
  [0.8, 0.14, 0.07],
];
const JUICE = [
  [0.15, 0.18],
  [0.34, -0.2],
  [0.52, 0.08],
  [0.68, -0.14],
  [0.86, 0.2],
];
const CRUMBS = Array.from({ length: 22 }, (_, i) => [
  0.05 + ((i * 0.9) / 22 + ((i * 7) % 3) * 0.02),
  (((i * 13) % 11) / 10 - 0.5) * 0.8,
  0.012 + ((i * 5) % 4) * 0.006,
]);

/**
 * The shapes of the spill on a piece, or none.
 * @param {import("../game/track.js").Tile} tile @returns {Shape[]}
 */
export function spillShapes(tile) {
  const { item } = tile;
  const at = (/** @type {number} */ far, /** @type {number} */ across) =>
    roadPoint(tile, null, far, across);
  const flat = (/** @type {number} */ colour, /** @type {number} */ alpha) =>
    /** @type {Shape} */ ({ kind: "area", points: area(tile), colour, alpha });
  const dot = (
    /** @type {Point} */ p,
    /** @type {number} */ r,
    /** @type {number} */ colour,
    alpha = 1,
  ) => /** @type {Shape} */ ({ kind: "dot", ...p, r, colour, alpha });
  if (item === "honey") {
    const streak = (/** @type {number} */ across, /** @type {number} */ from, to = 0.9) =>
      /** @type {Shape} */ ({
        kind: "line",
        points: Array.from({ length: 17 }, (_, i) =>
          at(from + ((to - from) * i) / 16, across + Math.sin(i * 0.4) * 0.06),
        ),
        width: 0.035,
        colour: 0xffe9a3,
        alpha: 0.9,
      });
    return [flat(0xe89b00, 0.85), streak(-0.2, 0.1, 0.62), streak(0.16, 0.35, 0.92)];
  }
  if (item === "milk") {
    return [
      flat(0xf4f6fb, 0.78),
      ...MILK.flatMap(([far, across, r]) => [
        dot(at(far, across), r, 0xffffff),
        dot(at(far + 0.07, across + 0.2), r / 3, 0xffffff),
      ]),
    ];
  }
  if (item === "juice") {
    return [
      flat(0xff8a1f, 0.92),
      ...JUICE.flatMap(([far, across]) => [
        dot(at(far, across), 0.045, 0xffe0a3),
        // The drop's tail, pointing back along the road.
        /** @type {Shape} */ ({
          kind: "line",
          points: [at(far, across), at(far - 0.09, across)],
          width: 0.028,
          colour: 0xffe0a3,
          alpha: 1,
        }),
      ]),
    ];
  }
  if (item === "crumbs") {
    return CRUMBS.map(([far, across, r], i) =>
      dot(at(far, across), r, i % 3 ? 0xc98d45 : 0x8a5a2b),
    );
  }
  return [];
}

/** How far along its piece each arrow of a speed boost sits. */
const ARROWS = [0.38, 0.62];
/** Half an arrow: how far it reaches along the piece, and across it as a share of the road. */
const ARROW = { far: 0.09, across: 0.27 };

/**
 * The arrows of a speed boost on a piece entered from `from`, pointing on along its road; upright
 * in the middle of the piece when there is no race direction.
 * @param {import("../game/track.js").Tile} tile @param {import("../game/pieces.js").Port | null} from
 * @returns {Shape[]}
 */
export function boostShapes(tile, from) {
  const middle = roadPoint(tile, from, 0.5, 0);
  return ARROWS.flatMap((far) => {
    const points = [-1, 0, 1].map((side) =>
      from === null
        ? {
            x: middle.x + side * ARROW.across * 0.6,
            y: middle.y + (far - 0.5) + (side === 0 ? -ARROW.far : ARROW.far),
          }
        : roadPoint(tile, from, far + (side === 0 ? 1 : -1) * ARROW.far, side * ARROW.across),
    );
    // A dark edge under the yellow, so it reads on the road.
    return /** @type {Shape[]} */ ([
      { kind: "line", points, width: 0.12, colour: 0x3a2a00, alpha: 0.7 },
      { kind: "line", points, width: 0.07, colour: 0xffd400, alpha: 1 },
    ]);
  });
}

/**
 * What is painted on the road of a track raced in `mode`: its spills and speed boosts, piece by
 * piece in the order of its tiles.
 * @param {import("../game/track.js").Track} track @param {import("../game/track.js").Mode} mode
 */
export function roadShapes(track, mode) {
  const check = track.tiles.some((t) => t.item === "boost") ? checkTrack(track, mode) : null;
  const links = check?.ok ? linksOf(check.path, mode) : [];
  return track.tiles.flatMap((tile) => {
    const shapes =
      tile.item === "boost"
        ? boostShapes(tile, check?.ok ? links[check.path.indexOf(tile)].in : null)
        : spillShapes(tile);
    return shapes.length ? [{ item: /** @type {string} */ (tile.item), shapes }] : [];
  });
}

/** A juice cup seen from above, centred on (x, y): an orange circle, a rim and a straw. */
export function cupShapes(/** @type {number} */ x, /** @type {number} */ y) {
  const r = CUP_RADIUS;
  return /** @type {Shape[]} */ ([
    { kind: "dot", x: x + 0.025, y: y + 0.035, r, colour: 0x000000, alpha: 0.2 },
    { kind: "dot", x, y, r, colour: 0xff9a1f, alpha: 1 },
    { kind: "ring", x, y, r: r - 0.012, width: 0.028, colour: 0xf4f7fa, alpha: 1 },
    {
      kind: "line",
      points: [
        { x, y },
        { x: x + r * 1.15, y: y - r * 1.15 },
      ],
      width: 0.035,
      colour: 0xd62828,
      alpha: 1,
    },
  ]);
}

/** One loop of cereal, centred on (x, y). */
export function loopShapes(/** @type {number} */ x, /** @type {number} */ y) {
  return /** @type {Shape[]} */ ([
    {
      kind: "ring",
      x,
      y,
      r: LOOP_RADIUS - 0.01,
      width: 0.024,
      colour: 0xf2c14e,
      alpha: 1,
    },
  ]);
}

/** The shapes of a cup or a loop. @param {import("../game/objects.js").Thing} thing */
export const thingShapes = (thing) =>
  (thing.kind === "cup" ? cupShapes : loopShapes)(thing.x, thing.y);
