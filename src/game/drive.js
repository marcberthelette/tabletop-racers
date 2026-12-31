// Driving one car on a tile track: arcade handling on a fixed clock. Pure rules: no browser,
// clock or chance, so the same inputs always give the same drive.
import { RAMP_HALF, borders, footprint, isWide, jumpParts, ports, sizeOf } from "./pieces.js";
import { createSolidContacts } from "./solid-contacts.js";
import { SPOT_TYPES, isObjectKind, liveSpots } from "./spots.js";
import { STEP as STEP_OF, checkTrack, edges } from "./track.js";
import { BREAKFAST } from "./worlds.js";

export const STEP = 1 / 60;
/** Off the road on the breakfast table, the top speed is this share of normal (A-002). */
export const OFF_ROAD = BREAKFAST.surface.offRoad.speed;
/** The slide angle past which the car counts as sliding: 25 degrees, past what any ordinary turn gives. */
export const SLIDE = (25 * Math.PI) / 180;
/** How long a turn must be held at top speed for the drift to be complete: 0.3 s, in steps. */
const HOLD = 18;
/** The share of grip a car has left while it skids from a knock. */
const SKID_GRIP = 0.2;
/** The drift starts above this share of top speed and is complete at top speed. */
const FAST = 0.5;
/** Half the width of the road lane, in tiles. */
const LANE = 0.25;
/** The share of a car's top speed, towards the far ramp, that takes it over a jump (spec 32-02). */
export const TAKE_OFF = 0.5;

/**
 * @typedef {import("./track.js").Track} Track
 * @typedef {import("./track.js").Mode} Mode
 * @typedef {import("./cars.js").Car} Car
 * @typedef {{ x: number, y: number, heading: number }} Pose heading in radians, 0 north, clockwise
 * @typedef {{ left: boolean, right: boolean, gas: boolean, brake: boolean }} Controls
 * @typedef {Pose & { tick: number, speed: number, vx: number, vy: number, falling: boolean,
 *   scale: number, hold: number, slide: number, sliding: boolean, slideSteps: number,
 *   boost: number, skid: number, air: number }} DriveState air: 0 on the ground, else the share of
 *   a jump's flight done, above 0; falling and scale:
 *   off the table and how big it is drawn; hold: steps a turn has been held, up to 0.3 s; slide:
 *   the angle between where the car points and where it moves, in radians; sliding: past SLIDE; slideSteps: steps
 *   sliding in a row; boost: steps of boost left; skid: steps of loose tyres left after a knock
 */

// Edge midpoints of a tile, north, east, south, west, from its top-left corner.
const MID = [
  [0.5, 0],
  [1, 0.5],
  [0.5, 1],
  [0, 0.5],
];

/**
 * @typedef {{ tile: import("./track.js").Tile, outline: { x: number, y: number }[] | null }} Covering
 *   the piece on a cell, with the outline of its road when it is bigger than the cell
 * @type {WeakMap<Track, Map<string, Covering>>}
 */
const covered = new WeakMap();

/** Every cell's piece, worked out once for a track. @param {Track} track */
function cellsOf(track) {
  let cells = covered.get(track);
  if (!cells) {
    cells = new Map();
    for (const tile of track.tiles) {
      let outline = null;
      if (isWide(tile.type)) {
        const [left, right] = borders(tile);
        outline = [...left, ...right.reverse()];
      }
      for (const c of footprint(tile)) cells.set(`${c.x},${c.y}`, { tile, outline });
    }
    covered.set(track, cells);
  }
  return cells;
}

/**
 * Each ramp of every jump, by its cell: its middle, the gap it faces and the way from it to the
 * far ramp.
 * @type {WeakMap<Track, Map<string, { x: number, y: number, gap: string, dx: number, dy: number }>>}
 */
const ramped = new WeakMap();

/** @param {Track} track */
function rampsOf(track) {
  let found = ramped.get(track);
  if (!found) {
    found = new Map();
    for (const tile of track.tiles) {
      if (tile.type !== "jump") continue;
      const { ramps, gap } = jumpParts(tile);
      for (const ramp of ramps) {
        found.set(`${ramp.x},${ramp.y}`, {
          x: ramp.x + 0.5,
          y: ramp.y + 0.5,
          gap: `${gap.x},${gap.y}`,
          dx: gap.x - ramp.x,
          dy: gap.y - ramp.y,
        });
      }
    }
    ramped.set(track, found);
  }
  return found;
}

/** @param {{ x: number, y: number }} p */
const cellKey = ({ x, y }) => `${Math.floor(x)},${Math.floor(y)}`;

/** Whether a point is inside a closed line of points. @param {{ x: number, y: number }[]} line */
function within(line, /** @type {number} */ x, /** @type {number} */ y) {
  let inside = false;
  for (let i = 0, j = line.length - 1; i < line.length; j = i++) {
    const [a, b] = [line[i], line[j]];
    if (a.y > y !== b.y > y && x < a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y)) inside = !inside;
  }
  return inside;
}

/**
 * Whether (x, y), in tiles, is on the road: a lane down the middle of a tile, round its curves.
 * @param {Track} track
 * @param {number} x
 * @param {number} y
 */
export function onRoad(track, x, y) {
  const tx = Math.floor(x);
  const ty = Math.floor(y);
  const found = cellsOf(track).get(`${tx},${ty}`);
  if (!found) return false;
  const { tile, outline } = found;
  if (outline) return within(outline, x, y);
  const u = x - tx;
  const v = y - ty;
  if (tile.type === "junction") {
    // Its straight road and its side road, each as a piece of its own would be.
    const [stem, straight, side] = ports(tile).map((p) => p.dir);
    return arms([stem, straight], u, v) || bend([stem, side], u, v);
  }
  const open = edges(tile);
  return tile.type === "curve" ? bend(open, u, v) : arms(open, u, v);
}

/** A quarter circle round the corner between two open edges. */
function bend(/** @type {number[]} */ open, /** @type {number} */ u, /** @type {number} */ v) {
  const cx = open.includes(1) ? 1 : 0;
  const cy = open.includes(2) ? 1 : 0;
  return Math.abs(Math.hypot(u - cx, v - cy) - 0.5) <= LANE;
}

/** A lane from the middle of the tile to each open edge. */
function arms(/** @type {number[]} */ open, /** @type {number} */ u, /** @type {number} */ v) {
  return open.some((d) => {
    const [ex, ey] = MID[d];
    const t = Math.max(0, Math.min(1, ((u - 0.5) * (ex - 0.5) + (v - 0.5) * (ey - 0.5)) / 0.25));
    return Math.hypot(u - (0.5 + t * (ex - 0.5)), v - (0.5 + t * (ey - 0.5))) <= LANE;
  });
}

const SPOT = new Map(SPOT_TYPES.map((t) => [t.type, t]));

/**
 * The spills at (x, y), on the road or off it (spec 30-02): each kind once.
 * @param {Track} track @param {number} x @param {number} y
 * @returns {import("./worlds.js").SurfaceItem[]}
 */
export function surfaceUnder(track, x, y) {
  /** @type {import("./worlds.js").SurfaceItem[]} */
  const found = [];
  for (const spot of liveSpots(track)) {
    const type = /** @type {typeof SPOT_TYPES[number]} */ (SPOT.get(spot.type));
    // No live spot is juice (spec 38-05).
    const kind = /** @type {import("./worlds.js").SurfaceItem | "cup" | "cereal"} */ (type.kind);
    if (isObjectKind(kind) || kind === "cup" || kind === "cereal" || found.includes(kind)) continue;
    const circles = type.circles ?? [];
    if (circles.some(([dx, dy, r]) => Math.hypot(x - spot.x - dx, y - spot.y - dy) <= r)) {
      found.push(kind);
    }
  }
  return found;
}

/** The steps a speed boost on the road lasts once the car has left it (spec 28-01). */
const PICKUP_STEPS = 90;

/** Whether (x, y) is on the road of a piece with a speed boost. @param {Track} track @param {number} x @param {number} y */
const onBoost = (track, x, y) =>
  cellsOf(track).get(`${Math.floor(x)},${Math.floor(y)}`)?.tile.item === "boost" &&
  onRoad(track, x, y);

/**
 * Whether (x, y), in tiles, is off the table: strictly outside the grid, whose edge is the table's.
 * @param {Track} track
 * @param {number} x
 * @param {number} y
 */
export function offTable(track, x, y) {
  return x < 0 || x > track.cols || y < 0 || y > track.rows;
}

/**
 * The car's place at the start: the middle of the start tile, facing the race direction.
 * @param {Track} track a track that is valid for `mode`
 * @param {Mode} mode
 * @returns {Pose}
 */
export function startPose(track, mode) {
  const result = checkTrack(track, mode);
  if (!result.ok) throw new Error("startPose needs a valid track");
  const [first] = result.path;
  const out = result.links[0].out?.dir ?? 0;
  // The middle of the whole piece: the start/finish on the wide road is two cells across.
  const { cols, rows } = sizeOf(first);
  return {
    x: first.x + cols / 2,
    y: first.y + rows / 2,
    heading: Math.atan2(STEP_OF[out][0], -STEP_OF[out][1]),
  };
}

/**
 * @param {{ track: Track, car: Car, start: Pose, world?: import("./worlds.js").World,
 *   assist?: boolean, solids?: import("./solids.js").Solid[] }} setup the world's surfaces set grip
 *   and top speed on and off the road; the breakfast table by default. `assist`: a computer's car,
 *   which always clears a jump. `solids`: the posts and walls it bounces off (spec 38-02)
 * @returns {{ state: DriveState, step: (controls: Controls) => void,
 *   push: (push: import("./collision.js").Push) => void, boost: () => void, reset: () => void }}
 */
export function createDrive({ track, car, start, world = BREAKFAST, assist = false, solids = [] }) {
  /** @type {DriveState} */
  const state = {
    tick: 0,
    ...start,
    speed: 0,
    vx: 0,
    vy: 0,
    falling: false,
    scale: 1,
    hold: 0,
    slide: 0,
    sliding: false,
    slideSteps: 0,
    boost: 0,
    skid: 0,
    air: 0,
  };
  const ramps = rampsOf(track);
  const contacts = createSolidContacts(solids, car);
  /** Where the flight it is on started, and the way to the far ramp. */
  let flight = { x: 0, y: 0, dx: 0, dy: 0 };
  const reverse = -car.topSpeed / 3;
  /** Whether the brake was held in the last step. */
  let braked = false;
  /** @param {number} value @param {number} target @param {number} by */
  const towards = (value, target, by) =>
    value < target ? Math.min(target, value + by) : Math.max(target, value - by);

  /**
   * The ground under the car now: its shares of grip and top speed, and, where a spill is the
   * lowest, how fast a car loses the speed it may not keep. An open table is road all over.
   * @returns {import("./worlds.js").Surface}
   */
  const ground = () => {
    const { road, offRoad } = world.surface;
    const under = track.open === true || onRoad(track, state.x, state.y) ? road : offRoad;
    let { grip, speed } = under;
    /** @type {number | undefined} */
    let slow;
    for (const item of surfaceUnder(track, state.x, state.y)) {
      const spill = world.spills[item];
      grip = Math.min(grip, road.grip * spill.grip);
      if (road.speed * spill.speed < speed) {
        speed = road.speed * spill.speed;
        slow = spill.slow ?? car.braking;
      }
    }
    return { grip, speed, ...(slow !== undefined && { slow }) };
  };
  const top = (/** @type {number} */ share) =>
    share * car.topSpeed * (state.boost > 0 ? car.boostSpeed : 1);

  /** A car that has just crossed from a ramp into its gap fast enough leaves the ground. */
  const takeOff = (/** @type {{ x: number, y: number }} */ from) => {
    const ramp = ramps.get(cellKey(from));
    if (!ramp || cellKey(state) !== ramp.gap) return;
    const { dx, dy } = ramp;
    // Only a car between the ramp's sides goes up it.
    if (Math.abs((state.y - ramp.y) * dx - (state.x - ramp.x) * dy) >= RAMP_HALF) return;
    let toward = state.vx * dx + state.vy * dy;
    const needed = TAKE_OFF * car.topSpeed;
    if (assist && toward > 0) {
      // A computer's car leaves straight and fast enough.
      toward = Math.max(toward, needed);
      state.vx = dx * toward;
      state.vy = dy * toward;
      state.heading = Math.atan2(dx, -dy);
      state.speed = Math.max(state.speed, toward);
    }
    if (toward < needed) return;
    flight = { x: state.x, y: state.y, dx, dy };
    state.air = Number.EPSILON;
    state.sliding = false;
    state.slideSteps = 0;
  };

  /** Its velocity changes and it moves; its speed takes the part along its heading. */
  const knock = (/** @type {import("./collision.js").Push} */ { dx, dy, dvx, dvy }) => {
    state.x += dx;
    state.y += dy;
    state.vx += dvx;
    state.vy += dvy;
    const along = dvx * Math.sin(state.heading) - dvy * Math.cos(state.heading);
    const speed = state.speed + along;
    state.speed =
      along > 0
        ? Math.min(speed, Math.max(state.speed, top(ground().speed)))
        : Math.max(speed, Math.min(state.speed, reverse));
  };

  /** Bounce off the posts and walls met on the way from `from`. */
  const collide = (/** @type {{ x: number, y: number }} */ from) => {
    for (const hit of contacts.hits(state, from)) knock(hit);
  };

  /** One step in the air: nothing steers or slows the car until it has flown a tile. */
  const fly = () => {
    contacts.clear();
    state.x += state.vx * STEP;
    state.y += state.vy * STEP;
    const flown = (state.x - flight.x) * flight.dx + (state.y - flight.y) * flight.dy;
    state.air = flown < 1 ? Math.max(Number.EPSILON, flown) : 0;
  };

  return {
    state,
    /** Take a random boost (spec 30-03): what driving over a speed boost does. */
    boost() {
      state.boost = Math.max(state.boost, PICKUP_STEPS);
      if (!braked && state.speed > 0) state.speed = Math.max(state.speed, top(ground().speed));
    },
    /**
     * Take a hit (spec 23-01): the car moves and its velocity changes. Its speed takes the part
     * along its heading, which never carries it past its top speeds; the heading does not turn.
     */
    push(by) {
      if (state.air > 0) return;
      state.skid = Math.max(state.skid, by.skid ?? 0);
      const from = { x: state.x, y: state.y };
      knock(by);
      // A knock cannot carry the car through a wall, and one off a ramp into the gap takes off
      // like any other crossing.
      collide(from);
      takeOff(from);
    },
    /** The car has been moved: what it overlaps now does not stop it. */
    reset: () => contacts.clear(),
    /** Advance one step of the fixed clock. */
    step({ left, right, gas, brake }) {
      const dt = STEP;
      state.tick += 1;
      braked = brake;
      if (state.air > 0) {
        fly();
        return;
      }
      const surface = ground();
      // A speed boost on the road gives its whole time again, and never shortens a longer one.
      const pickup = onBoost(track, state.x, state.y);
      if (pickup) state.boost = Math.max(state.boost, PICKUP_STEPS);
      // A boost lifts the top speed on any ground; its steps count down as they are used.
      const limit = top(surface.speed);
      if (state.boost > 0 && !pickup) state.boost -= 1;

      // Off the road the gas holds a car to the limit at once; on a spill it is slowed down to it.
      if (gas && !brake)
        state.speed = Math.min(
          surface.slow ? Math.max(limit, state.speed) : limit,
          state.speed + car.acceleration * dt,
        );
      else if (brake && !gas && state.speed > 0)
        state.speed = Math.max(0, state.speed - car.braking * dt);
      else if (brake && !gas) state.speed = Math.max(reverse, state.speed - car.acceleration * dt);
      else state.speed = towards(state.speed, 0, car.coasting * dt);
      // Driving forward over a speed boost jumps to the boosted top speed; braking does not.
      if (pickup && !brake && state.speed > 0) state.speed = Math.max(state.speed, limit);
      // Too fast for the ground under it (it just left the road): slow down as hard as a brake.
      if (state.speed > limit)
        state.speed = Math.max(limit, state.speed - (surface.slow ?? car.braking) * dt);

      // Steering turns the car only while it moves, less at very low speed, and backwards in reverse.
      const steer = (right ? 1 : 0) - (left ? 1 : 0);
      // A turn held at speed builds into a drift over about 0.3 s; a flick from one side to the
      // other keeps it, and no steering (or both) lets it go again at the same rate.
      state.hold = steer === 0 ? Math.max(0, state.hold - 1) : Math.min(HOLD, state.hold + 1);
      const quick = Math.max(0, Math.min(1, (state.speed / car.topSpeed - FAST) / (1 - FAST)));
      const drift = (state.hold / HOLD) * quick;
      const grip = Math.min(1, Math.abs(state.speed) / (car.topSpeed / 3));
      const turn = car.turnRate * (1 + drift * (car.driftTurn - 1));
      state.heading += steer * turn * grip * Math.sign(state.speed) * dt;

      // The car's movement lags behind where it points: that lag is the slide, and grip removes it.
      const wantX = Math.sin(state.heading) * state.speed;
      const wantY = -Math.cos(state.heading) * state.speed;
      const loose = state.skid > 0;
      if (loose) state.skid -= 1;
      const hold = car.grip * surface.grip * (loose ? SKID_GRIP : 1);
      const keep = Math.min(1, hold * (1 - drift * (1 - car.driftGrip)) * dt);
      state.vx += (wantX - state.vx) * keep;
      state.vy += (wantY - state.vy) * keep;
      if (Math.hypot(wantX - state.vx, wantY - state.vy) < 1e-6) {
        state.vx = wantX;
        state.vy = wantY;
      }

      // The slide: how far where it moves is from where it points (or from behind, in reverse).
      const moving = Math.hypot(state.vx, state.vy);
      if (moving < 0.05) state.slide = 0;
      else {
        const off =
          Math.atan2(state.vx, -state.vy) - state.heading - (state.speed < 0 ? Math.PI : 0);
        state.slide = Math.abs(Math.atan2(Math.sin(off), Math.cos(off)));
      }
      const wasSliding = state.sliding;
      state.sliding = state.slide > SLIDE;
      // A slide held long enough, ended at speed, pays back a boost. Stopping or reversing
      // cancels the count; a new boost refreshes the old one, it never adds.
      // A skid from a knock is not the driver's slide: it earns nothing.
      if (loose) state.slideSteps = 0;
      else if (state.sliding && state.speed > 0) state.slideSteps += 1;
      else {
        if (
          wasSliding &&
          state.speed > FAST * car.topSpeed &&
          state.slideSteps >= car.boostAfter &&
          car.boostSteps > 0
        )
          state.boost = Math.max(state.boost, car.boostSteps);
        state.slideSteps = 0;
      }
      if (state.speed > 0)
        state.speed = Math.max(0, state.speed - car.driftDrag * Math.sin(state.slide) * dt);

      // No wall at the grid's edge: it is the table's, and the race decides when the car falls.
      const from = { x: state.x, y: state.y };
      state.x += state.vx * dt;
      state.y += state.vy * dt;
      collide(from);
      takeOff(from);
    },
  };
}
