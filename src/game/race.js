// A race against the clock: the countdown, the timer in game steps, and progress gate by gate
// (spec 36-02).
// Pure rules: the same controls step for step give the same times.
import { STEP, createDrive, offTable, startPose } from "./drive.js";
import { gridPose } from "./grid.js";
import {
  courseOfRoad,
  crossesGate,
  gatePlaces,
  nothingPassed,
  passGate,
  pieceAt,
  waiting,
} from "./gates.js";
import { countPieces, sideAt } from "./ways.js";
import { footprint, halfway, isWide, lane } from "./pieces.js";
import { STEP as DIRECTIONS, checkTrack } from "./track.js";

/** Steps of countdown: 3 seconds at 60 steps a second, the time the five lights take. */
export const COUNTDOWN = 180;
/** Steps between one start light and the next: half a second, so the fifth is lit at 2.5 seconds. */
export const LIGHT_STEP = 30;
/** Steps "Missed a checkpoint" shows for: about 2 seconds. */
export const MISSED_FOR = 120;
/** Steps a fall takes: the car spins once and shrinks to nothing, about 1 second. */
export const FALL_STEPS = 60;
/** Steps with no car after a fall, before it comes back on the road: about half a second. */
export const GONE_STEPS = 30;
/**
 * How much wider than a player's a computer car takes a gate, in tiles: it runs wide in bends, and
 * its times go on no board.
 */
const ASSIST_SLACK = 0.25;

/**
 * @typedef {"countdown" | "racing" | "finished"} Phase
 * @typedef {object} RaceState
 * @property {Phase} phase
 * @property {import("./track.js").Mode} mode
 * @property {number} countdown steps left before Go
 * @property {number} time steps since Go
 * @property {number} laps laps to race; 1 for A to B
 * @property {number} lap laps counted so far
 * @property {number} next place in the path of the next gate on the main way, or the path's length
 *   when none is left
 * @property {number} sideNext at a split, the same on the side way (spec 32-11)
 * @property {0 | 1} way of the last gate counted: 0 the main way, 1 a side way
 * @property {import("./gates.js").Passed} passed the gates counted this lap
 * @property {number} last the place of the last gate counted this lap, 0 for none
 * @property {{ next: number, sideNext: number }} road the car's count of the pieces it has driven,
 *   which computer cars steer by
 * @property {number[]} lapTimes steps each counted lap took
 * @property {number} missedUntil time until which "Missed a tile" shows
 * @property {number} fall steps since the car fell off the table; 0 when it is on it
 * @property {import("./drive.js").DriveState} car
 */

/**
 * Whether (x, y) is on a cell of a piece.
 * @param {import("./track.js").Tile} tile @param {number} x @param {number} y
 */
const covers = (tile, x, y) => footprint(tile).some((c) => c.x === x && c.y === y);

/** The tile when it is a cross, else null. @param {import("./track.js").Tile} tile */
const crossOf = (tile) => (tile.type === "cross" ? tile : null);

/**
 * The middle of the lane on a piece, facing the way the road takes through it.
 * Where a car comes back after a fall.
 * @param {import("./track.js").Tile} tile @param {import("./track.js").Link} link
 * @returns {{ x: number, y: number, heading: number }}
 */
export function poseOn(tile, link) {
  if (tile.type === "jump") {
    // On the far ramp, facing on.
    const out = /** @type {import("./pieces.js").Port} */ (link.out);
    const [dx, dy] = DIRECTIONS[out.dir];
    const [cell] = out.cells;
    return { x: cell.x + 0.5, y: cell.y + 0.5, heading: Math.atan2(dx, -dy) };
  }
  if (isWide(tile.type)) {
    const { point, heading } = halfway(lane(tile, link.in));
    return { ...point, heading };
  }
  const step = (/** @type {number} */ d) => ({ x: DIRECTIONS[d][0], y: DIRECTIONS[d][1] });
  const out = step(link.out?.dir ?? 0);
  const into = link.in ? step((link.in.dir + 2) % 4) : out;
  let x = tile.x + 0.5;
  let y = tile.y + 0.5;
  if (into.x !== out.x || into.y !== out.y) {
    // A curve: half a tile from the corner between its two open edges, towards the middle.
    x += (out.x - into.x) / 2 + ((into.x - out.x) * Math.SQRT1_2) / 2;
    y += (out.y - into.y) / 2 + ((into.y - out.y) * Math.SQRT1_2) / 2;
  }
  return { x, y, heading: Math.atan2(into.x + out.x, -(into.y + out.y)) };
}

/**
 * @param {{ track: import("./track.js").Track, mode: import("./track.js").Mode, laps: number,
 *   car: import("./cars.js").Car, world?: import("./worlds.js").World, place?: number,
 *   assist?: boolean }} options `place` is a start grid place (spec 23-05), for laps only;
 *   `assist` is a computer's car (spec 32-02)
 */
export function createRace({ track, mode, laps, car, world, place, assist }) {
  const check = checkTrack(track, mode);
  if (!check.ok) throw new Error("This track cannot be raced");
  const { path, links, sides } = check;
  const last = path.length - 1;
  const course = courseOfRoad(check, mode);
  const road = check;
  const grid = mode === "laps" && place !== undefined ? gridPose(path, place) : null;
  const drive = createDrive({
    track,
    car,
    start: grid ?? startPose(track, mode),
    world,
    assist,
  });

  // The line is across the middle of the start/finish tile, or of the finish tile. `along` is
  // how far past it the car is, in the direction the race crosses it.
  const line = mode === "laps" ? path[0] : path[last];
  const heading = mode === "laps" ? (links[0].out?.dir ?? 0) : ((links[last].in?.dir ?? 0) + 2) % 4;
  const [dx, dy] = DIRECTIONS[heading];
  /** @param {{ x: number, y: number }} p */
  const along = (p) => (p.x - line.x - 0.5) * dx + (p.y - line.y - 0.5) * dy;
  let lapStart = 0;
  // Off the line's tile since the race started or the line was last crossed: a wobble on the
  // start line is not a missed checkpoint.
  let away = false;
  /** The cross whose pass was counted last, until the car is off it (spec 32-07). @type {import("./track.js").Tile | null} */
  let held = null;
  // Behind the line on the grid: no gate counts before the first crossing, which is the start.
  let fromGrid = grid !== null && /** @type {number} */ (place) > 0;

  /** @type {RaceState} */
  const state = {
    phase: "countdown",
    mode,
    countdown: COUNTDOWN,
    time: 0,
    laps: mode === "laps" ? laps : 1,
    lap: 0,
    ...gatePlaces(course, nothingPassed()),
    way: 0,
    passed: nothingPassed(),
    last: 0,
    road: { next: 1, sideNext: 0 },
    lapTimes: [],
    missedUntil: 0,
    fall: 0,
    car: drive.state,
  };

  /**
   * The piece the car comes back on after a fall: the one just past the last gate counted, or the
   * one before when that is a jump or holds the finish line; the start when no gate has counted.
   */
  function backOn() {
    if (state.last === 0) return { side: null, index: 0 };
    const { side, index } = pieceAt(road, state.last);
    const way = side === null ? path : sides[side].path;
    const before =
      way[index].type === "jump" || (side === null && mode === "aToB" && index === last);
    if (!before) return { side, index };
    if (index > 0) return { side, index: index - 1 };
    return { side: null, index: sides[/** @type {number} */ (side)].split };
  }

  // Where the car comes back after a fall, in the lane, facing along the road.
  function respawn() {
    const { side, index } = backOn();
    const way = side === null ? { path, links } : sides[side];
    const tile = way.path[index];
    const place = poseOn(tile, way.links[index]);
    state.road =
      side === null
        ? { next: index + 1, sideNext: 0 }
        : { next: sides[side].split + 1, sideNext: index + 1 };
    held = crossOf(tile);
    Object.assign(state.car, {
      x: place.x,
      y: place.y,
      heading: place.heading,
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
    });
    state.fall = 0;
    fromGrid = false;
    if (tile === line) away = false;
  }

  // One step of a fall: the car drifts on, slowing to a stop, turns and shrinks; then it is gone.
  function falling() {
    state.fall += 1;
    const { car } = state;
    car.sliding = false;
    if (state.fall <= FALL_STEPS) {
      const slow = 1 - state.fall / FALL_STEPS;
      car.x += car.vx * slow * STEP;
      car.y += car.vy * slow * STEP;
      car.heading += (2 * Math.PI) / FALL_STEPS;
      car.scale = slow;
    }
    if (state.fall === FALL_STEPS + GONE_STEPS) respawn();
  }

  /** @param {import("./drive.js").Controls} controls */
  function step(controls) {
    if (state.phase === "finished") return;
    if (state.phase === "countdown") {
      state.countdown -= 1;
      if (state.countdown === 0) state.phase = "racing";
      return;
    }
    if (state.car.falling) {
      state.time += 1;
      falling();
      return;
    }
    const from = { x: state.car.x, y: state.car.y };
    const flying = state.car.air > 0;
    drive.step(controls);
    state.time += 1;
    moved(from, flying && state.car.air === 0);
  }

  /**
   * Take a hit (spec 23-01). It counts as driving does, and does nothing in the countdown, after
   * the finish or during a fall.
   * @param {import("./collision.js").Push} by
   */
  function push(by) {
    if (state.phase !== "racing" || state.car.falling || state.car.air > 0) return;
    const from = { x: state.car.x, y: state.car.y };
    drive.push(by);
    moved(from);
  }

  /** Take a random boost (spec 30-03): nothing in the countdown, after the finish or in a fall. */
  function boost() {
    if (state.phase === "racing" && !state.car.falling && state.car.air === 0) drive.boost();
  }

  /**
   * What follows the car having moved. In the air only gates count.
   * @param {{ x: number, y: number }} from where it was @param {boolean} [landed] from a jump
   */
  function moved(from, landed = false) {
    passGates(from);
    if (state.car.air > 0) return;
    // Progress first: crossing the line in the step the car leaves the table still counts.
    const finished = progress(along(from), landed);
    if (!finished && offTable(track, state.car.x, state.car.y)) {
      state.car.falling = true;
      state.car.boost = 0;
      state.car.slideSteps = 0;
    }
  }

  /** Count the gate waited for that the car has just crossed. @param {{ x: number, y: number }} from */
  function passGates(from) {
    if (fromGrid) return;
    for (const place of waiting(course, state.passed).places) {
      const line = /** @type {import("./gates.js").GateLine} */ (course.lines.get(place));
      if (!crossesGate(line, from, state.car, assist ? ASSIST_SLACK : 0)) continue;
      state.passed = /** @type {import("./gates.js").Passed} */ (
        passGate(course, state.passed, place)
      );
      state.last = place;
      state.way = place < path.length ? 0 : 1;
      Object.assign(state, gatePlaces(course, state.passed));
      return;
    }
  }

  /**
   * Whether the car on this cell has done a piece. A jump counts only when a flight lands on its
   * far ramp, the one the race leaves it by.
   * @param {import("./track.js").Tile} tile @param {import("./track.js").Link} link
   * @param {number} x @param {number} y @param {boolean} landed
   */
  function counts(tile, link, x, y, landed) {
    if (tile.type !== "jump") return covers(tile, x, y);
    const [far] = /** @type {import("./pieces.js").Port} */ (link.out).cells;
    return landed && far.x === x && far.y === y;
  }

  /**
   * Count the pieces driven. Past a gate that has not counted, the count goes back to the piece
   * before it, so a computer car knocked past one drives back for it.
   * @param {number} x @param {number} y @param {boolean} landed
   */
  function followRoad(x, y, landed) {
    const at = state.road;
    if (held && !covers(held, x, y)) held = null;
    const done = countPieces(road, at, (t, link) => counts(t, link, x, y, landed), held);
    if (done) {
      held = crossOf(done.tile) ?? held;
      state.road = { next: done.next, sideNext: done.sideNext };
    }
    const { places, finish } = waiting(course, state.passed);
    if (finish) {
      // Past the end of an A to B track beside its line, it goes back to cross it.
      if (
        mode === "aToB" &&
        state.road.next > last &&
        !covers(line, x, y) &&
        along(state.car) > 0
      ) {
        state.road = { next: Math.max(1, last - 1), sideNext: 0 };
      }
      return;
    }
    const now = state.road;
    for (const place of places) {
      const { side, index } = pieceAt(road, place);
      if (side === null && now.next > index + 1) {
        state.road = { next: Math.max(1, index - 2), sideNext: 0 };
        held = null;
      } else if (side !== null && sideAt(sides, now.next) === sides[side]) {
        if (now.sideNext > index + 1) state.road = { ...now, sideNext: Math.max(0, index - 2) };
      }
    }
  }

  /**
   * Count the line if the car crossed it, and follow a computer car along the road.
   * @param {number} before how far past the line the car was before this step
   * @param {boolean} landed whether it came down from a jump in this step
   * @returns {boolean} whether the race is finished
   */
  function progress(before, landed) {
    const x = Math.floor(state.car.x);
    const y = Math.floor(state.car.y);
    followRoad(x, y, landed);
    const onLine = covers(line, x, y);
    if (!onLine) away = true;
    if (!onLine || before >= 0 || along(state.car) < 0) return false;
    if (waiting(course, state.passed).finish) {
      state.lap += 1;
      state.lapTimes.push(state.time - lapStart);
      lapStart = state.time;
      state.passed = nothingPassed();
      state.last = 0;
      state.way = 0;
      Object.assign(state, gatePlaces(course, state.passed));
      state.road = { next: 1, sideNext: 0 };
      if (state.lap === state.laps) state.phase = "finished";
    } else if (away && !fromGrid) {
      state.missedUntil = state.time + MISSED_FOR;
    }
    away = false;
    fromGrid = false;
    return state.lap === state.laps;
  }

  return { mode, track, course, path, sides, state, step, push, boost };
}

/**
 * The gates the race waits for now, and whether crossing the line would count (spec 36-02).
 * @param {{ course: import("./gates.js").Course, state: RaceState }} race
 * @returns {{ gates: number[], finish: boolean }}
 */
export function nextGates({ course, state }) {
  if (state.phase === "finished" || state.car.falling) return { gates: [], finish: false };
  const { places, finish } = waiting(course, state.passed);
  return { gates: places.sort((a, b) => a - b), finish };
}

/**
 * The pieces the race is waiting for next, to be tinted: the next one in race order, and once
 * every other piece is counted the one with the line. A piece that was missed stays until it is
 * passed. Between a split and its join it is the next of each way, until one way is passed: then
 * the join. None while the car is falling or the race is over.
 * @param {{ mode: import("./track.js").Mode, path: { x: number, y: number }[],
 *   sides?: import("./track.js").Side[], state: RaceState }} race
 * @returns {{ x: number, y: number }[]}
 */
export function nextTiles({ mode, path, sides = [], state }) {
  if (state.phase === "finished" || state.car.falling) return [];
  if (state.next >= path.length) return [mode === "laps" ? path[0] : path[path.length - 1]];
  const side = sideAt(sides, state.next);
  if (!side) return [path[state.next]];
  if (state.sideNext >= side.path.length) return [path[side.join]];
  if (state.next === side.join) return [path[side.join]];
  const [main, other] = [path[state.next], side.path[state.sideNext]];
  // A cross both ways pass is one piece.
  return main === other ? [main] : [main, other];
}

/**
 * Steps as minutes, seconds and hundredths: 0:42.17.
 * @param {number} steps
 */
export function formatTime(steps) {
  const hundredths = Math.floor((steps * 5) / 3);
  const seconds = Math.floor(hundredths / 100);
  const pad = (/** @type {number} */ n) => String(n).padStart(2, "0");
  return `${Math.floor(seconds / 60)}:${pad(seconds % 60)}.${pad(hundredths % 100)}`;
}

/**
 * What the screen shows during a race: `lights` is how many start lights are lit (one more every
 * half second of the countdown), and null once the race has started, when the board is gone. There
 * are no numbers and no "Go" (spec 07-08).
 * @param {RaceState} state
 */
export function hud(state) {
  let message = "";
  if (state.phase === "racing" && state.time < state.missedUntil) message = "Missed a checkpoint";
  const lights =
    state.phase === "countdown" ? Math.floor((COUNTDOWN - state.countdown) / LIGHT_STEP) : null;
  return {
    time: formatTime(state.time),
    lap: state.mode === "laps" ? `Lap ${Math.min(state.lap + 1, state.laps)}/${state.laps}` : "",
    message,
    lights,
  };
}
