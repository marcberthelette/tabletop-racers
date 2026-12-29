// A random lap track, always valid. Pure: the seed comes in as an argument.
//
// The loop is the outline of a shape of faces, the squares between four neighbouring places. On
// skinny road a place is a cell. With wide road it is a block of 2 by 2 cells, which a wide bend
// or a joining piece fills.
import { emptyTrack, sameTiles } from "./builder.js";
import { STEP, addJump, addSplit, along, below, curveRotation, shuffled } from "./extras.js";
import { extrasOf } from "./spots.js";
import { boxOf } from "./code.js";
import { trackId } from "./layers.js";
import { mulberry32 } from "./rng.js";
import { centre, ports } from "./pieces.js";
import { TABLES, checkTrack } from "./track.js";

/**
 * @typedef {import("./track.js").Track} Track
 * @typedef {import("./track.js").Tile} Tile
 * @typedef {Tile["rotation"]} Rotation
 * @typedef {"small" | "medium" | "long"} Length
 * @typedef {"skinny" | "wide" | "both"} Road
 * @typedef {"jump" | "cross" | "junction"} Extra
 * @typedef {{ x: number, y: number, dirs: number[] }} Place
 */

/** The road length of each choice, in cells. */
const BANDS = { small: [14, 21], medium: [22, 29], long: [30, 40] };
/** Tries at one seed before the next one is taken. */
const TRIES = 1000;
/** The tries that hold out for the extras wanted, before another kind may stand in. */
const STRICT = 400;
/** A grid of places, and the fewest faces a loop on it spans: at least 6 by 4 cells. */
const [COLS, ROWS] = TABLES.medium;
/** @type {{ cols: number, rows: number, wide: number, tall: number }} */
const CELLS = { cols: COLS, rows: ROWS, wide: 5, tall: 3 };
const BLOCKS = { cols: COLS / 2, rows: ROWS / 2, wide: 2, tall: 1 };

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
 * order of the loop. Null when the outline is not one loop (the shape has a hole or two parts).
 * Two faces touching at a corner make a cell with four ends, which the loop passes twice, straight
 * through both times: a cross, allowed when `crosses` says so.
 * @param {Set<number>} faces face keys, y * across + x
 * @param {typeof CELLS} grid
 * @param {number} [crosses] how many cells the loop may pass twice
 * @returns {Place[] | null}
 */
function outline(faces, grid, crosses = 0) {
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
  let twice = 0;
  for (const cell of cells) {
    if (cell.dirs.length === 4) twice++;
    else if (cell.dirs.length !== 2) return null;
  }
  if (twice > crosses) return null;

  const start = /** @type {Place} */ (cells.find((c) => c.dirs.length === 2));
  const loop = [start];
  let at = start;
  let heading = start.dirs[0];
  for (;;) {
    at = /** @type {Place} */ (
      byKey[(at.y + STEP[heading][1]) * grid.cols + at.x + STEP[heading][0]]
    );
    if (at === start) break;
    loop.push(at);
    if (at.dirs.length === 2) {
      heading = /** @type {number} */ (at.dirs.find((d) => d !== (heading + 2) % 4));
    }
  }
  return loop.length === cells.length + twice ? loop : null;
}

/**
 * The outline of a shape of faces, when it is one loop of at most `most` places that spans enough.
 * @param {Set<number>} faces @param {typeof CELLS} grid @param {number} most
 * @param {number} crosses
 */
function fits(faces, grid, most, crosses) {
  const loop = outline(faces, grid, crosses);
  if (!loop || loop.length > most) return null;
  const xs = loop.map((c) => c.x);
  const ys = loop.map((c) => c.y);
  const wide = Math.max(...xs) - Math.min(...xs) >= grid.wide;
  const tall = Math.max(...ys) - Math.min(...ys) >= grid.tall;
  return wide && tall ? loop : null;
}

/**
 * One loop from the random numbers: a rectangle of faces, then bumps and bays that keep it one loop.
 * @param {() => number} random @param {typeof CELLS} grid
 * @param {number} most the places of the longest loop that can still be in the band
 * @param {number} crosses how many places the loop may pass twice
 * @returns {Place[]}
 */
function shape(random, grid, most, crosses) {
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
  let loop = /** @type {Place[]} */ (fits(faces, grid, most, crosses));
  for (let i = below(random, 40); i > 0; i--) {
    const f = below(random, across * down);
    const next = new Set(faces);
    if (!next.delete(f)) next.add(f);
    const found = fits(next, grid, most, crosses);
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
 * The tiles of a loop of blocks, in the order driven, a cross twice. Null when the stretches do
 * not fit, or one would widen a block the road passes twice.
 * @param {() => number} random @param {Place[]} loop @param {"wide" | "both"} road
 */
function blockTiles(random, loop, road) {
  const n = loop.length;
  const kinds = road === "wide" ? loop.map(() => "wide") : stretches(random, n);
  if (!kinds || loop.some((p, i) => p.dirs.length === 4 && kinds[i] !== "narrow")) return null;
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
  return crossed(
    tiles.map((t) => {
      const { flip, ...tile } = t;
      return flip ? { ...tile, flip } : tile;
    }),
  );
}

/**
 * The tiles with the two straights of a cell passed twice made one cross, listed both times. Null
 * when anything else shares a cell.
 * @param {Tile[]} tiles in the order driven
 */
function crossed(tiles) {
  /** @type {Map<string, Tile>} */
  const at = new Map();
  /** @type {Tile[]} */
  const walk = [];
  for (const tile of tiles) {
    const key = `${tile.x},${tile.y}`;
    const first = at.get(key);
    if (!first) {
      at.set(key, tile);
      walk.push(tile);
      continue;
    }
    if (first.type !== "straight" || tile.type !== "straight") return null;
    Object.assign(first, { type: "cross", rotation: 0 });
    walk.push(first);
  }
  return walk;
}

/**
 * The tiles of a loop of cells, a cross twice.
 * @param {Place[]} loop
 * @returns {Tile[]}
 */
function cellTiles(loop) {
  /** @type {Map<Place, Tile>} */
  const crosses = new Map();
  return loop.map((place, i) => {
    const { x, y, dirs } = place;
    const { from } = sides(loop, i);
    const [a, b] = dirs;
    if (dirs.length === 4) {
      const cross = crosses.get(place) ?? { x, y, type: "cross", rotation: 0 };
      crosses.set(place, cross);
      return cross;
    }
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
 * One try at a plain loop of the choices, as pieces in the order driven, a cross twice. Null when it
 * breaks a rule.
 * @param {() => number} random @param {Length} length @param {Road} road @param {number} crosses
 * @returns {Tile[] | null}
 */
function attempt(random, length, road, crosses) {
  const [low, high] = BANDS[length];
  // The shortest road a place can hold: a cell's curve, or about a block's wide bend.
  const loop =
    road === "skinny"
      ? shape(random, CELLS, Math.ceil(high / (Math.PI / 4)), crosses)
      : shape(random, BLOCKS, Math.ceil(high / 1.4), crosses);
  if (crosses && !loop.some((p) => p.dirs.length === 4)) return null;
  const made = road === "skinny" ? cellTiles(loop) : blockTiles(random, loop, road);
  const tiles = made && withStart(made);
  if (!tiles) return null;
  const track = { ...emptyTrack(), tiles };
  const long = roadLength(track);
  if (long < low || long > high) return null;
  if (road === "skinny") {
    // Variety: at least one piece in four is a curve.
    return tiles.filter((t) => t.type === "curve").length * 4 >= tiles.length ? tiles : null;
  }
  // The narrow lanes may leave the outer cells of their blocks empty.
  const box = boxOf(track);
  if (box.cols < 6 || box.rows < 4) return null;
  if (road === "both") {
    const narrow = tiles.filter((t) =>
      ["straight", "curve", "startFinish", "cross"].includes(t.type),
    );
    const share = 1 - roadLength({ ...track, tiles: narrow }) / long;
    if (share < 0.2 || share > 0.6) return null;
  }
  return tiles;
}

/**
 * The extras a seed asks for: one or two kinds, the rest kept in a drawn order to stand in.
 * @param {() => number} random
 */
function plan(random) {
  const order = shuffled(random, /** @type {Extra[]} */ (["jump", "cross", "junction"]));
  return { order, wanted: 1 + below(random, 2) };
}

/**
 * One try at a track with extras (spec 33-02). With `strict` it is the kinds wanted or nothing;
 * without, a kind that does not fit gives way to the next. Null when the loop breaks a rule or does
 * not take them.
 * @param {() => number} random @param {Length} length @param {Road} road
 * @param {ReturnType<typeof plan>} extras @param {boolean} strict
 * @returns {Track | null}
 */
function extraAttempt(random, length, road, { order, wanted }, strict) {
  const cross = order.slice(0, wanted).includes("cross");
  const walk = attempt(random, length, road, cross ? 1 : 0);
  if (!walk) return null;
  let added = cross ? 1 : 0;
  let tiles = [...new Set(walk)];
  // The split goes first: a jump must not take the straight it leaves from.
  const rest = order.filter((k) => k !== "cross");
  const picked = rest.slice(0, wanted - added);
  const spare = rest.slice(picked.length);
  const first = walk.findIndex((t) => t.type === "startFinish");
  const fromStart = [...walk.slice(first), ...walk.slice(0, first)];
  /** @param {Extra} kind */
  const add = (kind) => {
    const next =
      kind === "junction" ? addSplit(random, tiles, fromStart, CELLS) : addJump(random, tiles);
    if (next) [tiles, added] = [next, added + 1];
  };
  if (picked.includes("junction")) add("junction");
  if (picked.includes("jump")) add("jump");
  if (!strict) for (const kind of spare) if (added < wanted) add(kind);
  if (!added || (strict && added < wanted)) return null;
  const track = { ...emptyTrack(), tiles };
  // The rules are the check's: a track it refuses, or one too long for a code, is drawn again.
  return checkTrack(track, "laps").ok && trackId(track, "laps") !== null ? track : null;
}

/**
 * The lap track for a seed and the choices. The same ones always give the same track, and never
 * exactly the tiles already on the grid: then the next seed is tried. `extras` adds jumps, crosses
 * and junctions on the narrow road, so none on the wide one.
 * @param {number} seed
 * @param {Track} current
 * @param {{ length?: Length, road?: Road, extras?: boolean }} [choice]
 * @returns {Track}
 */
export function generateLap(seed, current, choice = {}) {
  const { length = "medium", road = "both", extras = false } = choice;
  const fancy = extras && road !== "wide";
  for (let s = seed >>> 0; ; s = (s + 1) >>> 0) {
    const random = mulberry32(s);
    const extra = fancy ? plan(random) : null;
    for (let i = 0; i < TRIES; i++) {
      let track;
      if (extra) track = extraAttempt(random, length, road, extra, i < STRICT);
      else {
        const tiles = attempt(random, length, road, 0);
        track = tiles && { ...emptyTrack(), tiles };
      }
      if (!track) continue;
      if (!sameTiles(track, { ...emptyTrack(), tiles: current.tiles })) {
        // The switches stay (spec 30-05); the spots go with the road they lay round.
        return { ...track, ...extrasOf({ open: current.open, boosts: current.boosts }) };
      }
      break;
    }
  }
}
