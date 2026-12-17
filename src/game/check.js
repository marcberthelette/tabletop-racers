// The check of a run (spec 09-02, part b): is this ghost a drive the game's rules allow, on this
// track, finishing at the time claimed? Pure, and used by the server; it never re-runs the race
// (the ghost holds positions, not buttons), it tests the recording against the car's own data.
//
// The ghost is the car every second step, rounded: a position to 0.01 tile, the heading to a
// thousandth of a turn, the size to 0.01. Every test below allows the rounding and nothing more.
// A bound that handling can pass in an honest run, a drift for one, is not tested: speeding up is
// tested from a standing start (the start, and after each fall), where the car's acceleration
// limits how far it can have gone, and nowhere a drift could look like speeding up.
//
// A careful fake can still pass: one that drives the track by the rules, at the limits.
import { TOY_CAR } from "./cars.js?v=6ca1e82";
import { STEP, offTable, onRoad, startPose } from "./drive.js?v=6ca1e82";
import { EVERY, FIELDS, TURN } from "./ghost.js?v=6ca1e82";
import { FALL_STEPS, GONE_STEPS, respawnPose } from "./race.js?v=6ca1e82";
import { checkTrack } from "./track.js?v=6ca1e82";
import { BREAKFAST } from "./worlds.js?v=6ca1e82";

/** Changed when this check changes what it accepts: entries record the version they passed. */
export const CHECK_VERSION = 1;

/** Half a rounding step, in tiles: positions are kept to 0.01. */
const HALF = 0.005;
/** The most two rounded positions can differ from the true distance between them. */
const POSITION = 2 * HALF * Math.SQRT2 + 0.0005;
/** A position against a computed one: the rounding, and a step of a car just set down. */
const PLACE = 0.02;
/** Rounding of a heading, in thousandths of a turn, for two samples. */
const TURNING = 1.5;
/** How many samples a fall shrinks the car over, and how long it then is gone. */
const SHRINK = FALL_STEPS;
const RESPAWN = FALL_STEPS + GONE_STEPS;

/** @param {number} a @param {number} b the shorter way round, in thousandths of a turn */
const turnBetween = (a, b) => ((((a - b + TURN / 2) % TURN) + TURN) % TURN) - TURN / 2;

/**
 * @typedef {{ ok: true } | { ok: false, reason: string }} Verdict
 * @param {{ track: import("./track.js?v=6ca1e82").Track, mode: import("./track.js?v=6ca1e82").Mode, laps: number,
 *   time: number, samples: Int16Array, car?: import("./cars.js?v=6ca1e82").Car,
 *   world?: import("./worlds.js?v=6ca1e82").World }} run the samples in the track's own coordinates
 * @returns {Verdict}
 */
export function checkRun({ track, mode, laps, time, samples, car = TOY_CAR, world = BREAKFAST }) {
  /** @param {string} reason @returns {Verdict} */
  const refuse = (reason) => ({ ok: false, reason });
  const n = samples.length / FIELDS;
  if (!Number.isInteger(n) || n !== Math.floor(time / EVERY) + 1) return refuse("length");
  const result = checkTrack(track, mode);
  if (!result.ok) return refuse("track");
  const { path } = result;
  const last = path.length - 1;
  const target = mode === "laps" ? laps : 1;

  const x = (/** @type {number} */ i) => samples[i * FIELDS] / 100;
  const y = (/** @type {number} */ i) => samples[i * FIELDS + 1] / 100;
  const heading = (/** @type {number} */ i) => samples[i * FIELDS + 2];
  const scale = (/** @type {number} */ i) => samples[i * FIELDS + 3];
  const gap = (/** @type {number} */ a, /** @type {number} */ b) =>
    Math.hypot(x(a) - x(b), y(a) - y(b));
  const clock = (/** @type {number} */ i) => i * EVERY;

  const top = car.topSpeed * world.surface.road.speed;
  const slow = car.topSpeed * world.surface.offRoad.speed;
  const reach = (/** @type {number} */ steps) => top * steps * STEP;
  /** The most the heading changes in this many steps, in thousandths of a turn. */
  const swing = (/** @type {number} */ steps) =>
    ((car.turnRate * Math.max(1, car.driftTurn) * steps * STEP) / (2 * Math.PI)) * TURN;
  /** The most a car can have gone from standing in this many steps. */
  const sprint = (/** @type {number} */ steps) => {
    const t = steps * STEP;
    const to = top / car.acceleration;
    return t <= to ? (car.acceleration * t * t) / 2 : (top * to) / 2 + top * (t - to);
  };
  // The slowest the car's movement catches up with its speed, per step (a drift is the slowest).
  const catching = car.grip * world.surface.offRoad.grip * car.driftGrip * STEP;

  // The start: the car is where the race puts it, standing, at its size.
  const start = startPose(track, mode);
  const startTurn = Math.round(((((start.heading / (2 * Math.PI)) % 1) + 1) % 1) * TURN) % TURN;
  if (
    Math.abs(x(0) - start.x) > PLACE ||
    Math.abs(y(0) - start.y) > PLACE ||
    Math.abs(turnBetween(heading(0), startTurn)) > TURNING ||
    scale(0) !== 100
  ) {
    return refuse("start");
  }

  // Progress, as the race counts it, on the samples and the middle of each pair of them.
  const MARGIN = HALF + 0.001;
  const line = mode === "laps" ? path[0] : path[last];
  const [from, to] = mode === "laps" ? [path[0], path[1]] : [path[last - 1], path[last]];
  const along = (/** @type {number} */ px, /** @type {number} */ py) =>
    (px - line.x - 0.5) * (to.x - from.x) + (py - line.y - 0.5) * (to.y - from.y);
  const inside = (
    /** @type {{ x: number, y: number }} */ tile,
    /** @type {number} */ px,
    /** @type {number} */ py,
    /** @type {number} */ m,
  ) => px >= tile.x - m && px < tile.x + 1 + m && py >= tile.y - m && py < tile.y + 1 + m;
  // What the race has counted is known only to within the rounding: a car a hair from a tile's
  // edge may or may not have passed it. So there are possible states, each the next tile to pass
  // and the laps done, and a point that is close to an edge splits one into two.
  /** @typedef {{ next: number, laps: number }} Progress */
  /** @type {Map<number, Progress>} */
  let states = new Map([[1, { next: 1, laps: 0 }]]);
  const keyed = (/** @type {Progress[]} */ list) =>
    new Map(list.map((p) => [p.next + p.laps * 1000, p]));
  let before = along(x(0), y(0));
  /**
   * Count the car at this point. A lap counts when the car goes from behind the line to past it
   * with every tile passed; a car that only touches the line and turns back has not crossed.
   * @param {number} px @param {number} py
   */
  const visit = (px, py) => {
    const now = along(px, py);
    /** @type {Progress[]} */
    const found = [];
    for (const { next, laps } of states.values()) {
      /** @type {number[]} */
      let options = [next];
      if (next <= last) {
        if (inside(path[next], px, py, -MARGIN)) options = [next + 1];
        else if (inside(path[next], px, py, MARGIN)) options = [next, next + 1];
      }
      for (const nx of options) {
        const sure = nx > last && inside(line, px, py, -MARGIN) && before < -MARGIN && now > MARGIN;
        const maybe =
          nx > last && inside(line, px, py, MARGIN) && before <= MARGIN && now >= -MARGIN;
        if (!sure) found.push({ next: nx, laps });
        if (maybe) found.push({ next: 1, laps: laps + 1 });
      }
    }
    states = keyed(found);
    before = now;
  };

  /** Drive state: samples from `base` on belong to one stretch of driving from a standstill. */
  let falling = false;
  let base = 0;
  let baseSteps = 0;
  let fallStart = 0;
  /** @type {Progress[]} */
  let atFall = [];
  let off = 0;
  /** The index of the sample the car first fell at, or the one before it. */
  let fellAt = 0;

  for (let i = 1; i < n; i++) {
    const t = clock(i);
    const size = scale(i);
    if (!falling && size === 100) {
      // Driving. The car cannot have gone further than its top speed allows, in one pair of
      // samples or in any run of them; nor turned faster than it turns.
      if (gap(i - 1, i) > reach(EVERY) + POSITION) return refuse("speed");
      for (const k of [2, 4, 8, 16]) {
        if (i - k >= base && gap(i - k, i) > reach(k * EVERY) + POSITION) return refuse("speed");
      }
      if (Math.abs(turnBetween(heading(i), heading(i - 1))) > swing(EVERY) + TURNING) {
        return refuse("turn");
      }
      for (const k of [4, 8]) {
        if (
          i - k >= base &&
          Math.abs(turnBetween(heading(i), heading(i - k))) > swing(k * EVERY) + TURNING
        ) {
          return refuse("turn");
        }
      }
      // Speeding up: from a standstill the car goes only so far in so long.
      if (gap(base, i) > sprint(t - baseSteps + 2) + POSITION) return refuse("sprint");
      // Off the road the top speed is lower: the car slows to it over the next second or two.
      const clearly = [
        [0, 0],
        [0.02, 0],
        [-0.02, 0],
        [0, 0.02],
        [0, -0.02],
      ].every(([dx, dy]) => !onRoad(track, x(i) + dx, y(i) + dy));
      off = clearly ? off + 1 : 0;
      if (off >= 9 && i - 8 >= base) {
        const aged = 2 * (off - 9);
        const allowed = slow + (top - slow) * (1 - catching) ** aged;
        if (gap(i - 8, i) > allowed * 8 * EVERY * STEP + POSITION) return refuse("grass");
      }
      const midX = (x(i - 1) + x(i)) / 2;
      const midY = (y(i - 1) + y(i)) / 2;
      // Before the last pair of samples the race must not be over.
      if (i === n - 1) {
        states = keyed([...states.values()].filter((p) => p.laps < target));
        if (states.size === 0) return refuse("time");
      }
      visit(midX, midY);
      visit(x(i), y(i));
    } else if (!falling) {
      // The first sample of a fall: the car has left the table and shrinks, and spins.
      const f = Math.round((100 - size) * (SHRINK / 100));
      const began = t - f;
      if (f < 1 || f > SHRINK || began < clock(i - 1) - EVERY) return refuse("fall");
      if (gap(i - 1, i) > reach(EVERY) + POSITION) return refuse("speed");
      const out = (/** @type {number} */ k) =>
        offTable(track, x(k) - 0.011, y(k) - 0.011) || offTable(track, x(k) + 0.011, y(k) + 0.011);
      if (!out(i) && !out(i - 1)) return refuse("fall");
      falling = true;
      fallStart = began;
      visit((x(i - 1) + x(i)) / 2, (y(i - 1) + y(i)) / 2);
      atFall = [...states.values()];
      fellAt = i;
    } else {
      // Falling: shrinking and spinning for a second, then gone for half of one, then back.
      const f = t - fallStart;
      if (size === 100) {
        if (f < RESPAWN - 2 || f > RESPAWN + 3) return refuse("fall");
        /** @type {Progress[]} */
        const placed = [];
        for (const { next, laps } of atFall) {
          const pose = respawnPose(path, mode, next);
          const turned = Math.round(((((pose.heading / (2 * Math.PI)) % 1) + 1) % 1) * TURN) % TURN;
          if (
            Math.abs(x(i) - pose.x) <= PLACE &&
            Math.abs(y(i) - pose.y) <= PLACE &&
            Math.abs(turnBetween(heading(i), turned)) <= TURNING + 1
          ) {
            placed.push({ next: pose.next, laps });
          }
        }
        if (placed.length === 0) return refuse("respawn");
        states = keyed(placed);
        falling = false;
        base = i;
        baseSteps = t - 1;
        off = 0;
        before = along(x(i), y(i));
      } else {
        if (f > RESPAWN + 3) return refuse("fall");
        if (gap(i - 1, i) > reach(EVERY) + POSITION) return refuse("speed");
        if (f <= SHRINK) {
          const want = 100 * (1 - f / SHRINK);
          if (Math.abs(size - want) > 3.5) return refuse("fall");
          if (i - 1 > fellAt) {
            const spin = turnBetween(heading(i), heading(i - 1));
            if (Math.abs(spin - (EVERY * TURN) / SHRINK) > 3) return refuse("fall");
          }
        } else {
          if (size > 1) return refuse("fall");
          if (scale(i - 1) <= 1 && gap(i - 1, i) > PLACE) return refuse("fall");
        }
      }
    }
  }
  if (falling) return refuse("fall");

  // The finish: the race ends in the step the car crosses the line the last time. With an even
  // time that is the last sample; with an odd one it is the step after it, so the car must be at
  // the line, just before it. A car that is exactly on the line rounds to nothing either side.
  const k = n - 1;
  const now = along(x(k), y(k));
  const odd = time % EVERY === 1;
  const lowest = odd ? -(reach(1) + POSITION) : -MARGIN;
  const highest = odd ? MARGIN : reach(1) + POSITION;
  // With an odd time the car is still a step short of the line's tile as well.
  const room = odd ? reach(1) + POSITION : MARGIN;
  const atLine = inside(line, x(k), y(k), room) && now >= lowest && now <= highest;
  let nearest = 0;
  for (const { next, laps } of states.values()) {
    if (laps === target) return { ok: true };
    if (laps === target - 1 && next > last && atLine) return { ok: true };
    nearest = Math.max(nearest, laps);
  }
  return refuse(nearest < target ? "laps" : "time");
}
