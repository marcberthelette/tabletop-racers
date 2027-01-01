// The solid things and cereal on a track (specs 27-03, 30-02 and 39-01): a pitcher or an object never
// moves and a car bounces off it, a loop of cereal flies off the first car that hits it and slows that car a little. They
// stand where the track's spots are, and on an open table two lines of loops mark the course. A loop
// pushed off the table falls as a car does. Apart
// from the cars' own collision (collision.js). Pure rules: no clock or chance, so the same cars
// make the same moves, and where everything starts comes from the track alone.
import { BOUNCE, circles } from "./collision.js";
import { STEP, offTable } from "./drive.js";
import { borders, centre, footprint, isBend, jumpParts, kerbs, lane, spaced } from "./pieces.js";
import { shapeOf, toShape } from "./shapes.js";
import { SPOT_TYPES, isObjectKind, spillOf } from "./spots.js";
import { FALL_STEPS } from "./race.js";
import { isLine } from "./track.js";

export const CUP_RADIUS = 0.55;
export const LOOP_RADIUS = 0.04;
/** The share of its speed a car loses to each loop it hits. */
const DRAG = 0.08;
/** Where the loops of a heap lie from its point, in tiles: 5 for a small one, 10 for a large. */
const HEAPS = {
  "cereal-s": [
    [-0.11, -0.1],
    [0.1, -0.12],
    [0.01, 0.01],
    [-0.12, 0.11],
    [0.13, 0.09],
  ],
  "cereal-l": [
    [-0.12, -0.27],
    [0.13, -0.24],
    [-0.28, -0.06],
    [-0.04, -0.07],
    [0.21, -0.05],
    [-0.19, 0.13],
    [0.05, 0.11],
    [0.3, 0.14],
    [-0.08, 0.3],
    [0.15, 0.29],
  ],
};
/**
 * How far apart the loops of an open table's edges lie, on straights and on bends, and the closest
 * two may be, in tiles. The last stays under a road's width, so one side never removes the other.
 */
const BORDER_GAP = 1;
const BEND_GAP = 0.5;
const BORDER_APART = 0.3;
/** A car slower than this, in tiles per second, does not disturb a loop. */
const STILL = 0.1;
/** The seconds a hit loop slides for, and the farthest it goes, in tiles. */
const SLIDE_TIME = 0.6;
const FARTHEST = 0.9;

/**
 * @typedef {import("./track.js").Track} Track
 * @typedef {import("./track.js").Tile} Tile
 * @typedef {import("./track.js").Mode} Mode
 * @typedef {{ kind: "cup" | "cereal" | import("./spots.js").ObjectKind,
 *   type?: import("./spots.js").SpotName, x: number, y: number, scale?: number }} Thing in tiles;
 *   `type` on an object of spec 39-01; `scale` only once it has left the table: 1 at the edge down
 *   to 0, gone
 * @typedef {{ state: import("./drive.js").DriveState,
 *   push: (by: import("./collision.js").Push) => void }} Car
 */

/**
 * A piece's road as a function of a point on it, worked out once for many points.
 * @param {Tile} tile @param {import("./pieces.js").Port | null} from the end it is entered by
 */
export function roadLine(tile, from) {
  const middle = lane(tile, from);
  const [left, right] = borders(tile);
  // The borders run as `centre` does; the lane may run the other way.
  const first = centre(tile)[0];
  const turned = Math.hypot(middle[0].x - first.x, middle[0].y - first.y) > 1e-9;
  const widths = left.map((p, i) => Math.hypot(p.x - right[i].x, p.y - right[i].y));
  if (turned) widths.reverse();
  const lengths = [0];
  for (let i = 1; i < middle.length; i++) {
    const [a, b] = [middle[i - 1], middle[i]];
    lengths.push(lengths[i - 1] + Math.hypot(b.x - a.x, b.y - a.y));
  }
  /** @param {number} far 0 to 1 @param {number} across */
  return (far, across) => {
    const at = lengths[lengths.length - 1] * far;
    let i = 1;
    while (i < middle.length - 1 && lengths[i] < at) i++;
    const [a, b] = [middle[i - 1], middle[i]];
    const size = lengths[i] - lengths[i - 1] || 1;
    const t = (at - lengths[i - 1]) / size;
    const [fx, fy] = [(b.x - a.x) / size, (b.y - a.y) / size];
    const out = across * (widths[i - 1] + (widths[i] - widths[i - 1]) * t);
    return { x: a.x + (b.x - a.x) * t - fy * out, y: a.y + (b.y - a.y) * t + fx * out };
  };
}

/**
 * A point of a piece's road: `far` of the way along it as it is driven, moved `across` the road's
 * width to the right of its middle.
 * @param {Tile} tile @param {import("./pieces.js").Port | null} from the end it is entered by
 * @param {number} far 0 to 1 @param {number} across
 */
export function roadPoint(tile, from, far, across) {
  return roadLine(tile, from)(far, across);
}

/**
 * Whether a point is on a start/finish, start or finish piece, its edge included: a cup or heap
 * centred there does nothing and is not drawn (spec 30-02).
 * @param {Track} track @param {Mode} mode @param {number} x @param {number} y
 */
export function onLine(track, mode, x, y) {
  return track.tiles.some(
    (t) =>
      isLine(t.type) &&
      footprint(t).some((c) => x >= c.x && x <= c.x + 1 && y >= c.y && y <= c.y + 1),
  );
}

/** The point a share of the way along a straight border. */
const at = (/** @type {{ x: number, y: number }[]} */ side, /** @type {number} */ share) => {
  const [a, b] = [side[0], side[side.length - 1]];
  return { x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share };
};

/** The loops along both borders of every piece, none where two pieces join. @param {Track} track */
export function edgeLoops(track) {
  /** @type {Thing[]} */
  const loops = [];
  for (const tile of track.tiles) {
    const gap = isBend(tile.type) ? BEND_GAP : BORDER_GAP;
    // A jump's loops follow its ramps: none along the gap, so a road through it stays open.
    const hole = tile.type === "jump" ? jumpParts(tile).gap : null;
    const along = tile.rotation % 180 === 0 ? "y" : "x";
    for (const side of kerbs(tile)) {
      const points = hole
        ? [0, 1, 2].flatMap((k) => (k === 1 ? [] : [at(side, k / 3), at(side, (k + 1) / 3)]))
        : [...spaced(side, gap), side[side.length - 1]];
      for (const { x, y } of points) {
        if (
          hole &&
          (along === "y" ? y : x) > hole[along] &&
          (along === "y" ? y : x) < hole[along] + 1
        )
          continue;
        if (loops.some((l) => Math.hypot(l.x - x, l.y - y) < BORDER_APART)) continue;
        loops.push({ kind: "cereal", x, y });
      }
    }
  }
  return loops;
}

const KINDS = new Map(SPOT_TYPES.map((t) => [t.type, t.kind]));

/**
 * The spots that stand solid, each with its shape: the pitchers off the line, as ever, and every
 * object, wherever it is.
 * @param {Track} track @param {Mode} mode
 */
export function solidSpots(track, mode) {
  return (track.spots ?? [])
    .filter(({ type, x, y }) =>
      type === "cup" ? !onLine(track, mode, x, y) : isObjectKind(KINDS.get(type)),
    )
    .map(({ type, x, y }) => ({ type, x, y, shape: shapeOf(type) }));
}

/**
 * Where everything of a track starts: its spots in their order, then an open table's edges.
 * @param {Track} track @param {Mode} mode @returns {Thing[]}
 */
function laid(track, mode) {
  /** @type {Thing[]} */
  const things = [];
  for (const { type, x, y } of track.spots ?? []) {
    const kind = KINDS.get(type);
    if (isObjectKind(kind)) things.push({ kind, type, x, y });
    // A flat box's spill: loops as a heap's, those off the table or on a start piece left out.
    for (const loop of spillOf({ type, x, y })) {
      if (!offTable(track, loop.x, loop.y) && !onLine(track, mode, loop.x, loop.y)) {
        things.push({ kind: "cereal", ...loop });
      }
    }
    if (type !== "cup" && type !== "cereal-s" && type !== "cereal-l") continue;
    if (onLine(track, mode, x, y)) continue;
    if (type === "cup") things.push({ kind: "cup", x, y });
    else for (const [dx, dy] of HEAPS[type]) things.push({ kind: "cereal", x: x + dx, y: y + dy });
  }
  return track.open === true ? [...things, ...edgeLoops(track)] : things;
}

/**
 * Where a car touches a round thing: how deep, and the direction from the thing to the car.
 * @param {ReturnType<typeof circles>} body the car's circles @param {number} reach
 * @param {{ x: number, y: number }} thing
 */
function touch(body, reach, thing) {
  let deepest = null;
  for (const p of body) {
    const distance = Math.hypot(p.x - thing.x, p.y - thing.y);
    const overlap = reach - distance;
    if (overlap <= (deepest?.overlap ?? 0)) continue;
    const [nx, ny] = distance ? [(p.x - thing.x) / distance, (p.y - thing.y) / distance] : [1, 0];
    deepest = { overlap, nx, ny };
  }
  return deepest;
}

/**
 * As `touch`, for a solid thing of any shape.
 * @param {ReturnType<typeof circles>} body @param {number} margin half the car's width
 * @param {import("./shapes.js").Shape} shape @param {{ x: number, y: number }} thing
 */
function press(body, margin, shape, thing) {
  if ("r" in shape) return touch(body, shape.r + margin, thing);
  let deepest = null;
  for (const p of body) {
    const { far, nx, ny } = toShape(shape, p.x - thing.x, p.y - thing.y);
    const overlap = margin - far;
    if (overlap > (deepest?.overlap ?? 0)) deepest = { overlap, nx, ny };
  }
  return deepest;
}

/**
 * The things of one race. `step` takes every car that is racing, once each driving step, and
 * pushes those it must; `reset` puts everything back.
 * @param {Track} track @param {Mode} mode
 * @param {{ length: number, width: number }} size the cars' size
 */
export function createObjects(track, mode, size) {
  const start = laid(track, mode);
  const things = start.map((t) => ({ ...t }));
  const solid = things
    .filter((t) => t.kind !== "cereal")
    .map((thing) => ({ thing, shape: shapeOf(thing.type ?? "cup") }));
  const loops = things
    .filter((t) => t.kind === "cereal")
    .map((thing) => ({ thing, hit: false, vx: 0, vy: 0, slow: 0, fall: 0 }));
  // A loop not yet hit has not moved, so it is found by the cell it started on.
  /** @type {Map<string, typeof loops>} */
  const cells = new Map();
  for (const loop of loops) {
    const key = `${Math.floor(loop.thing.x)},${Math.floor(loop.thing.y)}`;
    cells.set(key, [...(cells.get(key) ?? []), loop]);
  }
  /** The loops on a car's cell and round it. @param {number} x @param {number} y */
  const near = (x, y) => {
    const found = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        found.push(...(cells.get(`${Math.floor(x) + dx},${Math.floor(y) + dy}`) ?? []));
      }
    }
    return found;
  };
  /** The loops still sliding. @type {Set<typeof loops[number]>} */
  const sliding = new Set();
  /** Counts the steps in which something moved, so a picture knows to be drawn again. */
  let moved = 0;
  /** The solid things each car has not yet been clear of, so they are not solid for it. */
  let under = new WeakMap();

  /** @param {Car} car */
  function drive({ state, push }) {
    // In the air (spec 32-02) it takes nothing, as while it falls.
    if (state.falling || state.air > 0) {
      under.delete(state);
      return;
    }
    const body = circles({ ...state, ...size });
    // A car seen for the first time, or back from a fall, may be on one already.
    const fresh = !under.has(state);
    const inside = /** @type {Set<Thing>} */ (under.get(state) ?? new Set());
    under.set(state, inside);
    for (const { thing, shape } of solid) {
      const hit = press(body, size.width / 2, shape, thing);
      if (!hit) {
        inside.delete(thing);
        continue;
      }
      if (fresh) inside.add(thing);
      if (inside.has(thing)) continue;
      const { overlap, nx, ny } = hit;
      const closing = Math.max(0, -(state.vx * nx + state.vy * ny));
      const bounce = closing * (1 + BOUNCE);
      push({ dx: nx * overlap, dy: ny * overlap, dvx: nx * bounce, dvy: ny * bounce });
    }
    for (const loop of near(state.x, state.y)) {
      if (loop.hit) continue;
      const moving = Math.hypot(state.vx, state.vy);
      if (moving < STILL || !touch(body, LOOP_RADIUS + size.width / 2, loop.thing)) continue;
      loop.hit = true;
      sliding.add(loop);
      // It goes the way the car goes, a little away from the car's middle.
      const away = Math.hypot(loop.thing.x - state.x, loop.thing.y - state.y) || 1;
      const x = state.vx / moving + (loop.thing.x - state.x) / away / 2;
      const y = state.vy / moving + (loop.thing.y - state.y) / away / 2;
      const length = Math.hypot(x, y) || 1;
      const far = Math.min(FARTHEST, 0.2 + moving * 0.2);
      const speed = (2 * far) / SLIDE_TIME;
      loop.vx = (x / length) * speed;
      loop.vy = (y / length) * speed;
      loop.slow = speed / SLIDE_TIME;
      const lost = DRAG * state.speed;
      push({
        dx: 0,
        dy: 0,
        dvx: -lost * Math.sin(state.heading),
        dvy: lost * Math.cos(state.heading),
      });
    }
  }

  // One step of a fall, as a car's: it drifts on, slowing to a stop, and shrinks to nothing.
  function fall(/** @type {typeof loops[number]} */ loop) {
    loop.fall += 1;
    const slow = 1 - loop.fall / FALL_STEPS;
    loop.thing.x += loop.vx * slow * STEP;
    loop.thing.y += loop.vy * slow * STEP;
    loop.thing.scale = slow;
    if (loop.fall === FALL_STEPS) sliding.delete(loop);
  }

  return {
    /** @param {Car[]} cars */
    step(cars) {
      for (const car of cars) drive(car);
      for (const loop of sliding) {
        if (loop.thing.scale !== undefined) {
          moved += 1;
          fall(loop);
          continue;
        }
        const speed = Math.hypot(loop.vx, loop.vy);
        if (speed === 0) {
          sliding.delete(loop);
          continue;
        }
        moved += 1;
        const next = Math.max(0, speed - loop.slow * STEP);
        const share = next / speed;
        // Half the step at each speed: it stops within the distance it was given.
        loop.thing.x += loop.vx * ((1 + share) / 2) * STEP;
        loop.thing.y += loop.vy * ((1 + share) / 2) * STEP;
        loop.vx *= share;
        loop.vy *= share;
        // Over the edge: it falls from here, at the speed it has.
        if (offTable(track, loop.thing.x, loop.thing.y)) loop.thing.scale = 1;
      }
    },
    reset() {
      things.forEach((thing, i) => Object.assign(thing, start[i]));
      for (const loop of loops) {
        delete loop.thing.scale;
        Object.assign(loop, { hit: false, vx: 0, vy: 0, slow: 0, fall: 0 });
      }
      sliding.clear();
      under = new WeakMap();
      moved += 1;
    },
    moved: () => moved,
    /** Every solid thing and loop where it is now, in a fixed order. */
    objects: () => /** @type {readonly Readonly<Thing>[]} */ (things),
  };
}
