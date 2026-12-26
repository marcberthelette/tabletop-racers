// The light check of a run (spec 09-07): is this a valid time? Two tests and nothing more. The ghost
// is as long as the time says, and the car went through every waypoint of the track, in order, for
// the laps asked, ending at the line in the step the time says. Pure, and used by the server.
// Speed, turning, the grass, falls, the start and copied ghosts are not tested, so a change to how
// the car drives never means a change here.
//
// The ghost is the car every second step, rounded to 0.01 tile, so progress is known only to
// within the rounding: a car a hair from a tile's edge may or may not have passed it. A careful
// fake can still pass: that is the accepted cost of the light check, and cheating is handled by
// people (`make reset-player`).
import { EVERY, FIELDS } from "./ghost.js";
import { nextWaypoint } from "./layers.js";
import { footprint, jumpParts, sizeOf } from "./pieces.js";
import { STEP, checkTrack } from "./track.js";

/** Half a rounding step, in tiles: positions are kept to 0.01. */
const HALF = 0.005;
/** The most two rounded positions can differ from the true distance between them. */
const POSITION = 2 * HALF * Math.SQRT2 + 0.0005;
/** What a car can have moved in the last step of an odd time, in tiles: far more than any car does. */
const ONE_STEP = 0.25;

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
  const last = path.length - 1;
  const target = mode === "laps" ? laps : 1;

  const x = (/** @type {number} */ i) => samples[i * FIELDS] / 100;
  const y = (/** @type {number} */ i) => samples[i * FIELDS + 1] / 100;
  const scale = (/** @type {number} */ i) => samples[i * FIELDS + 3];

  // Progress, as the race counts it, on the samples and the middle of each pair of them.
  const MARGIN = HALF + 0.001;
  const line = mode === "laps" ? path[0] : path[last];
  const heading = mode === "laps" ? (links[0].out?.dir ?? 0) : ((links[last].in?.dir ?? 0) + 2) % 4;
  const [dx, dy] = STEP[heading];
  const along = (/** @type {number} */ px, /** @type {number} */ py) =>
    (px - line.x - 0.5) * dx + (py - line.y - 0.5) * dy;
  const inside = (
    /** @type {import("./track.js").Tile} */ tile,
    /** @type {number} */ px,
    /** @type {number} */ py,
    /** @type {number} */ m,
  ) => {
    const { cols, rows } = sizeOf(tile);
    return px >= tile.x - m && px < tile.x + cols + m && py >= tile.y - m && py < tile.y + rows + m;
  };
  // A flight cannot be seen in a ghost (spec 32-02): the far ramp may have been landed on or not,
  // and whatever lies in a gap may have been driven or flown over, so both are held.
  const gaps = track.tiles
    .filter((t) => t.type === "jump")
    .map((t) => ({ ...jumpParts(t).gap, type: /** @type {const} */ ("straight"), rotation: 0 }));
  /** @type {Map<import("./track.js").Tile, import("./track.js").Tile[]>} the gaps a piece lies in */
  const under = new Map(
    [...path, line].map((tile) => [
      tile,
      /** @type {import("./track.js").Tile[]} */ (gaps).filter((gap) =>
        footprint(tile).some((c) => c.x === gap.x && c.y === gap.y),
      ),
    ]),
  );
  const inGap = (/** @type {import("./track.js").Tile} */ tile, px = 0, py = 0) =>
    under.get(tile)?.some((gap) => inside(gap, px, py, MARGIN)) === true;
  /** @param {number} i @returns {import("./track.js").Tile} the far ramp of the jump at `i` */
  const farRamp = (i) => {
    const [cell] = /** @type {import("./pieces.js").Port} */ (links[i].out).cells;
    return { ...cell, type: "straight", rotation: 0 };
  };
  const first = nextWaypoint(path, 0);
  // There are possible states, each the next waypoint to pass and the laps done, and a point that is
  // close to an edge splits one into two. `held` is a cross whose pass was just counted, which
  // counts no other until the car may be off it (spec 32-07).
  /** @typedef {{ next: number, laps: number, held?: import("./track.js").Tile }} Progress */
  /** @type {Map<number, Progress>} */
  let states = new Map([[first, { next: first, laps: 0 }]]);
  const keyed = (/** @type {Progress[]} */ list) =>
    new Map(list.map((p) => [p.next + p.laps * 1000 + (p.held ? 1_000_000 : 0), p]));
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
    for (const { next, laps: done, held: was } of states.values()) {
      /** @type {number[]} */
      let options = [next];
      const held = was && inside(was, px, py, -MARGIN) ? was : undefined;
      if (next <= last && path[next] !== held) {
        const after = nextWaypoint(path, next);
        const tile = path[next];
        if (tile.type === "jump") {
          if (inside(farRamp(next), px, py, MARGIN)) options = [next, after];
        } else if (inGap(tile, px, py)) options = [next, after];
        else if (inside(tile, px, py, -MARGIN)) options = [after];
        else if (inside(tile, px, py, MARGIN)) options = [next, after];
      }
      for (const nx of options) {
        const passed = nx !== next && path[next].type === "cross" ? path[next] : held;
        const sure = nx > last && inside(line, px, py, -MARGIN) && before < -MARGIN && now > MARGIN;
        const maybe =
          nx > last && inside(line, px, py, MARGIN) && before <= MARGIN && now >= -MARGIN;
        if (!sure || inGap(line, px, py)) found.push({ next: nx, laps: done, held: passed });
        if (maybe) found.push({ next: first, laps: done + 1, held: passed });
      }
    }
    states = keyed(found);
    before = now;
  };

  // A sample of a car that is not full size is a fall: nothing is counted there, and where the car
  // comes back it is counted afresh, never from the other side of a jump.
  let lost = scale(0) !== 100;
  if (!lost) visit(x(0), y(0));
  for (let i = 1; i < n; i++) {
    // Before the last pair of samples the race must not be over.
    if (i === n - 1) {
      states = keyed([...states.values()].filter((p) => p.laps < target));
      if (states.size === 0) return refuse("tiles");
    }
    if (scale(i) !== 100) {
      lost = true;
      continue;
    }
    if (lost) {
      before = along(x(i), y(i));
      lost = false;
    } else {
      visit((x(i - 1) + x(i)) / 2, (y(i - 1) + y(i)) / 2);
    }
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
  const atLine =
    scale(k) === 100 && inside(line, x(k), y(k), room) && now >= lowest && now <= highest;
  for (const { next, laps: done } of states.values()) {
    if (done === target) return { ok: true };
    if (done === target - 1 && next > last && atLine) return { ok: true };
  }
  return refuse("tiles");
}
