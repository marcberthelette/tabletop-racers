// A race against the clock: the countdown, the timer in game steps, and progress tile by tile.
// Pure rules: the same controls step for step give the same times.
import { STEP, createDrive, offTable, startPose } from "./drive.js";
import { gridPose } from "./grid.js";
import { nextWaypoint, previousWaypoint } from "./layers.js";
import { countPieces, sideAt } from "./ways.js";
import { footprint, halfway, isWide, lane } from "./pieces.js";
import { STEP as DIRECTIONS, checkTrack, linksOf } from "./track.js";

/** Steps of countdown: 3 seconds at 60 steps a second, the time the five lights take. */
export const COUNTDOWN = 180;
/** Steps between one start light and the next: half a second, so the fifth is lit at 2.5 seconds. */
export const LIGHT_STEP = 30;
/** Steps "Missed a tile" shows for: about 2 seconds. */
export const MISSED_FOR = 120;
/** Steps a fall takes: the car spins once and shrinks to nothing, about 1 second. */
export const FALL_STEPS = 60;
/** Steps with no car after a fall, before it comes back on the road: about half a second. */
export const GONE_STEPS = 30;

/**
 * @typedef {"countdown" | "racing" | "finished"} Phase
 * @typedef {object} RaceState
 * @property {Phase} phase
 * @property {import("./track.js").Mode} mode
 * @property {number} countdown steps left before Go
 * @property {number} time steps since Go
 * @property {number} laps laps to race; 1 for A to B
 * @property {number} lap laps counted so far
 * @property {number} next index in the path of the next waypoint, or the path's length once all
 *   have counted
 * @property {number} sideNext between a split and its join, the same on the side way (spec 32-11)
 * @property {0 | 1} way of the last waypoint counted: 0 the main way, 1 a side way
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
 * Where the car comes back after a fall: the middle of the lane on the last waypoint passed (the
 * start when none), facing along it towards the next tile. Off the finish tile before the line, it is the tile before. Shared
 * with the server's check of a run, which must find the car exactly there.
 * @param {{ x: number, y: number }[]} path @param {import("./track.js").Mode} mode
 * @param {number} next index in the path of the next tile to pass
 * @returns {{ x: number, y: number, heading: number, next: number }}
 */
export function respawnPose(path, mode, next) {
  const last = path.length - 1;
  const n = mode === "aToB" && next > last ? last : next;
  const i = previousWaypoint(path, n);
  const pieces = /** @type {import("./track.js").Tile[]} */ (path);
  return { ...poseOn(pieces[i], linksOf(pieces, mode)[i]), next: n };
}

/**
 * The middle of the lane on a piece, facing the way the road takes through it.
 * @param {import("./track.js").Tile} tile @param {import("./track.js").Link} link
 * @returns {{ x: number, y: number, heading: number }}
 */
function poseOn(tile, link) {
  if (tile.type === "jump") {
    // It counted, so it was landed: on the far ramp, facing on.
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
  // start line is not a missed tile.
  let away = false;
  /** The cross whose pass was counted last, until the car is off it (spec 32-07). @type {import("./track.js").Tile | null} */
  let held = null;
  // Behind the line on the grid: the first crossing is the start, not a missed tile.
  let fromGrid = grid !== null && /** @type {number} */ (place) > 0;

  /** @type {RaceState} */
  const state = {
    phase: "countdown",
    mode,
    countdown: COUNTDOWN,
    time: 0,
    laps: mode === "laps" ? laps : 1,
    lap: 0,
    next: nextWaypoint(path, 0),
    sideNext: 0,
    way: 0,
    lapTimes: [],
    missedUntil: 0,
    fall: 0,
    car: drive.state,
  };

  // Where the car comes back after a fall: see `respawnPose`.
  function respawn() {
    // On the way of the last waypoint counted (spec 32-11).
    const side = state.way === 1 ? sideAt(sides, state.next) : undefined;
    let tile;
    let place;
    if (side) {
      const i = previousWaypoint(side.path, state.sideNext);
      tile = side.path[i];
      place = poseOn(tile, side.links[i]);
    } else {
      const main = respawnPose(path, mode, state.next);
      state.next = main.next;
      tile = path[previousWaypoint(path, main.next)];
      place = main;
    }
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
    const before = along(state.car);
    const flying = state.car.air > 0;
    drive.step(controls);
    state.time += 1;
    moved(before, flying && state.car.air === 0);
  }

  /**
   * Take a hit (spec 23-01). It counts as driving does, and does nothing in the countdown, after
   * the finish or during a fall.
   * @param {import("./collision.js").Push} by
   */
  function push(by) {
    if (state.phase !== "racing" || state.car.falling || state.car.air > 0) return;
    const before = along(state.car);
    drive.push(by);
    moved(before);
  }

  /** Take a random boost (spec 30-03): nothing in the countdown, after the finish or in a fall. */
  function boost() {
    if (state.phase === "racing" && !state.car.falling && state.car.air === 0) drive.boost();
  }

  /**
   * What follows the car having moved. In the air nothing does.
   * @param {number} before how far past the line it was @param {boolean} [landed] from a jump
   */
  function moved(before, landed = false) {
    if (state.car.air > 0) return;
    // Progress first: crossing the line in the step the car leaves the table still counts.
    const finished = progress(before, landed);
    if (!finished && offTable(track, state.car.x, state.car.y)) {
      state.car.falling = true;
      state.car.boost = 0;
      state.car.slideSteps = 0;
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
   * Count the tile the car is on, and the line if it crossed it.
   * @param {number} before how far past the line the car was before this step
   * @param {boolean} landed whether it came down from a jump in this step
   * @returns {boolean} whether the race is finished
   */
  function progress(before, landed) {
    const x = Math.floor(state.car.x);
    const y = Math.floor(state.car.y);
    if (held && !covers(held, x, y)) held = null;
    // `check` was found good above.
    const road = /** @type {Extract<typeof check, { ok: true }>} */ (check);
    const done = countPieces(road, state, (t, link) => counts(t, link, x, y, landed), held);
    if (done) {
      held = crossOf(done.tile) ?? held;
      Object.assign(state, { next: done.next, sideNext: done.sideNext, way: done.way });
    }
    const onLine = covers(line, x, y);
    if (!onLine) away = true;
    if (!onLine || before >= 0 || along(state.car) < 0) return false;
    if (state.next > last) {
      state.lap += 1;
      state.lapTimes.push(state.time - lapStart);
      lapStart = state.time;
      state.next = nextWaypoint(path, 0);
      state.sideNext = 0;
      state.way = 0;
      if (state.lap === state.laps) state.phase = "finished";
    } else if (away && !fromGrid) {
      state.missedUntil = state.time + MISSED_FOR;
    }
    away = false;
    fromGrid = false;
    return state.lap === state.laps;
  }

  return { mode, path, sides, state, step, push, boost };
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
  if (state.phase === "racing" && state.time < state.missedUntil) message = "Missed a tile";
  const lights =
    state.phase === "countdown" ? Math.floor((COUNTDOWN - state.countdown) / LIGHT_STEP) : null;
  return {
    time: formatTime(state.time),
    lap: state.mode === "laps" ? `Lap ${Math.min(state.lap + 1, state.laps)}/${state.laps}` : "",
    message,
    lights,
  };
}
