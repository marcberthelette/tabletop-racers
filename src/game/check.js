// The light check of a run (spec 09-07): is this a valid time? Two tests and nothing more. The ghost
// is as long as the time says, and the car went through every gate of the track the race asks for,
// in order, for the laps asked, ending at the line in the step the time says. Pure, and used by the
// server. Speed, turning, the grass, falls, the start and copied ghosts are not tested, so a change
// to how the car drives never means a change here.
//
// The ghost is the car every second step, rounded to 0.01 tile, so a car a hair from a gate or the
// line may or may not have passed it, and everything is taken in the run's favour. A careful fake
// can still pass: that is the accepted cost of the light check, and cheating is handled by people
// (`make reset-player`).
import { boxOf } from "./code.js";
import { courseOfRoad, crossesGate, nothingPassed, passGate, waiting } from "./gates.js";
import { EVERY, FIELDS, shiftSamples } from "./ghost.js";
import { sizeOf } from "./pieces.js";
import { STEP, checkTrack } from "./track.js";

/** Half a rounding step, in tiles: positions are kept to 0.01. */
const HALF = 0.005;
/** The most two rounded positions can differ from the true distance between them. */
const POSITION = 2 * HALF * Math.SQRT2 + 0.0005;
/** What a car can have moved in the last step of an odd time, in tiles: far more than any car does. */
const ONE_STEP = 0.25;
/**
 * How much wider than the race a gate is taken here, in tiles: to the tile's edge, so phones on a
 * game without gates still send their times. Never narrower once shipped.
 */
export const GATE_SLACK = 0.13;

/**
 * @typedef {{ ok: true } | { ok: false, reason: string }} Verdict
 * @param {{ track: import("./track.js").Track, mode: import("./track.js").Mode, laps: number,
 *   time: number, samples: Int16Array }} run the samples in the track's own coordinates
 * @returns {Verdict}
 */
export function checkRun({ track, mode, laps, time, samples }) {
  /** @param {string} reason @returns {Verdict} */
  const refuse = (reason) => ({ ok: false, reason });
  const n = samples.length / FIELDS;
  if (!Number.isInteger(n) || n !== Math.floor(time / EVERY) + 1) return refuse("length");
  if (!Number.isInteger(laps) || laps < 1 || (mode === "aToB" && laps !== 1)) {
    return refuse("laps");
  }
  const result = checkTrack(track, mode);
  if (!result.ok) return refuse("tiles");
  const { path, links } = result;
  const course = courseOfRoad(result, mode);
  const last = path.length - 1;
  const target = mode === "laps" ? laps : 1;

  const x = (/** @type {number} */ i) => samples[i * FIELDS] / 100;
  const y = (/** @type {number} */ i) => samples[i * FIELDS + 1] / 100;
  const scale = (/** @type {number} */ i) => samples[i * FIELDS + 3];

  const MARGIN = HALF + 0.001;
  const line = mode === "laps" ? path[0] : path[last];
  const heading = mode === "laps" ? (links[0].out?.dir ?? 0) : ((links[last].in?.dir ?? 0) + 2) % 4;
  const [dx, dy] = STEP[heading];
  const along = (/** @type {number} */ px, /** @type {number} */ py) =>
    (px - line.x - 0.5) * dx + (py - line.y - 0.5) * dy;
  const onLine = (/** @type {number} */ px, /** @type {number} */ py, /** @type {number} */ m) => {
    const { cols, rows } = sizeOf(line);
    return px >= line.x - m && px < line.x + cols + m && py >= line.y - m && py < line.y + rows + m;
  };

  // There are possible states, as a point close to the line splits one into two. `waits`: the car
  // started behind the line and no gate counts before it has crossed it. `loose`: a gate counted
  // only thanks to the slack, so the race may not have counted it.
  /** @typedef {{ passed: import("./gates.js").Passed, laps: number, waits: boolean,
   *   loose: boolean }} Progress */
  const behind = mode === "laps" && along(x(0), y(0)) < -MARGIN;
  /** @type {Map<string, Progress>} */
  let states = new Map([["", { passed: nothingPassed(), laps: 0, waits: behind, loose: false }]]);
  const keyed = (/** @type {Progress[]} */ list) =>
    new Map(
      list.map((p) => [
        `${p.passed.seg},${p.passed.a},${p.passed.b},${p.laps},${p.waits},${p.loose}`,
        p,
      ]),
    );

  /**
   * Count the gates crossed between two samples. Counting one never does harm, as gates count in
   * order, so each is counted when in doubt.
   * @param {number} i the later sample
   */
  const cross = (i) => {
    const from = { x: x(i - 1), y: y(i - 1) };
    const to = { x: x(i), y: y(i) };
    /** A point moved `by` along a gate's direction. */
    const nudge = (
      /** @type {{ x: number, y: number }} */ p,
      /** @type {import("./gates.js").GateLine} */ gate,
      /** @type {number} */ by,
    ) => ({ x: p.x + gate.dx * by, y: p.y + gate.dy * by });
    for (const state of states.values()) {
      if (state.waits) continue;
      // More than one gate can lie between two samples.
      for (let found = true; found;) {
        found = false;
        for (const place of waiting(course, state.passed).places) {
          const gate = /** @type {import("./gates.js").GateLine} */ (course.lines.get(place));
          if (
            !crossesGate(
              gate,
              nudge(from, gate, -MARGIN),
              nudge(to, gate, MARGIN),
              GATE_SLACK + MARGIN,
            )
          )
            continue;
          state.passed = /** @type {import("./gates.js").Passed} */ (
            passGate(course, state.passed, place)
          );
          state.loose ||= !crossesGate(
            gate,
            nudge(from, gate, MARGIN),
            nudge(to, gate, -MARGIN),
            -MARGIN,
          );
          found = true;
          break;
        }
      }
    }
    states = keyed([...states.values()]);
  };

  let before = along(x(0), y(0));
  /**
   * Count the line at this point. A lap counts when the car goes from behind the line to past it
   * with every gate passed; a car that only touches the line and turns back has not crossed.
   * @param {number} px @param {number} py
   */
  const visit = (px, py) => {
    const now = along(px, py);
    /** @type {Progress[]} */
    const found = [];
    for (const state of states.values()) {
      const maybe = onLine(px, py, MARGIN) && before <= MARGIN && now >= -MARGIN;
      if (maybe && state.waits) {
        found.push({ ...state, waits: false });
        continue;
      }
      const ready = maybe && waiting(course, state.passed).finish;
      const sure = onLine(px, py, -MARGIN) && before < -MARGIN && now > MARGIN;
      // A crossing that is sure, after gates that were, is the race's own: the lap must count.
      if (!(ready && sure && !state.loose)) found.push(state);
      if (ready) {
        found.push({ passed: nothingPassed(), laps: state.laps + 1, waits: false, loose: false });
      }
    }
    states = keyed(found);
    before = now;
  };

  // A sample of a car that is bigger than full size is a flight, which counts gates and nothing
  // else; a smaller one is a fall: nothing is counted there, and where the car comes back it is
  // counted afresh, never from the other side of the gap.
  let lost = scale(0) < 100;
  if (scale(0) === 100) visit(x(0), y(0));
  for (let i = 1; i < n; i++) {
    // Before the last pair of samples the race must not be over.
    if (i === n - 1) {
      states = keyed([...states.values()].filter((p) => p.laps < target));
      if (states.size === 0) return refuse("tiles");
    }
    if (scale(i) < 100) {
      // The step that leaves the table still counts, and may not be sampled whole.
      if (!lost) cross(i);
      lost = true;
      continue;
    }
    if (lost) {
      before = along(x(i), y(i));
      lost = false;
      continue;
    }
    cross(i);
    if (scale(i) > 100) continue;
    if (scale(i - 1) > 100) before = along(x(i), y(i));
    else visit((x(i - 1) + x(i)) / 2, (y(i - 1) + y(i)) / 2);
    visit(x(i), y(i));
  }

  // The finish: the race ends in the step the car crosses the line the last time. With an even
  // time that is the last sample; with an odd one it is the step after it, so the car must be at
  // the line, just before it. A car that is exactly on the line rounds to nothing either side.
  const k = n - 1;
  const now = along(x(k), y(k));
  const odd = time % EVERY === 1;
  const lowest = odd ? -(ONE_STEP + POSITION) : -MARGIN;
  const highest = odd ? MARGIN : ONE_STEP + POSITION;
  // With an odd time the car is still a step short of the line's tile as well.
  const room = odd ? ONE_STEP + POSITION : MARGIN;
  const atLine = scale(k) === 100 && onLine(x(k), y(k), room) && now >= lowest && now <= highest;
  for (const { passed, laps: done } of states.values()) {
    if (done === target) return { ok: true };
    if (done === target - 1 && waiting(course, passed).finish && atLine) return { ok: true };
  }
  return refuse("tiles");
}

/**
 * Whether a kept or downloaded ghost passes every gate of a track, moved from where it was raced
 * to where the track's layout sits (spec 36-04).
 * @param {import("./track.js").Track} track @param {import("./track.js").Mode} mode
 * @param {number} laps
 * @param {{ time: number, samples: Int16Array, at: [number, number] | null }} ghost
 */
export function ghostPasses(track, mode, laps, { time, samples, at }) {
  const { x, y } = boxOf(track);
  const moved = at ? shiftSamples(samples, x - at[0], y - at[1]) : samples;
  return checkRun({ track, mode, laps, time, samples: moved }).ok;
}
