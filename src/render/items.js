// What the items on a track look like (specs 27-04, 28-03 and 30-04), as plain shapes in tiles: the
// race draws them with PixiJS and the track pictures and builder as SVG, from the same list. Spills
// are puddles outlined by their circles, told apart by their marks as well as colour: honey has long
// glossy streaks, milk round splashes, juice drops and crumbs many dots. A speed boost is yellow
// arrows pointing the way of the race.
import { CUP_RADIUS, LOOP_RADIUS, roadPoint } from "../game/objects.js";
import { jumpParts } from "../game/pieces.js";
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

/** Half the road's width, in tiles. */
const HALF_ROAD = 0.25;
/** Half the width of a ramp at its lip, and how far along its cell the lip is, from the middle. */
const HALF_TOP = 0.36;
const TOP = 0.22;
/** A ramp's kerbs are red and the world's line colour in turn, and its chevrons yellow. */
const KERB_RED = 0xd7342c;
const RAMP_YELLOW = 0xffd400;
const KERB_BLOCKS = 6;

/**
 * A jump's two ramps (spec 32-04), drawn raised (#456): seen from above, what stands higher is
 * nearer the eye, so the road widens and lightens as it climbs to the gap, between red and white
 * kerbs, over the posts and shadow under its lip. Two chevrons point over the gap, and a seam
 * marks where it joins the next piece. The gap is left clear for whatever lies there.
 * @param {import("../game/track.js").Tile} tile a jump
 * @param {import("../game/worlds.js").World} world
 * @returns {Shape[]}
 */
export function jumpShapes(tile, world) {
  const { road, edge, line, shadow } = world.colours;
  const { ramps, gap } = jumpParts(tile);
  return ramps.flatMap((ramp) => {
    // `a` along the way to the gap, `b` across, from the middle of the ramp's cell.
    const [dx, dy] = [Math.sign(gap.x - ramp.x), Math.sign(gap.y - ramp.y)];
    const at = (/** @type {number} */ a, /** @type {number} */ b) => ({
      x: ramp.x + 0.5 + dx * a - dy * b,
      y: ramp.y + 0.5 + dy * a + dx * b,
    });
    /** @param {Point[]} list @param {number} width @param {number} colour @returns {Shape} */
    const stroke = (list, width, colour, alpha = 1) => ({
      kind: "line",
      points: list,
      width,
      colour,
      alpha,
    });
    /** A four-sided area from one distance along to another, with its half width at each. */
    const slab = (
      /** @type {number} */ from,
      /** @type {number} */ wide,
      /** @type {number} */ to,
      /** @type {number} */ wider,
      /** @type {number} */ colour,
      alpha = 1,
    ) =>
      /** @type {Shape} */ ({
        kind: "area",
        points: [at(from, -wide), at(to, -wider), at(to, wider), at(from, wide)],
        colour,
        alpha,
      });
    const base = HALF_ROAD + world.track.edge;
    const half = (/** @type {number} */ a) => base + ((HALF_TOP - base) * (a + 0.5)) / (TOP + 0.5);
    const kerbs = [-1, 1].flatMap((side) =>
      Array.from({ length: KERB_BLOCKS }, (_, i) => {
        const step = (TOP + 0.5) / KERB_BLOCKS;
        const [from, to] = [-0.5 + i * step, -0.5 + (i + 1) * step];
        return /** @type {Shape} */ ({
          kind: "area",
          points: [
            at(from, side * half(from)),
            at(to, side * half(to)),
            at(to, side * (half(to) - 0.075)),
            at(from, side * (half(from) - 0.065)),
          ],
          colour: i % 2 ? line : KERB_RED,
          alpha: 1,
        });
      }),
    );
    return [
      slab(-0.2, base, 0.5, HALF_TOP + 0.12, shadow, 0.2),
      // Under the lip, seen past its end: the dark hollow and the posts that hold it up.
      slab(TOP, HALF_TOP, 0.44, HALF_TOP, shadow, 0.85),
      ...[-0.27, 0, 0.27].map((across) => stroke([at(TOP, across), at(0.43, across)], 0.05, edge)),
      slab(-0.5, base, TOP, HALF_TOP, road),
      slab(-0.2, half(-0.2), TOP, HALF_TOP, line, 0.07),
      slab(0, half(0), TOP, HALF_TOP, line, 0.12),
      ...kerbs,
      ...[-0.22, 0.02].map((a, i) => {
        const wide = 0.1 + i * 0.03;
        const chevron = [at(a - 0.1, -wide), at(a, 0), at(a - 0.1, wide)];
        return stroke(chevron, 0.055 + i * 0.01, RAMP_YELLOW);
      }),
      stroke([at(TOP, -HALF_TOP + 0.01), at(TOP, HALF_TOP - 0.01)], 0.045, line),
      stroke([at(-0.5, -HALF_ROAD), at(-0.5, HALF_ROAD)], 0.015, shadow, 0.35),
    ];
  });
}
