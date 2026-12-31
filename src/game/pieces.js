// The shapes of the pieces (spec 22-01): the cells each covers, where its road ends and the road's
// two borders. Every shape is written once, unturned, and then mirrored and turned. Pure.

/**
 * @typedef {import("./track.js").Tile} Tile
 * @typedef {import("./track.js").TileType} TileType
 * @typedef {{ x: number, y: number }} Point
 * @typedef {{ dir: number, cells: Point[], width: 1 | 2 }} Port `dir` 0..3, north clockwise
 */

/** The points a curve is cut into. */
const CUTS = 24;
const N = 0;
const E = 1;
const S = 2;
const W = 3;

/** @param {number} x0 @param {number} y0 @param {number} x1 @param {number} y1 @returns {Point[]} */
const line = (x0, y0, x1, y1) =>
  Array.from({ length: CUTS + 1 }, (_, i) => ({
    x: x0 + ((x1 - x0) * i) / CUTS,
    y: y0 + ((y1 - y0) * i) / CUTS,
  }));

/** A cubic Bézier. @param {number[][]} c four points @returns {Point[]} */
const bezier = (...c) =>
  Array.from({ length: CUTS + 1 }, (_, i) => {
    const t = i / CUTS;
    const u = 1 - t;
    const at = (/** @type {number} */ k) =>
      u * u * u * c[0][k] + 3 * u * u * t * c[1][k] + 3 * u * t * t * c[2][k] + t * t * t * c[3][k];
    return { x: at(0), y: at(1) };
  });

/**
 * A quarter circle round a corner to the south east of the piece, from due west of it to due north.
 * @param {number} c the corner is (c, c) @param {number} r @returns {Point[]}
 */
const arc = (c, r) =>
  Array.from({ length: CUTS + 1 }, (_, i) => {
    const a = Math.PI * (1 + i / CUTS / 2);
    return { x: c + Math.cos(a) * r, y: c + Math.sin(a) * r };
  });

/** @param {number} dir @param {[number, number][]} cells @returns {Port} */
const port = (dir, ...cells) => ({
  dir,
  cells: cells.map(([x, y]) => ({ x, y })),
  width: /** @type {1 | 2} */ (cells.length),
});

/**
 * Unturned: the size in cells, the ports (the five old pieces in the order of their open edges, the
 * wide start/finish the north one first, the other new ones the south one) and the borders from the south port, or from the middle of a start
 * or finish piece: left, then right.
 * @type {Record<TileType, { cols: number, rows: number, flips?: boolean, ports: Port[],
 *   borders: [Point[], Point[]] }>}
 */
const SHAPES = {
  straight: {
    cols: 1,
    rows: 1,
    ports: [port(N, [0, 0]), port(S, [0, 0])],
    borders: [line(0.25, 1, 0.25, 0), line(0.75, 1, 0.75, 0)],
  },
  startFinish: {
    cols: 1,
    rows: 1,
    ports: [port(N, [0, 0]), port(S, [0, 0])],
    borders: [line(0.25, 1, 0.25, 0), line(0.75, 1, 0.75, 0)],
  },
  curve: {
    cols: 1,
    rows: 1,
    ports: [port(S, [0, 0]), port(E, [0, 0])],
    borders: [arc(1, 0.75), arc(1, 0.25)],
  },
  start: {
    cols: 1,
    rows: 1,
    ports: [port(N, [0, 0])],
    borders: [line(0.25, 0.5, 0.25, 0), line(0.75, 0.5, 0.75, 0)],
  },
  finish: {
    cols: 1,
    rows: 1,
    ports: [port(S, [0, 0])],
    borders: [line(0.75, 0.5, 0.75, 1), line(0.25, 0.5, 0.25, 1)],
  },
  wideStraight: {
    cols: 2,
    rows: 1,
    ports: [port(S, [0, 0], [1, 0]), port(N, [0, 0], [1, 0])],
    borders: [line(0.25, 1, 0.25, 0), line(1.75, 1, 1.75, 0)],
  },
  // A ramp, a gap and a ramp (spec 32-01): the piece is the two ramps, its ports their far sides.
  jump: {
    cols: 1,
    rows: 3,
    ports: [port(S, [0, 2]), port(N, [0, 0])],
    borders: [line(0.25, 3, 0.25, 0), line(0.75, 3, 0.75, 0)],
  },
  // Two roads crossing (spec 32-06): south and north, west and east, each pair one way across.
  // Its borders run with the north-south road; `borders` turns them for the other.
  cross: {
    cols: 1,
    rows: 1,
    ports: [port(S, [0, 0]), port(N, [0, 0]), port(W, [0, 0]), port(E, [0, 0])],
    borders: [line(0.25, 1, 0.25, 0), line(0.75, 1, 0.75, 0)],
  },
  // A straight road with a side road off it (spec 32-10): the stem south, the straight arm north
  // and the side arm east. Its borders are the straight's; `borders` takes the curve for the side.
  junction: {
    cols: 1,
    rows: 1,
    flips: true,
    ports: [port(S, [0, 0]), port(N, [0, 0]), port(E, [0, 0])],
    borders: [line(0.25, 1, 0.25, 0), line(0.75, 1, 0.75, 0)],
  },
  // The start/finish on the wide road (spec 25-01): the north port first, as on the narrow one.
  wideStartFinish: {
    cols: 2,
    rows: 1,
    ports: [port(N, [0, 0], [1, 0]), port(S, [0, 0], [1, 0])],
    borders: [line(0.25, 1, 0.25, 0), line(1.75, 1, 1.75, 0)],
  },
  wideCurve: {
    cols: 2,
    rows: 2,
    ports: [port(S, [0, 1], [1, 1]), port(E, [1, 0], [1, 1])],
    borders: [arc(2, 1.75), arc(2, 0.25)],
  },
  widen: {
    cols: 2,
    rows: 2,
    flips: true,
    ports: [port(S, [0, 1]), port(N, [0, 0], [1, 0])],
    borders: [line(0.25, 2, 0.25, 0), bezier([0.75, 2], [0.75, 1], [1.75, 1], [1.75, 0])],
  },
  outerTurn: {
    cols: 2,
    rows: 2,
    flips: true,
    ports: [port(S, [0, 1]), port(E, [1, 0], [1, 1])],
    borders: [arc(2, 1.75), bezier([0.75, 2], [0.75, 1.65], [1.4, 1.75], [2, 1.75])],
  },
  innerTurn: {
    cols: 2,
    rows: 2,
    flips: true,
    ports: [port(S, [1, 1]), port(E, [1, 0], [1, 1])],
    borders: [bezier([1.25, 2], [1.25, 1], [1.35, 0.25], [2, 0.25]), arc(2, 0.25)],
  },
};

/** @param {string} type */
export const isPiece = (type) => Object.hasOwn(SHAPES, type);
/** Whether it is the start/finish line, on either road. @param {string} type */
export const isStartFinish = (type) => type === "startFinish" || type === "wideStartFinish";
/** Whether the piece has a mirror image of its own. @param {TileType} type */
export const canFlip = (type) => SHAPES[type].flips === true;
/** Whether a piece looks the same turned half round. @param {string} type */
export const isHalfTurn = (type) => type === "wideStraight" || type === "jump";
/** @param {TileType} type whether it is one of the pieces bigger than a cell */
export const isWide = (type) => SHAPES[type].cols > 1;

/**
 * The size of a piece as placed. @param {{ type: TileType, rotation: number }} tile
 */
export function sizeOf({ type, rotation }) {
  const { cols, rows } = SHAPES[type];
  return rotation % 180 === 0 ? { cols, rows } : { cols: rows, rows: cols };
}

/** Every cell of the piece's box, row by row. @param {Tile} tile @returns {Point[]} */
function boxCells(tile) {
  const { cols, rows } = sizeOf(tile);
  return Array.from({ length: cols * rows }, (_, i) => ({
    x: tile.x + (i % cols),
    y: tile.y + Math.floor(i / cols),
  }));
}

/**
 * The cells a piece covers, row by row. A jump's gap, the middle of its box, is not one of them.
 * @param {Tile} tile @returns {Point[]}
 */
export function footprint(tile) {
  const cells = boxCells(tile);
  return tile.type === "jump" ? [cells[0], cells[2]] : cells;
}

/** How far a ramp's sides stand from its middle, in tiles: where they are drawn (spec 38-02). */
export const RAMP_HALF = 0.34;

/**
 * The cells of a jump in track coordinates: its two ramps, the north one first (the west one when
 * turned), and the gap between them.
 * @param {Tile} tile a jump
 */
export function jumpParts(tile) {
  const [first, gap, last] = boxCells(tile);
  return { ramps: /** @type {[Point, Point]} */ ([first, last]), gap };
}

/**
 * A point of the unturned shape, mirrored and then turned clockwise inside the piece's box.
 * @param {Tile} tile @param {Point} p @returns {Point} in track coordinates
 */
function set(tile, p) {
  const { cols, rows } = SHAPES[tile.type];
  const x = tile.flip ? cols - p.x : p.x;
  const { y } = p;
  const turns = tile.rotation / 90;
  const at =
    turns === 0
      ? { x, y }
      : turns === 1
        ? { x: rows - y, y: x }
        : turns === 2
          ? { x: cols - x, y: rows - y }
          : { x: y, y: cols - x };
  return { x: tile.x + at.x, y: tile.y + at.y };
}

/** @param {Tile} tile @returns {Port[]} */
export function ports(tile) {
  return SHAPES[tile.type].ports.map(({ dir, cells, width }) => ({
    dir: ((tile.flip && dir % 2 === 1 ? (dir + 2) % 4 : dir) + tile.rotation / 90) % 4,
    cells: cells
      .map((c) => {
        const p = set(tile, { x: c.x + 0.5, y: c.y + 0.5 });
        return { x: Math.floor(p.x), y: Math.floor(p.y) };
      })
      .sort((a, b) => a.y - b.y || a.x - b.x),
    width,
  }));
}

/**
 * The piece as the road through it runs: a cross entered from the west or the east is its picture a
 * quarter turned. @param {Tile} tile @param {Port | null | undefined} from @returns {Tile}
 */
const along4 = (tile, from) =>
  tile.type === "cross" && from && from.dir % 2 === 1 ? { ...tile, rotation: 90 } : tile;

/** The borders of a junction's side road, from its stem to its side arm: a curve's. */
const SIDE_ROAD = [arc(1, 0.75), arc(1, 0.25)];

/** Whether a road through a junction takes its side arm. @param {Tile} tile @param {(Port | null | undefined)[]} used */
const bends = (tile, used) =>
  tile.type === "junction" && used.some((p) => p?.dir === ports(tile)[2].dir);

/**
 * The road's two borders in track coordinates: left, then right. A cross has those of the road it
 * is entered by, a junction those of the road between the ends it is entered and left by, the
 * straight one when neither is its side arm. @param {Tile} piece @param {Port | null} [from]
 * @param {Port | null} [to]
 */
export function borders(piece, from, to) {
  const tile = along4(piece, from);
  const shape = bends(tile, [from, to]) ? SIDE_ROAD : SHAPES[tile.type].borders;
  const [left, right] = shape.map((list) => list.map((p) => set(tile, p)));
  // A mirror image swaps the sides.
  return /** @type {[Point[], Point[]]} */ (tile.flip ? [right, left] : [left, right]);
}

/**
 * The middle of the road, from one end to the other.
 * @param {Tile} tile @param {Port | null} [from] @param {Port | null} [to] @returns {Point[]}
 */
export function centre(tile, from, to) {
  const [left, right] = borders(tile, from, to);
  return left.map((p, i) => ({ x: (p.x + right[i].x) / 2, y: (p.y + right[i].y) / 2 }));
}

/** The corners of a cross, where its two roads meet: each an edge of one, then of the other. */
const CORNERS = [
  [
    [0.25, 0],
    [0.25, 0.25],
    [0, 0.25],
  ],
  [
    [0.75, 0],
    [0.75, 0.25],
    [1, 0.25],
  ],
  [
    [0.75, 1],
    [0.75, 0.75],
    [1, 0.75],
  ],
  [
    [0.25, 1],
    [0.25, 0.75],
    [0, 0.75],
  ],
];

/** A junction's right-hand edge: up the straight road until the side road's outer curve. */
const FORK = [
  ...line(0.75, 0, 0.75, 1 - Math.SQRT1_2),
  ...Array.from({ length: CUTS }, (_, i) => {
    const from = Math.atan2(-Math.SQRT1_2, -0.25);
    const a = from + ((-Math.PI / 2 - from) * (i + 1)) / CUTS;
    return { x: 1 + Math.cos(a) * 0.75, y: 1 + Math.sin(a) * 0.75 };
  }),
];
/** The outline of a junction's two roads, unturned. */
const JUNCTION = [line(0.25, 1, 0.25, 0), FORK, SIDE_ROAD[1]];

/**
 * The lines that bound a piece's road, in track coordinates: the two borders, the four corners of
 * a cross, or the outline of a junction's two roads. @param {Tile} tile @returns {Point[][]}
 */
export function kerbs(tile) {
  if (tile.type === "junction") return JUNCTION.map((list) => list.map((p) => set(tile, p)));
  if (tile.type !== "cross") return borders(tile);
  return CORNERS.map(([a, b, c]) =>
    [...line(a[0], a[1], b[0], b[1]), ...line(b[0], b[1], c[0], c[1]).slice(1)].map((p) =>
      set(tile, p),
    ),
  );
}

/** The pieces the computer's cars slow down for. @param {TileType} type */
export const isBend = (type) =>
  type === "curve" || type === "wideCurve" || type === "outerTurn" || type === "innerTurn";

/**
 * Where a lane's points lie, about `gap` apart from its first. @param {Point[]} list @param {number} gap
 * @returns {Point[]} without the last point, which the next piece begins with
 */
export function spaced(list, gap) {
  const lengths = [0];
  for (let i = 1; i < list.length; i++) {
    lengths.push(lengths[i - 1] + Math.hypot(list[i].x - list[i - 1].x, list[i].y - list[i - 1].y));
  }
  const total = lengths[lengths.length - 1];
  const count = Math.max(1, Math.round(total / gap));
  return Array.from({ length: count }, (_, k) => along(list, lengths, (total * k) / count).point);
}

/**
 * The point `far` along a line of points, and the heading there (radians, 0 north, clockwise).
 * @param {Point[]} list @param {number[]} lengths the distance to each point @param {number} far
 */
function along(list, lengths, far) {
  let i = 1;
  while (i < list.length - 1 && lengths[i] < far) i++;
  const [a, b] = [list[i - 1], list[i]];
  const t = (far - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
  return {
    point: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t },
    heading: Math.atan2(b.x - a.x, a.y - b.y),
  };
}

/** Half way along a lane, and the way it runs there. @param {Point[]} list */
export function halfway(list) {
  const lengths = [0];
  for (let i = 1; i < list.length; i++) {
    lengths.push(lengths[i - 1] + Math.hypot(list[i].x - list[i - 1].x, list[i].y - list[i - 1].y));
  }
  return along(list, lengths, lengths[lengths.length - 1] / 2);
}

/**
 * The middle of the road as it is driven, from the end it is entered by. A start or finish piece
 * always runs from its middle to its end. @param {Tile} piece @param {Port | null} from
 * @param {Port | null} [to] the end it is left by, which picks a junction's road
 */
export function lane(piece, from, to) {
  const tile = along4(piece, from);
  const list = centre(tile, from, to);
  return !from || from.dir === (2 + tile.rotation / 90) % 4 ? list : list.reverse();
}

/**
 * The pieces a player can switch off (spec 34-03). The straight, the bend and the start/finish
 * cannot be: every lap is made of them.
 */
export const OPTIONAL_PIECES = /** @type {const} */ ([
  "wideStraight",
  "wideCurve",
  "wideStartFinish",
  "widen",
  "outerTurn",
  "innerTurn",
  "jump",
  "cross",
  "junction",
]);
