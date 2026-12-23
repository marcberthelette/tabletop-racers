// The computer's cars (spec 16-01): the player's car on the player's physics, in a race of its own
// each. The computer only chooses the four controls of a step. Pure rules: no clock or chance, so
// the same race always gives the same opponents.
import { STEP } from "./drive.js";
import { createRace } from "./race.js";
import { mulberry32 } from "./rng.js";
import { isBend, isWide, lane, spaced } from "./pieces.js";
import { linksOf } from "./track.js";
import { BREAKFAST } from "./worlds.js";

/**
 * @typedef {import("./race.js").RaceState} RaceState
 * @typedef {import("./drive.js").Controls} Controls
 * @typedef {import("./track.js").Track} Track
 * @typedef {import("./track.js").Tile} Tile
 * @typedef {{ x: number, y: number, tile: number, curve: boolean }} Point on the middle of the road
 */

/** @type {readonly ["easy", "medium", "hard"]} */
export const OPPONENT_LEVELS = /** @type {const} */ (["easy", "medium", "hard"]);
export const MAX_OPPONENTS = 3;

/**
 * How a level drives: its share of the road's top speed, its speed in a bend in tiles per second,
 * how far ahead it aims in tiles, and how far its steering wobbles in degrees.
 */
const LEVELS = {
  easy: { speed: 0.7, bend: 1.1, ahead: 0.45, wobble: 6 },
  medium: { speed: 0.85, bend: 1.3, ahead: 0.5, wobble: 3 },
  hard: { speed: 0.95, bend: 1.55, ahead: 0.55, wobble: 1 },
};
/** Each start slot drives at this share of its level's speed, so they spread out. */
const SLOTS = [1, 0.98, 0.96];
/** How far before a bend a car starts to slow, in tiles. */
const BEFORE_BEND = 0.6;
/** Where each car waits: how far behind the start and how far to the side, in tiles. */
const GRID = [
  { back: 0.08, side: -0.09 },
  { back: 0.14, side: 0.09 },
  { back: 0.2, side: -0.06 },
];
/** The steering error left alone, in radians, so the car does not weave. */
const DEAD = 0.05;
/** The points of the road's middle a tile is cut into. */
const CUTS = 10;

// Edge midpoints of a tile, north, east, south, west, from its top-left corner.
const MID = [
  [0.5, 0],
  [1, 0.5],
  [0.5, 1],
  [0, 0.5],
];

/**
 * The middle of the road from the start tile to the end, point by point.
 * @param {Tile[]} path @param {import("./track.js").Mode} mode
 */
function roadLine(path, mode) {
  /** @type {Point[]} */
  const line = [];
  /** Where each piece's points start. @type {number[]} */
  const starts = [];
  const links = linksOf(path, mode);
  path.forEach((tile, i) => {
    starts.push(line.length);
    const { in: into, out } = links[i];
    const curve = isBend(tile.type);
    if (isWide(tile.type)) {
      for (const p of spaced(lane(tile, into), 1 / CUTS)) line.push({ ...p, tile: i, curve });
      return;
    }
    const from = into ? MID[into.dir] : [0.5, 0.5];
    // Past the finish's middle the line goes straight on, so a car aims across it.
    const to = out ? MID[out.dir] : [1 - from[0], 1 - from[1]];
    for (let k = 0; k < CUTS; k++) {
      const t = k / CUTS;
      let u = from[0] + (to[0] - from[0]) * t;
      let v = from[1] + (to[1] - from[1]) * t;
      if (curve) {
        // A quarter circle round the corner between the two open edges.
        const cx = from[0] === 0.5 ? to[0] : from[0];
        const cy = from[1] === 0.5 ? to[1] : from[1];
        const a = Math.atan2(from[1] - cy, from[0] - cx);
        const b = Math.atan2(to[1] - cy, to[0] - cx);
        const angle = a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
        u = cx + Math.cos(angle) / 2;
        v = cy + Math.sin(angle) / 2;
      }
      line.push({ x: tile.x + u, y: tile.y + v, tile: i, curve });
    }
  });
  starts.push(line.length);
  return { line, starts };
}

/**
 * Up to three computer cars on a track, stepped beside the player's race.
 * @param {{ track: Track, mode: import("./track.js").Mode, laps: number,
 *   car: import("./cars.js").Car, world?: import("./worlds.js").World, count: number,
 *   level: (typeof OPPONENT_LEVELS)[number] }} options
 */
export function createOpponents({ track, mode, laps, car, world = BREAKFAST, count, level }) {
  if (!Number.isInteger(count) || count < 0 || count > MAX_OPPONENTS) {
    throw new Error(`Opponents are 0 to ${MAX_OPPONENTS}`);
  }
  if (!OPPONENT_LEVELS.includes(level)) throw new Error("Unknown opponent level");
  // Computer cars keep to the road, so every tile is a waypoint to them (spec 21-02).
  const road = {
    ...track,
    tiles: track.tiles.map((tile) => {
      const kept = { ...tile };
      delete kept.skip;
      return kept;
    }),
  };
  const setup = { track: road, mode, laps, car, world };
  // Made even for no opponents, so a track that cannot be raced always throws.
  const { path } = createRace(setup);
  const { line, starts } = roadLine(path, mode);
  const { speed, bend: cornering, ahead, wobble } = LEVELS[level];

  /** A point `by` places on from `i`, round the loop or stopping at the end. @param {number} i @param {number} by */
  const on = (i, by) =>
    mode === "laps" ? line[(i + by) % line.length] : line[Math.min(i + by, line.length - 1)];

  const drivers = Array.from({ length: count }, (_, slot) => {
    const race = createRace(setup);
    const { state } = race;
    const { car: body } = state;
    const { back, side } = GRID[slot];
    const sin = Math.sin(body.heading);
    const cos = Math.cos(body.heading);
    body.x += -sin * back + cos * side;
    body.y += cos * back + sin * side;
    const random = mulberry32(slot + 1);
    const phase = random() * 2 * Math.PI;
    const rate = 1.5 + random();
    const share = SLOTS[slot] * world.surface.road.speed;
    const top = speed * share * car.topSpeed;
    /** @type {Controls} */
    const controls = { left: false, right: false, gas: false, brake: false };

    /** The point of the road nearest the car, looked for around the tile it is on its way to. */
    function nearest() {
      const n = path.length;
      let best = 0;
      let close = Infinity;
      for (let t = state.next - 2; t <= state.next; t++) {
        if (mode !== "laps" && (t < 0 || t >= n)) continue;
        const at = (t + n) % n;
        for (let i = starts[at]; i < starts[at + 1]; i++) {
          const d = Math.hypot(line[i].x - body.x, line[i].y - body.y);
          if (d < close) [best, close] = [i, d];
        }
      }
      return best;
    }

    function drive() {
      const here = nearest();
      const aim = on(here, Math.round(ahead * CUTS));
      const sway =
        ((wobble * Math.PI) / 180) * Math.sin(phase + body.tick * STEP * rate * 2 * Math.PI);
      const want = Math.atan2(aim.x - body.x, body.y - aim.y) + sway;
      const turn = Math.atan2(Math.sin(want - body.heading), Math.cos(want - body.heading));
      let bend = false;
      for (let i = 0; i <= BEFORE_BEND * CUTS; i++) bend ||= on(here, i).curve;
      const target = bend ? cornering * share : top;
      controls.left = turn < -DEAD;
      controls.right = turn > DEAD;
      controls.brake = body.speed > target + 0.2;
      controls.gas = !controls.brake && body.speed < target;
    }

    function step() {
      if (state.phase === "racing" && !body.falling) drive();
      else controls.left = controls.right = controls.gas = controls.brake = false;
      race.step(controls);
    }

    return { state, controls, step, push: race.push };
  });

  return {
    states: drivers.map((d) => d.state),
    controls: drivers.map((d) => d.controls),
    /** One fixed step for every opponent, countdown steps included. */
    step: () => drivers.forEach((d) => d.step()),
    /** The computer car in this start slot takes a hit. @param {number} slot @param {import("./collision.js").Push} by */
    push: (slot, by) => drivers[slot].push(by),
  };
}

/**
 * The place a finish time takes: 1 plus the opponents that finished strictly before it.
 * @param {number} playerTime the player's `state.time` at their finish
 * @param {{ phase: string, time: number }[]} states
 */
export const finishPlace = (playerTime, states) =>
  1 + states.filter((s) => s.phase === "finished" && s.time < playerTime).length;
