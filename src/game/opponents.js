// The computer's cars (spec 16-01): the player's car on the player's physics, in a race of its own
// each. The computer only chooses the four controls of a step. Pure rules: no clock or chance, so
// the same race always gives the same opponents.
import { STEP } from "./drive.js";
import { CUP_RADIUS } from "./objects.js";
import { createRace } from "./race.js";
import { isWide } from "./pieces.js";
import { CUTS, roadLine } from "./road.js";
import { mulberry32 } from "./rng.js";
import { BREAKFAST } from "./worlds.js";

/**
 * @typedef {import("./race.js").RaceState} RaceState
 * @typedef {import("./drive.js").Controls} Controls
 * @typedef {import("./track.js").Track} Track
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
  medium: { speed: 0.85, bend: 1.25, ahead: 0.5, wobble: 3 },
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
/** How far past the middle of the tile it waits for a car may aim, in points of the road. */
const PAST = 2;
/** The steering error left alone, in radians, so the car does not weave. */
const DEAD = 0.05;
/** How much room a computer car leaves beside a cup, in tiles. */
const CUP_ROOM = 0.04;
/** The points of the road each side of a cup that are moved over fully, and where the move ends. */
const CUP_FULL = 3;
const CUP_END = 9;

/**
 * Move the middle of the road the computer steers by to the free side of each cup (spec 27-03),
 * easing over before it and back after it. A cup on the wide road leaves the middle free.
 * @param {ReturnType<typeof roadLine>["line"]} line @param {number[]} starts
 * @param {import("./track.js").Tile[]} path @param {number} width the car's
 */
function passCups(line, starts, path, width) {
  const middle = line.map((p) => ({ x: p.x, y: p.y }));
  const n = line.length;
  path.forEach((tile, t) => {
    if (tile.item !== "cupLeft" && tile.item !== "cupRight") return;
    // A cup on a one-cell piece is an eighth of a tile off its middle.
    const aside = isWide(tile.type) ? 0 : CUP_RADIUS + width / 2 + CUP_ROOM - 0.125;
    if (aside <= 0) return;
    const at = Math.floor((starts[t] + starts[t + 1]) / 2);
    for (let by = -CUP_END; by <= CUP_END; by++) {
      const i = (at + by + n) % n;
      const [a, b] = [middle[(i + n - 1) % n], middle[(i + 1) % n]];
      const size = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const share = Math.min(1, (CUP_END - Math.abs(by)) / (CUP_END - CUP_FULL));
      // Right of the way driven is (-y, x); past a cup on the left is to the right.
      const out = (tile.item === "cupLeft" ? 1 : -1) * aside * share;
      line[i].x -= ((b.y - a.y) / size) * out;
      line[i].y += ((b.x - a.x) / size) * out;
    }
  });
}

/**
 * Up to three computer cars on a track, stepped beside the player's race.
 * @param {{ track: Track, mode: import("./track.js").Mode, laps: number,
 *   car: import("./cars.js").Car, world?: import("./worlds.js").World, count: number,
 *   level: (typeof OPPONENT_LEVELS)[number], playerPlace?: number }} options with `playerPlace`
 *   (spec 23-05, laps only) the computer cars take the other start grid places, front to back
 */
export function createOpponents({
  track,
  mode,
  laps,
  car,
  world = BREAKFAST,
  count,
  level,
  playerPlace,
}) {
  if (!Number.isInteger(count) || count < 0 || count > MAX_OPPONENTS) {
    throw new Error(`Opponents are 0 to ${MAX_OPPONENTS}`);
  }
  if (!OPPONENT_LEVELS.includes(level)) throw new Error("Unknown opponent level");
  const grid = mode === "laps" && playerPlace !== undefined;
  if (grid && (!Number.isInteger(playerPlace) || playerPlace < 0 || playerPlace > count)) {
    throw new Error("The player's place is 0 to the number of opponents");
  }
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
  passCups(line, starts, path, car.width);
  const { speed, bend: cornering, ahead, wobble } = LEVELS[level];

  /** A point `by` places on from `i`, round the loop or stopping at the end. @param {number} i @param {number} by */
  const on = (i, by) =>
    mode === "laps" ? line[(i + by) % line.length] : line[Math.min(i + by, line.length - 1)];

  const drivers = Array.from({ length: count }, (_, slot) => {
    const place = grid ? slot + (slot >= /** @type {number} */ (playerPlace) ? 1 : 0) : undefined;
    const race = createRace({ ...setup, place });
    const { state } = race;
    const { car: body } = state;
    if (!grid) {
      const { back, side } = GRID[slot];
      const sin = Math.sin(body.heading);
      const cos = Math.cos(body.heading);
      body.x += -sin * back + cos * side;
      body.y += cos * back + sin * side;
    }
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

    /**
     * The point to steer for: `ahead` on from the nearest one, but hardly past the middle of the
     * tile it waits for, so a car knocked beyond that tile turns back for it (spec 23-02).
     * @param {number} here
     */
    function steerFor(here) {
      const n = path.length;
      const t = mode === "laps" ? state.next % n : Math.min(state.next, n - 1);
      const by = Math.round(ahead * CUTS);
      // Waiting for the line, it drives on past the middle, to cross it.
      const last = Math.floor((starts[t] + starts[t + 1]) / 2) + (state.next < n ? PAST : by);
      // How far on from `here` that is, round the loop; behind it counts as below zero.
      let room = last - here;
      if (mode === "laps") {
        room = ((room % line.length) + line.length) % line.length;
        if (room > line.length / 2) room -= line.length;
      }
      return room < by ? line[(here + room + line.length) % line.length] : on(here, by);
    }

    function drive() {
      const here = nearest();
      const aim = steerFor(here);
      const sway =
        ((wobble * Math.PI) / 180) * Math.sin(phase + body.tick * STEP * rate * 2 * Math.PI);
      const want = Math.atan2(aim.x - body.x, body.y - aim.y) + sway;
      const turn = Math.atan2(Math.sin(want - body.heading), Math.cos(want - body.heading));
      let bend = false;
      for (let i = 0; i <= BEFORE_BEND * CUTS; i++) bend ||= on(here, i).curve;
      const pace = bend ? cornering * share : top;
      controls.left = turn < -DEAD;
      controls.right = turn > DEAD;
      controls.brake = body.speed > pace + 0.2;
      controls.gas = !controls.brake && body.speed < pace;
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
