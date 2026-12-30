// What the items on a track look like (specs 27-04, 28-03 and 30-04), as plain shapes in tiles: the
// race draws them with PixiJS and the track pictures and builder as SVG, from the same list. Spills
// are puddles outlined by their circles, told apart by their marks as well as colour: honey has long
// glossy streaks, milk round splashes, juice drops and crumbs many dots. A speed boost is yellow
// arrows pointing the way of the race.
import { CUP_RADIUS, LOOP_RADIUS, roadPoint } from "../game/objects.js";
import { SPOT_TYPES } from "../game/spots.js";
import { checkTrack, placesOf } from "../game/track.js";

/**
 * @typedef {{ x: number, y: number }} Point
 * @typedef {{ kind: "area", points: Point[], colour: number, alpha: number }
 *   | { kind: "line", points: Point[], width: number, colour: number, alpha: number }
 *   | { kind: "dot", x: number, y: number, r: number, colour: number, alpha: number }
 *   | { kind: "ring", x: number, y: number, r: number, width: number, colour: number,
 *       alpha: number }} Shape
 */

/** The points round a spill's outline. */
const ROUND = 96;
/** The angle that spreads marks evenly round a centre. */
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

/** The points of a type, by name. */
const TYPES = new Map(SPOT_TYPES.map((t) => [t.type, t]));

/**
 * The outline of the union of a spot's circles. Every circle holds the spot's point, so a ray from
 * it leaves the union once, where it leaves the farthest circle.
 * @param {readonly (readonly [number, number, number])[]} circles
 * @returns {Point[]} round the spot's point
 */
function outline(circles) {
  return Array.from({ length: ROUND }, (_, i) => {
    const a = (i / ROUND) * 2 * Math.PI;
    const [dx, dy] = [Math.cos(a), Math.sin(a)];
    const far = Math.max(
      ...circles.map(([x, y, r]) => {
        const along = x * dx + y * dy;
        return along + Math.sqrt(r * r - x * x - y * y + along * along);
      }),
    );
    return { x: dx * far, y: dy * far };
  });
}

/**
 * The shapes of a spill or crumbs spot, or none for a cup or heap.
 * @param {import("../game/spots.js").Spot} spot @returns {Shape[]}
 */
export function spillShapes(spot) {
  const found = TYPES.get(spot.type);
  if (!found || found.kind === "cup" || found.kind === "cereal") return [];
  const { kind, circles } = found;
  const edge = outline(circles);
  const point = (/** @type {Point} */ p) => ({ x: spot.x + p.x, y: spot.y + p.y });
  /** A point `far` of the way out to the edge, at the `i`th of the points round it. */
  const inside = (/** @type {number} */ i, /** @type {number} */ far) => {
    const p = edge[((i % ROUND) + ROUND) % ROUND];
    return point({ x: p.x * far, y: p.y * far });
  };
  const size = Math.max(...circles.map(([x, y, r]) => Math.hypot(x, y) + r));
  const area = (/** @type {number} */ colour, /** @type {number} */ alpha) =>
    /** @type {Shape} */ ({ kind: "area", points: edge.map(point), colour, alpha });
  const dot = (
    /** @type {Point} */ p,
    /** @type {number} */ r,
    /** @type {number} */ colour,
    alpha = 1,
  ) => /** @type {Shape} */ ({ kind: "dot", ...p, r, colour, alpha });
  /** `n` places spread over the puddle. */
  const spread = (/** @type {number} */ n, /** @type {number} */ out) =>
    Array.from({ length: n }, (_, i) =>
      inside(Math.round(((i * GOLDEN) / (2 * Math.PI)) * ROUND), out * Math.sqrt((i + 0.5) / n)),
    );
  if (kind === "honey") {
    const streak = (/** @type {number} */ from, /** @type {number} */ far) =>
      /** @type {Shape} */ ({
        kind: "line",
        points: Array.from({ length: 13 }, (_, i) => inside(from + i * 3, far)),
        width: 0.035,
        colour: 0xffe9a3,
        alpha: 0.9,
      });
    return [area(0xe89b00, 0.85), streak(50, 0.6), streak(8, 0.4)];
  }
  if (kind === "milk") {
    return [
      area(0xf4f6fb, 0.82),
      ...spread(6, 0.75).map((p, i) => dot(p, size * (0.05 + (i % 3) * 0.035), 0xffffff)),
    ];
  }
  if (kind === "juice") {
    return [
      area(0xff8a1f, 0.9),
      ...spread(Math.round(size * 9), 0.82).flatMap((p) => [
        dot(p, 0.045, 0xffe0a3),
        // The drop's tail.
        /** @type {Shape} */ ({
          kind: "line",
          points: [p, { x: p.x - 0.09, y: p.y }],
          width: 0.028,
          colour: 0xffe0a3,
          alpha: 1,
        }),
      ]),
    ];
  }
  return [
    area(0xc98d45, 0.25),
    ...spread(Math.round(size * 70), 0.92).map((p, i) =>
      dot(p, 0.012 + ((i * 5) % 4) * 0.006, i % 3 ? 0xc98d45 : 0x8a5a2b),
    ),
  ];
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
 * The speed boost pads of a track raced in `mode`, piece by piece in the order of its tiles.
 * @param {import("../game/track.js").Track} track @param {import("../game/track.js").Mode} mode
 */
export function roadShapes(track, mode) {
  const check = track.tiles.some((t) => t.item === "boost") ? checkTrack(track, mode) : null;
  // A pad on a side way has that way's ends.
  const links = new Map(check?.ok ? placesOf(check) : []);
  return track.tiles.flatMap((tile) =>
    tile.item === "boost"
      ? [
          {
            item: /** @type {string} */ (tile.item),
            shapes: boostShapes(tile, links.get(tile)?.in ?? null),
          },
        ]
      : [],
  );
}

/**
 * The puddles of a track, in the order they are saved, each as one.
 * @param {import("../game/track.js").Track} track
 */
export const spillsOf = (track) =>
  (track.spots ?? []).flatMap((spot) => {
    const shapes = spillShapes(spot);
    return shapes.length ? [{ item: String(TYPES.get(spot.type)?.kind), shapes }] : [];
  });

/**
 * A random boost, round its own point and pointing north: two small yellow arrows.
 * @returns {Shape[]}
 */
export function pickupShapes() {
  return [-0.045, 0.045].flatMap((y) => {
    const points = [
      { x: -0.085, y: y + 0.04 },
      { x: 0, y: y - 0.04 },
      { x: 0.085, y: y + 0.04 },
    ];
    return /** @type {Shape[]} */ ([
      { kind: "line", points, width: 0.07, colour: 0x3a2a00, alpha: 0.7 },
      { kind: "line", points, width: 0.04, colour: 0xffd400, alpha: 1 },
    ]);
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
