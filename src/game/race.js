// A race against the clock: the countdown, the timer in game steps, and progress tile by tile.
// Pure rules: the same controls step for step give the same times.
import { createDrive, startPose } from "./drive.js";
import { checkTrack } from "./track.js";

/** Steps of countdown: 3, 2, 1, a second each at 60 steps a second. */
export const COUNTDOWN = 180;
/** Steps "Missed a tile" shows for: about 2 seconds. */
export const MISSED_FOR = 120;
/** Steps "Go" shows for after the countdown. */
const GO_FOR = 60;

/**
 * @typedef {"countdown" | "racing" | "finished"} Phase
 * @typedef {object} RaceState
 * @property {Phase} phase
 * @property {import("./track.js").Mode} mode
 * @property {number} countdown steps left before Go
 * @property {number} time steps since Go
 * @property {number} laps laps to race; 1 for A to B
 * @property {number} lap laps counted so far
 * @property {number} next index in the path of the next tile to pass
 * @property {number[]} lapTimes steps each counted lap took
 * @property {number} missedUntil time until which "Missed a tile" shows
 * @property {import("./drive.js").DriveState} car
 */

/**
 * @param {{ track: import("./track.js").Track, mode: import("./track.js").Mode, laps: number,
 *   car: import("./cars.js").Car, world?: import("./worlds.js").World }} options
 */
export function createRace({ track, mode, laps, car, world }) {
  const check = checkTrack(track, mode);
  if (!check.ok) throw new Error("This track cannot be raced");
  const { path } = check;
  const last = path.length - 1;
  const drive = createDrive({ track, car, start: startPose(track, mode), world });

  // The line is across the middle of the start/finish tile, or of the finish tile. `along` is
  // how far past it the car is, in the direction the race crosses it.
  const line = mode === "laps" ? path[0] : path[last];
  const [from, to] = mode === "laps" ? [path[0], path[1]] : [path[last - 1], path[last]];
  /** @param {{ x: number, y: number }} p */
  const along = (p) =>
    (p.x - line.x - 0.5) * (to.x - from.x) + (p.y - line.y - 0.5) * (to.y - from.y);
  let lapStart = 0;
  // Off the line's tile since the race started or the line was last crossed: a wobble on the
  // start line is not a missed tile.
  let away = false;

  /** @type {RaceState} */
  const state = {
    phase: "countdown",
    mode,
    countdown: COUNTDOWN,
    time: 0,
    laps: mode === "laps" ? laps : 1,
    lap: 0,
    next: 1,
    lapTimes: [],
    missedUntil: 0,
    car: drive.state,
  };

  /** @param {import("./drive.js").Controls} controls */
  function step(controls) {
    if (state.phase === "finished") return;
    if (state.phase === "countdown") {
      state.countdown -= 1;
      if (state.countdown === 0) state.phase = "racing";
      return;
    }
    const before = along(state.car);
    drive.step(controls);
    state.time += 1;
    const x = Math.floor(state.car.x);
    const y = Math.floor(state.car.y);
    if (state.next <= last && x === path[state.next].x && y === path[state.next].y) state.next += 1;
    const onLine = x === line.x && y === line.y;
    if (!onLine) away = true;
    if (!onLine || before >= 0 || along(state.car) < 0) return;
    if (state.next > last) {
      state.lap += 1;
      state.lapTimes.push(state.time - lapStart);
      lapStart = state.time;
      state.next = 1;
      if (state.lap === state.laps) state.phase = "finished";
    } else if (away) {
      state.missedUntil = state.time + MISSED_FOR;
    }
    away = false;
  }

  return { mode, path, state, step };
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
 * What the screen shows during a race.
 * @param {RaceState} state
 */
export function hud(state) {
  let message = "";
  if (state.phase === "countdown") message = String(Math.ceil(state.countdown / 60));
  else if (state.phase === "racing" && state.time < GO_FOR) message = "Go";
  else if (state.phase === "racing" && state.time < state.missedUntil) message = "Stop cheating Eliot, you suck";
  return {
    time: formatTime(state.time),
    lap: state.mode === "laps" ? `Lap ${Math.min(state.lap + 1, state.laps)}/${state.laps}` : "",
    message,
  };
}
