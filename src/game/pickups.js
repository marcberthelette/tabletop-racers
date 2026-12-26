// Random boosts (spec 30-03): on a track with `boosts` a small boost appears on the road now and
// then, blinks and goes. Where and when comes from the track's id and the race step alone, so every
// race, and every phone of a live race, has the same ones. Pure rules: no clock or chance.
import { circles } from "./collision.js";
import { roadPoint } from "./objects.js";
import { mulberry32 } from "./rng.js";
import { checkTrack, isLine, linksOf } from "./track.js";

export const PICKUP_RADIUS = 0.12;
/** In driving steps since Go: the first boost, the time from one to the next, and how long one stays. */
const FIRST = 300;
const EVERY = 600;
const STAYS = 360;
/** The step of its stay from which it blinks. */
const BLINKS = 270;
/** Where on a piece it may lie: along it, and either side of the middle as a share of the width. */
const ALONG = [0.2, 0.8];
const ACROSS = 0.3;

/**
 * @typedef {{ x: number, y: number, heading: number, blinking: boolean }} Boost heading: the way of
 *   the race there, in radians, 0 north, clockwise
 * @typedef {{ state: import("./drive.js").DriveState, boost: () => void }} Taker
 */

/** A 32-bit hash of a text (FNV-1a). @param {string} text */
function hash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/**
 * How strongly the boost there at step `n` is drawn (spec 30-04): it blinks every 10 steps, and
 * with `still`, for reduced motion, fades instead.
 * @param {number} n @param {boolean} still
 */
export function shownAlpha(n, still) {
  const into = ((n - FIRST) % EVERY) - BLINKS;
  if (into < 0) return 1;
  if (still) return 1 - (0.8 * (into + 1)) / (STAYS - BLINKS + 1);
  return Math.floor(into / 10) % 2 === 0 ? 1 : 0.15;
}

/**
 * The boosts of one race. `step` takes every car that is racing, once each driving step, with the
 * race's step count; `current` is the boost there is at a step; `reset` puts back what was taken.
 * @param {import("./track.js").Track} track @param {import("./track.js").Mode} mode
 * @param {string} id the track's id @param {{ length: number, width: number }} size the cars' size
 */
export function createPickups(track, mode, id, size) {
  const check = track.boosts === true ? checkTrack(track, mode) : null;
  /** @type {{ tile: import("./track.js").Tile, from: import("./pieces.js").Port | null }[]} */
  const pieces = [];
  if (check?.ok) {
    const links = linksOf(check.path, mode);
    check.path.forEach((tile, i) => {
      if (!isLine(tile.type) && tile.type !== "jump") pieces.push({ tile, from: links[i].in });
    });
  }
  /** The numbers of the boosts taken. @type {Set<number>} */
  const taken = new Set();
  /** Where a boost lies, by its number. @type {Map<number, Omit<Boost, "blinking">>} */
  const places = new Map();

  /** @param {number} number */
  function place(number) {
    let found = places.get(number);
    if (!found) {
      const random = mulberry32(hash(`${id}:${number}`));
      const { tile, from } = pieces[Math.floor(random() * pieces.length)];
      const far = ALONG[0] + random() * (ALONG[1] - ALONG[0]);
      const across = (random() * 2 - 1) * ACROSS;
      const { x, y } = roadPoint(tile, from, far, across);
      const [a, b] = [roadPoint(tile, from, far - 0.01, 0), roadPoint(tile, from, far + 0.01, 0)];
      found = { x, y, heading: Math.atan2(b.x - a.x, a.y - b.y) };
      places.set(number, found);
    }
    return found;
  }

  /** The number of the boost that is there at step `n`, or -1. @param {number} n */
  function at(n) {
    if (pieces.length === 0 || n < FIRST || (n - FIRST) % EVERY >= STAYS) return -1;
    const number = Math.floor((n - FIRST) / EVERY);
    return taken.has(number) ? -1 : number;
  }

  /** @param {number} n @returns {Boost | null} */
  function current(n) {
    const number = at(n);
    if (number < 0) return null;
    return { ...place(number), blinking: (n - FIRST) % EVERY >= BLINKS };
  }

  return {
    current,
    /** One car takes it, the first in the list. @param {Taker[]} cars @param {number} n */
    step(cars, n) {
      const number = at(n);
      if (number < 0) return;
      const { x, y } = place(number);
      const reach = PICKUP_RADIUS + size.width / 2;
      const taker = cars.find(
        ({ state }) =>
          !state.falling &&
          !state.air &&
          circles({ ...state, ...size }).some((p) => Math.hypot(p.x - x, p.y - y) < reach),
      );
      if (!taker) return;
      taken.add(number);
      taker.boost();
    },
    reset: () => taken.clear(),
  };
}
