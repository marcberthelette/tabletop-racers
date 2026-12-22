// The rules of a live race that the phone decides alone ([[spec-14-04-live-race]]): when the lights
// begin, what a position says in the ghost's units, how the other cars are drawn between the
// messages that reach us, and who is ahead. Pure: the clock and the messages come in as arguments.
import { DEFAULT_LOOK, strictLook } from "./cars.js";
import { toLocal } from "./lobby.js";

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
 * tile, heading in thousandths of a turn, scale in hundredths) and the race time in steps.
 * @param {{ x: number, y: number, heading: number, scale?: number }} car @param {number} steps
 */
export function positionOf(car, steps) {
  const turns = ((car.heading / (2 * Math.PI)) % 1) + 1;
  return {
    x: Math.round(car.x * 100),
    y: Math.round(car.y * 100),
    h: Math.round((turns % 1) * TURN) % TURN,
    f: Math.round((car.scale ?? 1) * 100),
    n: steps,
  };
}

/**
 * How far along the track the player is: whole laps plus the tiles counted.
 * @param {{ lap: number, next: number }} state @param {number} tiles the number of tiles in the lap
 */
export const progressOf = (state, tiles) => state.lap * tiles + state.next - 1;

/**
 * @typedef {{ x: number, y: number, h: number, f: number }} Pos
 * @typedef {{ at: number, x: number, y: number, h: number, f: number }} Point
 */

/**
 * The other cars of a live race. `add` takes a position as it arrives (with the phone's own time of
 * arrival), `cars` says where each is drawn at a time, and `progress` how far along the track each
 * is, for the player's place.
 * @param {{ x: number, y: number }[]} path the tiles of the track in racing order
 */
export function createRemotes(path) {
  const tiles = new Map(path.map((t, i) => [`${t.x},${t.y}`, i]));
  /** @type {Map<string, { slot: number, points: Point[], done: boolean, lap: number, tile: number }>} */
  const members = new Map();

  /** @param {string} id @param {number} [slot] */
  function join(id, slot) {
    let m = members.get(id);
    if (!m) {
      m = { slot: slot ?? members.size, points: [], done: false, lap: 0, tile: 0 };
      members.set(id, m);
    }
    return m;
  }

  return {
    join,
    /** @param {string} id @param {Pos} pos @param {number} arrived the phone's time in milliseconds */
    add(id, pos, arrived) {
      const m = join(id);
      m.points.push({ at: arrived, x: pos.x, y: pos.y, h: pos.h, f: pos.f });
      if (m.points.length > KEEP) m.points.shift();
      const tile = tiles.get(`${Math.floor(pos.x / 100)},${Math.floor(pos.y / 100)}`);
      if (tile === undefined) return;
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
      return m ? m.lap * path.length + m.tile : 0;
    },
    /** @param {string} id */
    size: (id) => members.get(id)?.points.length ?? 0,
    /** The progress of each member still racing. */
    racing: () =>
      [...members.values()].filter((m) => !m.done).map((m) => m.lap * path.length + m.tile),
    /**
     * Where each car is drawn at this time, 150 ms behind, between the two points around it and
     * never past the last one.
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
          return {
            id,
            slot: m.slot,
            x: (a.x + (b.x - a.x) * k) / 100,
            y: (a.y + (b.y - a.y) * k) / 100,
            heading: ((a.h + turn * k) / TURN) * 2 * Math.PI,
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
