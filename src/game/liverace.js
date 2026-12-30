// The rules of a live race that the phone decides alone ([[spec-14-04-live-race]]): when the lights
// begin, what a position says in the ghost's units, how the other cars are drawn between the
// messages that reach us, and who is ahead. Pure: the clock and the messages come in as arguments.
import { DEFAULT_LOOK, strictLook } from "./cars.js";
import { GATE_SLACK } from "./check.js";
import { courseOf, crossesGate, nothingPassed, passGate, pieceAt, waiting } from "./gates.js";
import { isWaypoint, nextWaypoint } from "./layers.js";
import { toLocal } from "./lobby.js";
import { footprint, isStartFinish } from "./pieces.js";
import { STEP as SIDES, linksOf } from "./track.js";
import { STEP as STEP_SECONDS } from "./drive.js";
import { countPieces, mainPlace } from "./ways.js";

/**
 * The look each member is drawn in (spec 15-03): the one the lobby gave, or the default for none
 * or a bad one, such as from a server that sends no looks.
 * @param {{ id: string, look?: unknown }[]} members
 * @returns {[string, import("./cars.js").Look][]}
 */
export const looksOf = (members) => members.map((m) => [m.id, strictLook(m.look) ?? DEFAULT_LOOK]);

/** The start lights last this long; the race starts when they go out. */
export const LIGHTS_MS = 3000;
/** Other cars are drawn this far behind their last message, so two points always surround it. */
export const DRAW_DELAY = 150;
/** A car with no message for longer than this is dimmed. */
export const STALE = 2000;
/** The phone sends its position this often, in milliseconds. */
export const SEND_EVERY = 100;
/** Points kept for each car: about 4 seconds of positions at 10 a second. */
const KEEP = 40;
/** The other cars a live race can have: seven, for the seven others in a full lobby. */
export const OTHERS = 7;
const TURN = 1000;

/**
 * When the lights begin on this phone's clock: 3 seconds before the server's start time.
 * @param {number} startAt the server's time of the start, in milliseconds
 * @param {number} offset the phone's clock offset (server minus phone)
 */
export const lightsAt = (startAt, offset) => toLocal(startAt, offset) - LIGHTS_MS;

/**
 * A car's position as the server wants it: whole numbers in the ghost's units (hundredths of a
 * tile, heading in thousandths of a turn, scale in hundredths) and the race time in steps, with
 * `b: 1` while it brakes (spec 29-01) and `a: 1` while it is in the air (spec 32-02).
 * @param {{ x: number, y: number, heading: number, scale?: number, air?: number }} car
 * @param {number} steps
 * @param {boolean} [braking]
 */
export function positionOf(car, steps, braking = false) {
  const turns = ((car.heading / (2 * Math.PI)) % 1) + 1;
  return {
    x: Math.round(car.x * 100),
    y: Math.round(car.y * 100),
    h: Math.round((turns % 1) * TURN) % TURN,
    f: Math.round((car.scale ?? 1) * 100),
    n: steps,
    ...(braking && { b: 1 }),
    ...((car.air ?? 0) > 0 && { a: 1 }),
  };
}

/** @typedef {{ track: import("./track.js").Track, mode: import("./track.js").Mode }} Course */

/**
 * Every cell of a piece with the piece's places in the race order: one, or a cross's two. A side
 * way's pieces have places between their split and join.
 * @param {import("./track.js").Tile[]} pieces @param {import("./track.js").Side[]} sides
 */
function placesByCell(pieces, sides) {
  /** @type {Map<string, number[]>} */
  const places = new Map();
  const put = (/** @type {import("./track.js").Tile} */ t, /** @type {number} */ i) => {
    for (const c of footprint(t)) {
      const key = `${c.x},${c.y}`;
      places.set(key, [...(places.get(key) ?? []), i]);
    }
  };
  pieces.forEach(put);
  for (const side of sides) {
    const gap = (side.join - side.split) / (side.path.length + 1);
    side.path.forEach((t, k) => put(t, side.split + (k + 1) * gap));
  }
  return places;
}

/** @type {WeakMap<import("./gates.js").Course, Map<string, number[]>>} once per track */
const cellPlaces = new WeakMap();

/**
 * How far round the lap a car is: the piece it is on, held between the last gate counted and the
 * next, so cutting a corner or leaving the road never moves it ahead of what it has done.
 * @param {import("./gates.js").Course} course @param {import("./gates.js").Passed} passed
 * @param {number} last the place of the last gate counted, 0 for none
 * @param {{ x: number, y: number }} [car] without it, the last gate's place
 * @param {number} [was] the place before, which tells a cross's two passes apart
 */
function placeAlong(course, passed, last, car, was = 0) {
  const { road } = course;
  const low = last === 0 ? 0 : pieceAt(road, last).along;
  if (!car) return low;
  let places = cellPlaces.get(course);
  if (!places) cellPlaces.set(course, (places = placesByCell(road.path, road.sides)));
  const ahead = waiting(course, passed).places.map((p) => pieceAt(road, p).along);
  const high = Math.max(low, ahead.length ? Math.max(...ahead) - 1 : road.path.length - 1);
  const here = places.get(`${Math.floor(car.x)},${Math.floor(car.y)}`) ?? [];
  const within = here.filter((p) => p >= low && p <= high);
  if (within.length) {
    return within.reduce((best, p) => (Math.abs(p - was) < Math.abs(best - was) ? p : best));
  }
  // Off any piece, or on one outside the stretch: where it was, held to the stretch. Only a piece
  // further on, past a gate it missed, takes it to the stretch's end.
  const n = road.path.length;
  const beyond = here.length > 0 && here.every((p) => (p - high + n) % n < n / 4);
  return beyond ? high : Math.min(high, Math.max(low, was));
}

/**
 * How far along the track the player is: whole laps and the place in this one.
 * @param {{ lap: number, next: number, sideNext?: number, road?: { next: number, sideNext: number },
 *   passed?: import("./gates.js").Passed, last?: number }} state
 * @param {number} tiles the number of tiles in the lap
 * @param {import("./track.js").Side[]} [sides] the track's side ways
 * @param {Course} [course] with it the place follows the gates, without it the pieces
 * @param {{ x: number, y: number }} [car]
 */
export const progressOf = (state, tiles, sides = [], course, car) =>
  state.lap * tiles +
  (course && state.passed
    ? placeAlong(
        courseOf(course.track, course.mode),
        state.passed,
        state.last ?? 0,
        car,
        (state.road?.next ?? 1) - 1,
      )
    : mainPlace(sides, state.road ?? state) - 1);

/**
 * @typedef {{ x: number, y: number, h: number, f: number, n?: number, b?: number, a?: number }} Pos
 * @typedef {{ at: number, x: number, y: number, h: number, f: number, n: number, b: boolean, a: boolean }} Point
 * `n` is the sender's race time in steps, and `since` in a member the arrival of its last change.
 */

/**
 * The other cars of a live race. `add` takes a position as it arrives (with the phone's own time of
 * arrival), `cars` says where each is drawn at a time, and `progress` how far along the track each
 * is, for the player's place.
 * @param {{ x: number, y: number, type?: string, skip?: boolean }[]} path the tiles of the track in
 *   racing order, those removed as waypoints marked `skip`
 * @param {number} [topSpeed] no car is taken to move faster than this, in tiles per second
 * @param {import("./track.js").Side[]} [sides] the track's side ways (spec 32-11)
 * @param {Course} [course] with it the other cars are placed by the gates
 */
export function createRemotes(path, topSpeed = Infinity, sides = [], course) {
  const pieces = /** @type {import("./track.js").Tile[]} */ (path);
  const places = placesByCell(pieces, sides);
  const gated = course && courseOf(course.track, course.mode);
  // With a waypoint removed, a racer is placed by the waypoints passed, as the player is.
  const shortcuts = [pieces, ...sides.map((s) => s.path)].some((way) =>
    way.some((t) => !isWaypoint(t)),
  );
  const first = nextWaypoint(path, 0);
  let waypoints = 0;
  for (let i = first; i < path.length; i = nextWaypoint(path, i)) waypoints++;
  const laps = isStartFinish(pieces[0].type);
  const links = linksOf(pieces, laps ? "laps" : "aToB");
  const [dx, dy] = SIDES[links[0].out?.dir ?? 0];
  /**
   * How far past the line a point is, in the direction of the race.
   * @param {{ x: number, y: number }} p
   */
  const along = (p) => (p.x - path[0].x - 0.5) * dx + (p.y - path[0].y - 0.5) * dy;
  /** @type {Map<string, { slot: number, points: Point[], done: boolean, lap: number, tile: number, next: number, sideNext: number, passed: number, since: number, held?: import("./track.js").Tile, gates: import("./gates.js").Passed, last: number, at?: { x: number, y: number }, place: number }>} */
  const members = new Map();

  /** @param {string} id @param {number} [slot] */
  function join(id, slot) {
    let m = members.get(id);
    if (!m) {
      const slotted = slot ?? members.size;
      m = {
        slot: slotted,
        points: [],
        done: false,
        lap: 0,
        tile: 0,
        next: first,
        sideNext: 0,
        passed: 0,
        since: 0,
        gates: nothingPassed(),
        last: 0,
        place: 0,
      };
      members.set(id, m);
    }
    return m;
  }

  /**
   * Count the waypoints and the line between two positions of a car, so none is jumped over. A
   * missed one is made good at the line: a lap counts with half the waypoints passed.
   * @param {{ next: number, sideNext: number, passed: number, lap: number, held?: import("./track.js").Tile }} m
   * @param {{ x: number, y: number }} from @param {{ x: number, y: number }} to in tiles
   */
  function follow(m, from, to) {
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 0.25));
    let before = along(from);
    for (let i = 1; i <= steps; i++) {
      const p = {
        x: from.x + ((to.x - from.x) * i) / steps,
        y: from.y + ((to.y - from.y) * i) / steps,
      };
      const x = Math.floor(p.x);
      const y = Math.floor(p.y);
      const here = places.get(`${x},${y}`) ?? [];
      const covered = (/** @type {import("./track.js").Tile} */ t) =>
        footprint(t).some((c) => c.x === x && c.y === y);
      // A cross counts its next pass only once the car has been off it (spec 32-07).
      if (m.held && !covered(m.held)) m.held = undefined;
      const done = countPieces({ path: pieces, links, sides }, m, covered, m.held);
      if (done) {
        if (done.tile.type === "cross") m.held = done.tile;
        // A join reached by the side way credits the main way's waypoints it stands for.
        for (let i = m.next; i < done.next; i = nextWaypoint(path, i)) m.passed++;
        m.next = done.next;
        m.sideNext = done.sideNext;
      }
      const now = along(p);
      const onLine = here.includes(0);
      if (laps && onLine && before < 0 && now >= 0 && m.passed * 2 >= waypoints) {
        m.lap++;
        m.next = first;
        m.sideNext = 0;
        m.passed = 0;
      }
      before = now;
    }
  }
  /**
   * Count the gates and the line between two positions of a car. A lap counts at the line with
   * half the gates seen, as positions come only a few times a second.
   * @param {NonNullable<ReturnType<typeof members.get>>} m
   * @param {import("./gates.js").Course} by
   * @param {{ x: number, y: number }} from @param {{ x: number, y: number }} to in tiles
   */
  function followGates(m, by, from, to) {
    for (let found = true; found;) {
      found = false;
      for (const place of waiting(by, m.gates).places) {
        const gate = /** @type {import("./gates.js").GateLine} */ (by.lines.get(place));
        if (!crossesGate(gate, from, to, GATE_SLACK)) continue;
        m.gates = /** @type {import("./gates.js").Passed} */ (passGate(by, m.gates, place));
        m.last = place;
        m.passed++;
        found = true;
        break;
      }
    }
    const onLine = places.get(`${Math.floor(to.x)},${Math.floor(to.y)}`)?.includes(0);
    if (laps && onLine && along(from) < 0 && along(to) >= 0 && m.passed * 2 >= by.gates.length) {
      m.lap++;
      m.gates = nothingPassed();
      m.last = 0;
      m.passed = 0;
      m.place = 0;
    }
    m.at = to;
  }
  /** @param {NonNullable<ReturnType<typeof members.get>>} m */
  const reached = (m) => {
    if (gated) {
      m.place = placeAlong(gated, m.gates, m.last, m.at, m.place);
      return m.lap * path.length + m.place;
    }
    return m.lap * path.length + (shortcuts ? mainPlace(sides, m) - 1 : m.tile);
  };

  return {
    join,
    /** @param {string} id @param {Pos} pos @param {number} arrived the phone's time in milliseconds */
    add(id, pos, arrived) {
      const m = join(id);
      // Where it was last on the ground: a car in the air is not placed (spec 32-02).
      const last = m.points.findLast((p) => !p.a) ?? pos;
      const n = pos.n ?? 0;
      if (n !== m.points.at(-1)?.n) m.since = arrived;
      m.points.push({
        at: arrived,
        x: pos.x,
        y: pos.y,
        h: pos.h,
        f: pos.f,
        n,
        b: pos.b === 1,
        a: pos.a === 1,
      });
      if (m.points.length > KEEP) m.points.shift();
      if (gated) {
        // Gates count in the air; the line never does.
        const before = m.points.at(-2) ?? pos;
        // Coming back from a fall is a jump across the table, not a drive: it counts nothing.
        if (before.f < 100) {
          m.at = { x: pos.x / 100, y: pos.y / 100 };
          return;
        }
        followGates(
          m,
          gated,
          { x: before.x / 100, y: before.y / 100 },
          { x: pos.x / 100, y: pos.y / 100 },
        );
        return;
      }
      if (pos.a === 1) return;
      if (shortcuts) {
        follow(m, { x: last.x / 100, y: last.y / 100 }, { x: pos.x / 100, y: pos.y / 100 });
        return;
      }
      const here = places.get(`${Math.floor(pos.x / 100)},${Math.floor(pos.y / 100)}`);
      if (here === undefined) return;
      // Of a cross's two passes, the one nearer to where the car was, ahead of it if both are.
      const off = (/** @type {number} */ t) => {
        const ahead = (t - m.tile + path.length) % path.length;
        return Math.min(ahead * 2, (path.length - ahead) * 2 + 1);
      };
      const tile = here.reduce((best, t) => (off(t) < off(best) ? t : best));
      const move = tile - m.tile;
      if (move < -path.length / 2) m.lap += 1;
      else if (move > path.length / 2) m.lap -= 1;
      m.tile = tile;
    },
    /** @param {string} id */
    remove: (id) => void members.delete(id),
    /** The member has finished: no longer racing. @param {string} id */
    finish(id) {
      const m = members.get(id);
      if (m) m.done = true;
    },
    /** @param {string} id */
    progress: (id) => {
      const m = members.get(id);
      return m ? reached(m) : 0;
    },
    /** @param {string} id */
    size: (id) => members.get(id)?.points.length ?? 0,
    /** The progress of each member still racing. */
    racing: () => [...members.values()].filter((m) => !m.done).map(reached),
    /**
     * Where each car is drawn at this time, 150 ms behind, between the two points around it and
     * never past the last one. With each, for collision (spec 23-04), its velocity and whether
     * it is solid: racing, not falling or in the air, heard from and its race clock moving in the last
     * 2 seconds.
     * @param {number} now
     */
    cars(now) {
      const t = now - DRAW_DELAY;
      return [...members.entries()]
        .filter(([, m]) => m.points.length > 0)
        .map(([id, m]) => {
          const p = m.points;
          const last = p[p.length - 1];
          let a = p[0];
          let b = p[0];
          let k = 0;
          if (t >= last.at) a = b = last;
          else if (t > p[0].at) {
            const i = p.findIndex((q) => q.at > t);
            a = p[i - 1];
            b = p[i];
            k = (t - a.at) / (b.at - a.at);
          }
          let turn = b.h - a.h;
          if (turn > TURN / 2) turn -= TURN;
          if (turn < -TURN / 2) turn += TURN;
          // The two points around where it is drawn, or the last two when it is at the last one.
          const [from, to] = a === b ? [p[p.length - 2] ?? a, b] : [a, b];
          const seconds = (to.n - from.n) * STEP_SECONDS;
          let vx = seconds > 0 ? (to.x - from.x) / 100 / seconds : 0;
          let vy = seconds > 0 ? (to.y - from.y) / 100 / seconds : 0;
          const speed = Math.hypot(vx, vy);
          if (speed > topSpeed) [vx, vy] = [(vx * topSpeed) / speed, (vy * topSpeed) / speed];
          // As `braking`, from the earlier of the two points.
          const air = a.a;
          const solid =
            !air &&
            !m.done &&
            p.length > 1 &&
            from.f >= 100 &&
            to.f >= 100 &&
            to.at - from.at <= STALE &&
            now - last.at <= STALE &&
            now - m.since <= STALE;
          // As delayed as the car; off once it has finished or gone quiet (spec 29-02).
          const braking = a.b && !m.done && now - last.at <= STALE;
          const heading = ((a.h + turn * k) / TURN) * 2 * Math.PI;
          return {
            id,
            vx,
            vy,
            solid,
            air,
            slot: m.slot,
            braking,
            // Braking while it moves against its heading: the white lights, not the red.
            reversing: braking && vx * Math.sin(heading) - vy * Math.cos(heading) < 0,
            x: (a.x + (b.x - a.x) * k) / 100,
            y: (a.y + (b.y - a.y) * k) / 100,
            heading,
            scale: (a.f + (b.f - a.f) * k) / 100,
            dim: p.length < 2 || now - last.at > STALE,
          };
        });
    },
  };
}

/**
 * The player's place among those still racing, and how many are. Those who have finished are out.
 * @param {number} own the player's progress
 * @param {{ racing: () => number[] }} remotes
 */
export function placeOf(own, remotes) {
  const others = remotes.racing();
  return { place: 1 + others.filter((p) => p > own).length, total: others.length + 1 };
}
