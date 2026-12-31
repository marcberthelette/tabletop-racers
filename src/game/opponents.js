// The computer's cars (spec 16-01): the player's car on the player's physics, in a race of its own
// each. The computer only chooses the four controls of a step. Pure rules: no clock or chance, so
// the same race always gives the same opponents.
import { STEP } from "./drive.js";
import { GRID_PLACES } from "./grid.js";
import { CUP_RADIUS, solidSpots } from "./objects.js";
import { jumpParts } from "./pieces.js";
import { createRace } from "./race.js";
import { support, toShape } from "./shapes.js";
import { solidsOf } from "./solids.js";
import { checkTrack } from "./track.js";
import { mainPlace, sideRoute, sideRoutePlace } from "./ways.js";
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
/** How much room a computer car leaves beside a pitcher or object, in tiles. */
const CUP_ROOM = 0.045;
/**
 * The points of the road each side of one that are moved over fully, and where the move ends; one
 * that reaches farther along the road than a pitcher does adds the difference to both.
 */
const CUP_FULL = 2;
const CUP_END = 10;
/** How near a pitcher a gate or ramp counts for the way round it, in tiles; farther for a bigger one. */
const NEAR = 1;
/** How near a gate's or ramp's middle a computer car keeps between its posts or sides, in tiles. */
const AT_PASSAGE = 0.45;

/**
 * Move the middle of the road the computer steers by to the nearer free side of each pitcher and
 * object on it, by its own shape (specs 27-03, 30-02 and 39-01), easing over before it and back
 * after it. Those abreast with no room for
 * the car between them are passed as one (spec 38-01). At a gate or on a ramp the
 * way round stays between its posts or sides (spec 38-02).
 * @param {ReturnType<typeof roadLine>["line"]} line
 * @param {ReturnType<typeof solidSpots>} cups @param {number} width the car's
 * @param {boolean} loop whether the line comes back to its start
 * @param {import("./solids.js").Limit[]} limits
 */
function passCups(line, cups, width, loop, limits) {
  const middle = line.map((p) => ({ x: p.x, y: p.y }));
  const n = line.length;
  const at = (/** @type {number} */ i) =>
    middle[loop ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
  const half = width / 2;
  /** @type {{ cup: typeof cups[number], nearest: number }[]} those already passed */
  const passed = [];
  for (const cup of cups) {
    const far = (/** @type {number} */ i) => Math.hypot(at(i).x - cup.x, at(i).y - cup.y);
    for (let nearest = 0; nearest < n; nearest++) {
      const d = far(nearest);
      if (far(nearest - 1) < d || (far(nearest + 1) <= d && nearest < n - 1)) continue;
      const { shape } = cup;
      const clear =
        "r" in shape
          ? d >= shape.r + half
          : toShape(shape, at(nearest).x - cup.x, at(nearest).y - cup.y).far >= half;
      if (clear) continue;
      if (passed.some((p) => p.cup === cup && Math.abs(p.nearest - nearest) <= CUP_FULL)) continue;
      const [a, b] = [at(nearest - 1), at(nearest + 1)];
      const size = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const [fx, fy] = [(b.x - a.x) / size, (b.y - a.y) / size];
      // How far along the way driven a cup is, and how far right of it; right is (-y, x).
      const along = (/** @type {typeof cup} */ c) =>
        (c.x - at(nearest).x) * fx + (c.y - at(nearest).y) * fy;
      const side = (/** @type {typeof cup} */ c) =>
        (c.y - at(nearest).y) * fx - (c.x - at(nearest).x) * fy;
      // How far each closes the way, to the sides and along it.
      const beside = (/** @type {typeof cup} */ c) => support(c.shape, -fy, fx) + half;
      const ahead = (/** @type {typeof cup} */ c) => support(c.shape, fx, fy) + half;
      // The stretch to the sides that this one and those abreast of it close to the car's middle.
      const group = [cup];
      let [low, high] = [side(cup) - beside(cup), side(cup) + beside(cup)];
      for (let grew = true; grew;) {
        grew = false;
        for (const c of cups) {
          if (group.includes(c) || Math.abs(along(c)) >= ahead(c)) continue;
          if (side(c) + beside(c) <= low || side(c) - beside(c) >= high) continue;
          group.push(c);
          [low, high] = [Math.min(low, side(c) - beside(c)), Math.max(high, side(c) + beside(c))];
          grew = true;
        }
      }
      passed.push(...group.map((c) => ({ cup: c, nearest })));
      let aside = high <= -low ? high + CUP_ROOM : low - CUP_ROOM;
      const extra = Math.max(
        ...group.map((c) => Math.ceil((support(c.shape, fx, fy) - CUP_RADIUS) * CUTS)),
        0,
      );
      const [full, end] = [CUP_FULL + extra, CUP_END + extra];
      const near = NEAR + Math.max(0, support(cup.shape, fx, fy) - CUP_RADIUS);
      const close = limits.filter((l) => Math.hypot(l.x - cup.x, l.y - cup.y) < near);
      for (let by = -end; by <= end; by++) {
        const i = loop ? (nearest + by + n) % n : nearest + by;
        if (i < 0 || i >= n) continue;
        const [p, q] = [at(i - 1), at(i + 1)];
        const length = Math.hypot(q.x - p.x, q.y - p.y) || 1;
        const out = aside * Math.min(1, (end - Math.abs(by)) / (end - full));
        // At a gate or on a ramp it keeps between the posts or sides.
        const most = Math.min(
          ...close
            .filter((l) => Math.hypot(at(i).x - l.x, at(i).y - l.y) <= AT_PASSAGE)
            .map((l) => l.free),
        );
        const kept = Math.max(-most, Math.min(most, out));
        line[i].x -= ((q.y - p.y) / length) * kept;
        line[i].y += ((q.x - p.x) / length) * kept;
      }
    }
  }
}

/**
 * Up to three computer cars on a track, stepped beside the player's race.
 * @param {{ track: Track, mode: import("./track.js").Mode, laps: number,
 *   car: import("./cars.js").Car, world?: import("./worlds.js").World, count: number,
 *   level: (typeof OPPONENT_LEVELS)[number], playerPlace?: number, places?: number[] }} options with
 *   `playerPlace` (spec 23-05, laps only) the computer cars take the other start grid places, front
 *   to back; `places` (spec 31-01) instead names each car's place, in the order of `states`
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
  places,
}) {
  if (!Number.isInteger(count) || count < 0 || count > MAX_OPPONENTS) {
    throw new Error(`Opponents are 0 to ${MAX_OPPONENTS}`);
  }
  if (!OPPONENT_LEVELS.includes(level)) throw new Error("Unknown opponent level");
  const onPlace = (/** @type {number} */ p) => Number.isInteger(p) && p >= 0 && p < GRID_PLACES;
  if (places && (places.length !== count || new Set(places.filter(onPlace)).size !== count)) {
    throw new Error("One different grid place for each opponent");
  }
  const grid = mode === "laps" && (places !== undefined || playerPlace !== undefined);
  if (
    grid &&
    !places &&
    (!Number.isInteger(playerPlace) || Number(playerPlace) < 0 || Number(playerPlace) > count)
  ) {
    throw new Error("The player's place is 0 to the number of opponents");
  }
  const setup = { track, mode, laps, car, world, assist: true };
  // Made even for no opponents, so a track that cannot be raced always throws.
  const { path, sides } = createRace(setup);
  const cups = solidSpots(track, mode);
  const checked = /** @type {Extract<ReturnType<typeof checkTrack>, { ok: true }>} */ (
    checkTrack(track, mode)
  );
  const { limits } = solidsOf(track, mode, checked, car.width);
  /** A way round for a computer car: its pieces and the middle of its road. */
  const routeOf = (
    /** @type {typeof path} */ pieces,
    /** @type {import("./track.js").Link[]} */ links,
  ) => {
    const found = roadLine(pieces, mode, links);
    passCups(found.line, cups, car.width, mode === "laps", limits);
    return { path: pieces, ...found };
  };
  const main = routeOf(path, checked.links);
  // By every side way (spec 32-11), with the places the main way has.
  const other = sides.length ? sideRoute(checked) : null;
  const aside = other && routeOf(other.path, other.links);
  const { speed, bend: cornering, ahead, wobble } = LEVELS[level];

  const drivers = Array.from({ length: count }, (_, slot) => {
    const place = grid
      ? (places?.[slot] ?? slot + (slot >= /** @type {number} */ (playerPlace) ? 1 : 0))
      : undefined;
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

    /** The way round this lap, the car's slot and lap taken in turns, and the piece waited for. */
    function route() {
      const by = aside && (slot + state.lap) % 2 ? aside : main;
      return { ...by, next: by === main ? state.road.next : sideRoutePlace(sides, state.road) };
    }

    /**
     * A point `by` places on from `i`, round the loop or stopping at the end.
     * @param {typeof main.line} line @param {number} i @param {number} by
     */
    const on = (line, i, by) =>
      mode === "laps" ? line[(i + by) % line.length] : line[Math.min(i + by, line.length - 1)];

    /** The point of the road nearest the car, looked for around the tile it is on its way to. */
    function nearest() {
      const { path, line, starts, next } = route();
      const n = path.length;
      let best = 0;
      let close = Infinity;
      for (let t = next - 2; t <= next; t++) {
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
      const { path, line, starts, next } = route();
      const n = path.length;
      const t = mode === "laps" ? next % n : Math.min(next, n - 1);
      const by = Math.round(ahead * CUTS);
      // Waiting for the line, it drives on past the middle, to cross it.
      const last = Math.floor((starts[t] + starts[t + 1]) / 2) + (next < n ? PAST : by);
      // How far on from `here` that is, round the loop; behind it counts as below zero.
      let room = last - here;
      if (mode === "laps") {
        room = ((room % line.length) + line.length) % line.length;
        if (room > line.length / 2) room -= line.length;
      }
      return room < by ? line[(here + room + line.length) % line.length] : on(line, here, by);
    }

    function drive() {
      const here = nearest();
      const aim = steerFor(here);
      const sway =
        ((wobble * Math.PI) / 180) * Math.sin(phase + body.tick * STEP * rate * 2 * Math.PI);
      const want = Math.atan2(aim.x - body.x, body.y - aim.y) + sway;
      const turn = Math.atan2(Math.sin(want - body.heading), Math.cos(want - body.heading));
      let bend = false;
      const { line } = route();
      for (let i = 0; i <= BEFORE_BEND * CUTS; i++) bend ||= on(line, here, i).curve;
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

    /** How far round a car still racing is: laps, then tiles, then how near the next one. */
    function progress() {
      const by = route();
      const n = by.path.length;
      const tile = by.path[mode === "laps" ? by.next % n : Math.min(by.next, n - 1)];
      // A jump is measured to its gap, the middle of the piece.
      const to = tile.type === "jump" ? jumpParts(tile).gap : tile;
      return [
        state.lap,
        mainPlace(sides, state.road),
        -Math.hypot(to.x + 0.5 - body.x, to.y + 0.5 - body.y),
      ];
    }

    return { state, controls, step, progress, push: race.push, boost: race.boost };
  });

  /**
   * Which of two cars placed better: the finished by time, then the others by how far they are.
   * @param {number} a @param {number} b
   */
  function better(a, b) {
    const [one, two] = [drivers[a], drivers[b]];
    const done = (/** @type {typeof one} */ d) => d.state.phase === "finished";
    if (done(one) !== done(two)) return done(one) ? -1 : 1;
    if (done(one)) return one.state.time - two.state.time || a - b;
    const [p, q] = [one.progress(), two.progress()];
    return q[0] - p[0] || q[1] - p[1] || q[2] - p[2] || a - b;
  }

  return {
    states: drivers.map((d) => d.state),
    controls: drivers.map((d) => d.controls),
    /** One fixed step for every opponent, countdown steps included. */
    step: () => drivers.forEach((d) => d.step()),
    /**
     * Drive the cars still racing to the end, with no collision, at most `maxSteps` further
     * steps (spec 31-01).
     * @param {number} maxSteps @returns {number[]} the cars' indexes, first placed first
     */
    finishAll(maxSteps) {
      for (let i = 0; i < maxSteps; i++) {
        const racing = drivers.filter((d) => d.state.phase !== "finished");
        if (!racing.length) break;
        racing.forEach((d) => d.step());
      }
      return drivers.map((_, i) => i).sort(better);
    },
    /** The computer car in this start slot takes a hit. @param {number} slot @param {import("./collision.js").Push} by */
    push: (slot, by) => drivers[slot].push(by),
    /** The computer car in this start slot takes a random boost. @param {number} slot */
    boost: (slot) => drivers[slot].boost(),
  };
}

/**
 * The place a finish time takes: 1 plus the opponents that finished strictly before it.
 * @param {number} playerTime the player's `state.time` at their finish
 * @param {{ phase: string, time: number }[]} states
 */
export const finishPlace = (playerTime, states) =>
  1 + states.filter((s) => s.phase === "finished" && s.time < playerTime).length;
