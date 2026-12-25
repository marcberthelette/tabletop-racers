// A random lap track, always valid. Pure: the seed comes in as an argument.
//
// The loop is the outline of a shape of faces, the squares between four neighbouring places. On
// skinny road a place is a cell. With wide road it is a block of 2 by 2 cells, which a wide bend
// or a joining piece fills.
import { emptyTrack, sameTiles } from "./builder.js";
import { extrasOf } from "./spots.js";
import { boxOf } from "./code.js";
import { mulberry32 } from "./rng.js";
import { centre, ports } from "./pieces.js";
import { MAX_COLS, MAX_ROWS } from "./track.js";

/**
 * @typedef {import("./track.js").Track} Track
 * @typedef {import("./track.js").Tile} Tile
 * @typedef {Tile["rotation"]} Rotation
 * @typedef {"small" | "medium" | "long"} Length
 * @typedef {"skinny" | "wide" | "both"} Road
 * @typedef {{ x: number, y: number, dirs: number[] }} Place
 */

/** The road length of each choice, in cells. */
const BANDS = { small: [14, 21], medium: [22, 29], long: [30, 40] };
/** Tries at one seed before the next one is taken. */
const TRIES = 1000;
/** A grid of places, and the fewest faces a loop on it spans: at least 6 by 4 cells. */
const CELLS = { cols: MAX_COLS, rows: MAX_ROWS, wide: 5, tall: 3 };
const BLOCKS = { cols: MAX_COLS / 2, rows: MAX_ROWS / 2, wide: 2, tall: 1 };

// Directions clockwise from north, as in track.js.
const STEP = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

/** The road length of each piece, which no turn or mirror changes: measured once. */
const LENGTHS = /** @type {Map<Tile["type"], number>} */ (new Map());

/** @param {Tile["type"]} type */
function pieceLength(type) {
  let total = LENGTHS.get(type);
  if (total !== undefined) return total;
  total = 0;
  const points = centre({ x: 0, y: 0, type, rotation: 0 });
  for (let i = 1; i < points.length; i++) {
    total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  LENGTHS.set(type, total);
  return total;
}

/**
 * The length of the middle of the road round a lap, in cells.
 * @param {Track} track
 */
export function roadLength(track) {
  let total = 0;
  for (const tile of track.tiles) total += pieceLength(tile.type);
  return total;
}

/**
 * The loop round a set of faces: the directions of its two ends on every cell it passes, in the
 * order of the loop. Null when the outline is not one loop (the shape has a hole, two parts, or
 * two faces touching at a corner).
 * @param {Set<number>} faces face keys, y * across + x
 * @param {typeof CELLS} grid
 * @returns {Place[] | null}
 */
function outline(faces, grid) {
  const across = grid.cols - 1;
  const down = grid.rows - 1;
  // The places the outline passes, by their key, in the order first met.
  /** @type {(Place | undefined)[]} */
  const byKey = new Array(grid.cols * grid.rows);
  /** @type {Place[]} */
  const cells = [];
  /** @param {number} x @param {number} y @param {number} dir */
  const open = (x, y, dir) => {
    const key = y * grid.cols + x;
    let cell = byKey[key];
    if (!cell) cells.push((cell = byKey[key] = { x, y, dirs: [] }));
    cell.dirs.push(dir);
  };
  for (const f of faces) {
    const x = f % across;
    const y = Math.floor(f / across);
    if (y === 0 || !faces.has(f - across)) (open(x, y, 1), open(x + 1, y, 3));
    if (y === down - 1 || !faces.has(f + across)) (open(x, y + 1, 1), open(x + 1, y + 1, 3));
    if (x === 0 || !faces.has(f - 1)) (open(x, y, 2), open(x, y + 1, 0));
    if (x === across - 1 || !faces.has(f + 1)) (open(x + 1, y, 2), open(x + 1, y + 1, 0));
  }
  for (const cell of cells) if (cell.dirs.length !== 2) return null;

  const [start] = cells;
  const loop = [start];
  let at = start;
  let heading = start.dirs[0];
  for (;;) {
    at = /** @type {Place} */ (
      byKey[(at.y + STEP[heading][1]) * grid.cols + at.x + STEP[heading][0]]
    );
    if (at === start) break;
    loop.push(at);
    heading = /** @type {number} */ (at.dirs.find((d) => d !== (heading + 2) % 4));
  }
  return loop.length === cells.length ? loop : null;
}

/**
 * The outline of a shape of faces, when it is one loop of at most `most` places that spans enough.
 * @param {Set<number>} faces @param {typeof CELLS} grid @param {number} most
 */
function fits(faces, grid, most) {
  const loop = outline(faces, grid);
  if (!loop || loop.length > most) return null;
  const xs = loop.map((c) => c.x);
  const ys = loop.map((c) => c.y);
  const wide = Math.max(...xs) - Math.min(...xs) >= grid.wide;
  const tall = Math.max(...ys) - Math.min(...ys) >= grid.tall;
  return wide && tall ? loop : null;
}

/** @param {() => number} random @param {number} n a whole number below n */
const below = (random, n) => Math.floor(random() * n);

/**
 * One loop from the random numbers: a rectangle of faces, then bumps and bays that keep it one loop.
 * @param {() => number} random @param {typeof CELLS} grid
 * @param {number} most the places of the longest loop that can still be in the band
 * @returns {Place[]}
 */
function shape(random, grid, most) {
  const across = grid.cols - 1;
  const down = grid.rows - 1;
  /** @type {number} */
  let wide;
  /** @type {number} */
  let tall;
  do {
    wide = grid.wide + below(random, across - grid.wide + 1);
    tall = grid.tall + below(random, down - grid.tall + 1);
  } while (2 * (wide + tall) > most);
  const left = below(random, across - wide + 1);
  const top = below(random, down - tall + 1);
  /** @type {Set<number>} */
  let faces = new Set();
  for (let y = top; y < top + tall; y++) {
    for (let x = left; x < left + wide; x++) faces.add(y * across + x);
  }
  let loop = /** @type {Place[]} */ (fits(faces, grid, most));
  for (let i = below(random, 40); i > 0; i--) {
    const f = below(random, across * down);
    const next = new Set(faces);
    if (!next.delete(f)) next.add(f);
    const found = fits(next, grid, most);
    if (found) [faces, loop] = [next, found];
  }
  return loop;
}

/**
 * The sides a place of the loop is entered and left by.
 * @param {Place[]} loop @param {number} i
 */
function sides(loop, i) {
  const at = loop[i];
  const towards = (/** @type {Place} */ to) =>
    STEP.findIndex(([dx, dy]) => at.x + dx === to.x && at.y + dy === to.y);
  const n = loop.length;
  return { from: towards(loop[(i + n - 1) % n]), to: towards(loop[(i + 1) % n]) };
}

/** The turn of a curve with these two open sides. @param {number} a @param {number} b */
function curveRotation(a, b) {
  // A curve at rotation 0 opens south and east; turned by k quarters it opens 2 + k and 1 + k.
  const k = [0, 1, 2, 3].find((r) => [a, b].includes((2 + r) % 4) && [a, b].includes((1 + r) % 4));
  return /** @type {Rotation} */ ((k ?? 0) * 90);
}

/** A straight entered or left by this side. @param {number} side @returns {Rotation} */
const along = (side) => (side % 2 === 0 ? 0 : 90);

/** The cell of a 2 by 2 block on one of its sides, in a lane. @param {number} side @param {number} lane */
const onSide = (side, lane) =>
  side % 2 === 0 ? { x: lane, y: side === 0 ? 0 : 1 } : { x: side === 3 ? 0 : 1, y: lane };

/**
 * The joining piece for each narrow side, wide side and lane of the narrow road.
 * @type {Map<string, { type: Tile["type"], rotation: Rotation, flip: boolean }>}
 */
const JOINERS = new Map(
  /** @type {const} */ (["widen", "outerTurn", "innerTurn"]).flatMap((type) =>
    /** @type {const} */ ([0, 90, 180, 270]).flatMap((rotation) =>
      [false, true].map((flip) => {
        const piece = { type, rotation, flip };
        const ends = ports({ ...piece, x: 0, y: 0 });
        const narrow = /** @type {typeof ends[number]} */ (ends.find((p) => p.width === 1));
        const wide = /** @type {typeof ends[number]} */ (ends.find((p) => p.width === 2));
        const [cell] = narrow.cells;
        const lane = narrow.dir % 2 === 0 ? cell.x : cell.y;
        return /** @type {const} */ ([`${narrow.dir},${wide.dir},${lane}`, piece]);
      }),
    ),
  ),
);

/**
 * The narrow road through one block, and the lane it leaves in.
 * @param {() => number} random @param {number} from @param {number} to @param {number} lane
 * @returns {{ tiles: Tile[], lane: number }}
 */
function narrowBlock(random, from, to, lane) {
  if ((from + 2) % 4 === to) {
    const tiles = [onSide(from, lane), onSide(to, lane)].map(
      (c) => /** @type {Tile} */ ({ ...c, type: "straight", rotation: along(from) }),
    );
    return { tiles, lane };
  }
  const out = below(random, 2);
  const start = onSide(from, lane);
  const end = onSide(to, out);
  const corner = from % 2 === 0 ? { x: lane, y: out } : { x: out, y: lane };
  const here = (/** @type {{ x: number, y: number }} */ c) => c.x === corner.x && c.y === corner.y;
  /** @type {Tile[]} */
  const tiles = [{ ...corner, type: "curve", rotation: curveRotation(from, to) }];
  if (!here(start)) tiles.unshift({ ...start, type: "straight", rotation: along(from) });
  if (!here(end)) tiles.push({ ...end, type: "straight", rotation: along(to) });
  return { tiles, lane: out };
}

/** The wide road through one block: a wide bend, or two wide straights. @param {number} from @param {number} to @returns {Tile[]} */
function wideBlock(from, to) {
  if ((from + 2) % 4 !== to) {
    return [{ x: 0, y: 0, type: "wideCurve", rotation: curveRotation(from, to) }];
  }
  // In the order driven: each straight is one cell long and two wide.
  return [from, to].map((side) => {
    const { x, y } = onSide(side, 0);
    return { x, y, type: "wideStraight", rotation: along(side) };
  });
}

/**
 * One or two wide stretches of a loop of `n` blocks: for each block whether it is narrow, wide, or
 * the joining piece that starts or ends a stretch. Null when two do not fit.
 * @param {() => number} random @param {number} n
 */
function stretches(random, n) {
  const count = 1 + below(random, 2);
  /** @type {("narrow" | "wide" | "first" | "last")[]} */
  const kinds = Array.from({ length: n }, () => "narrow");
  let at = below(random, n);
  let left = n;
  for (let i = 0; i < count; i++) {
    // Room for the other stretch and the narrow blocks between.
    const room = left - (count - i - 1) * 3 - 1;
    if (room < 2) return null;
    const long = 2 + below(random, room - 1);
    for (let j = 0; j < long; j++) {
      kinds[(at + j) % n] = j === 0 ? "first" : j === long - 1 ? "last" : "wide";
    }
    const gap = 1 + below(random, Math.max(1, left - long - 1 - (count - i - 1) * 3));
    at += long + gap;
    left -= long + gap;
  }
  return kinds;
}

/**
 * The tiles of a loop of blocks, in the order driven. Null when the stretches do not fit.
 * @param {() => number} random @param {Place[]} loop @param {"wide" | "both"} road
 */
function blockTiles(random, loop, road) {
  const n = loop.length;
  const kinds = road === "wide" ? loop.map(() => "wide") : stretches(random, n);
  if (!kinds) return null;
  // From the end of a stretch on, so the lane of the narrow road is known at every block.
  const first = Math.max(0, kinds.indexOf("last"));
  let lane = 0;
  /** @type {Tile[]} */
  const tiles = [];
  for (let k = 0; k < n; k++) {
    const i = (first + k) % n;
    const { from, to } = sides(loop, i);
    /** @type {Tile[]} */
    let block;
    if (kinds[i] === "wide") block = wideBlock(from, to);
    else if (kinds[i] === "narrow") {
      ({ tiles: block, lane } = narrowBlock(random, from, to, lane));
    } else {
      if (kinds[i] === "last") lane = below(random, 2);
      const key = kinds[i] === "last" ? `${to},${from},${lane}` : `${from},${to},${lane}`;
      block = [
        {
          x: 0,
          y: 0,
          .../** @type {NonNullable<ReturnType<typeof JOINERS.get>>} */ (JOINERS.get(key)),
        },
      ];
    }
    for (const t of block) tiles.push({ ...t, x: t.x + 2 * loop[i].x, y: t.y + 2 * loop[i].y });
  }
  return tiles.map((t) => {
    const { flip, ...tile } = t;
    return flip ? { ...tile, flip } : tile;
  });
}

/**
 * The tiles of a loop of cells.
 * @param {Place[]} loop
 * @returns {Tile[]}
 */
function cellTiles(loop) {
  return loop.map(({ x, y, dirs }, i) => {
    const { from } = sides(loop, i);
    const [a, b] = dirs;
    if ((a + 2) % 4 === b) return { x, y, type: "straight", rotation: along(from) };
    return { x, y, type: "curve", rotation: curveRotation(a, b) };
  });
}

/**
 * Put the start/finish in the middle of the longest run of straights of one width. Null when the
 * loop has no straight.
 * @param {Tile[]} tiles in the order driven
 */
function withStart(tiles) {
  const straight = (/** @type {Tile} */ t) => t.type === "straight" || t.type === "wideStraight";
  // Start from a piece that begins no run, so no run is cut in two.
  const first = tiles.findIndex((t, i) => !straight(t) || t.type !== tiles.at(i - 1)?.type);
  /** @type {number[]} */
  let best = [];
  /** @type {number[]} */
  let run = [];
  for (let i = 0; i < tiles.length; i++) {
    const j = (first + i) % tiles.length;
    if (!straight(tiles[j])) run = [];
    else if (run.length && tiles[run[0]].type === tiles[j].type) run.push(j);
    else run = [j];
    if (run.length > best.length) best = [...run];
  }
  if (!best.length) return null;
  const start = tiles[best[Math.floor(best.length / 2)]];
  start.type = start.type === "straight" ? "startFinish" : "wideStartFinish";
  return tiles;
}

/**
 * One try at a track of the choices. Null when it breaks a rule.
 * @param {() => number} random @param {Length} length @param {Road} road
 * @returns {Track | null}
 */
function attempt(random, length, road) {
  const [low, high] = BANDS[length];
  // The shortest road a place can hold: a cell's curve, or about a block's wide bend.
  const loop =
    road === "skinny"
      ? shape(random, CELLS, Math.ceil(high / (Math.PI / 4)))
      : shape(random, BLOCKS, Math.ceil(high / 1.4));
  const made = road === "skinny" ? cellTiles(loop) : blockTiles(random, loop, road);
  const tiles = made && withStart(made);
  if (!tiles) return null;
  const track = { ...emptyTrack(), tiles };
  const long = roadLength(track);
  if (long < low || long > high) return null;
  if (road === "skinny") {
    // Variety: at least one piece in four is a curve.
    return tiles.filter((t) => t.type === "curve").length * 4 >= tiles.length ? track : null;
  }
  // The narrow lanes may leave the outer cells of their blocks empty.
  const box = boxOf(track);
  if (box.cols < 6 || box.rows < 4) return null;
  if (road === "both") {
    const narrow = tiles.filter(
      (t) => t.type === "straight" || t.type === "curve" || t.type === "startFinish",
    );
    const share = 1 - roadLength({ ...track, tiles: narrow }) / long;
    if (share < 0.2 || share > 0.6) return null;
  }
  return track;
}

/**
 * The lap track for a seed and the choices. The same three always give the same track, and never
 * exactly the tiles already on the grid: then the next seed is tried.
 * @param {number} seed
 * @param {Track} current
 * @param {{ length?: Length, road?: Road }} [choice]
 * @returns {Track}
 */
export function generateLap(seed, current, { length = "medium", road = "both" } = {}) {
  for (let s = seed >>> 0; ; s = (s + 1) >>> 0) {
    const random = mulberry32(s);
    for (let i = 0; i < TRIES; i++) {
      const track = attempt(random, length, road);
      if (!track) continue;
      if (!sameTiles(track, { ...emptyTrack(), tiles: current.tiles })) {
        // The switches stay (spec 30-05); the spots go with the road they lay round.
        return { ...track, ...extrasOf({ open: current.open, boosts: current.boosts }) };
      }
      break;
    }
  }
}
