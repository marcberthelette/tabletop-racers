// Toy cars bumping into each other (spec 23-01). A car is two circles on its long axis. Pure
// rules: no clock or chance, so the same bodies in the same order give the same pushes.

/** How much of the closing speed comes back after a hit. */
export const BOUNCE = 0.5;
/** How many times that exchange of speed each choice of Hits gives: a toy car may fly off. */
export const HIT_STRENGTHS = { light: 1, normal: 1.5, strong: 3 };
/** @typedef {keyof typeof HIT_STRENGTHS} Hits */
/** How many steps the tyres stay loose after a knock, for each choice of Skid. */
export const SKID_STEPS = { none: 0, short: 20, long: 45 };
/** @typedef {keyof typeof SKID_STEPS} Skid */
/** A hit closing slower than this, in tiles per second, only nudges: no skid. */
const KNOCK = 0.2;

/**
 * @typedef {object} Body
 * @property {string | number} key names the car across steps
 * @property {number} x in tiles
 * @property {number} y in tiles
 * @property {number} heading radians, 0 north, clockwise
 * @property {number} vx tiles per second
 * @property {number} vy tiles per second
 * @property {number} length in tiles
 * @property {number} width in tiles
 * @property {boolean} solid whether it can bump now
 * @typedef {{ dx: number, dy: number, dvx: number, dvy: number, skid?: number }} Push `skid`: steps
 *   of loose tyres
 */

/**
 * The middles of a car's two circles: nose, then tail.
 * @param {{ x: number, y: number, heading: number, length: number, width: number }} body
 */
export function circles({ x, y, heading, length, width }) {
  const out = (length - width) / 2;
  const [fx, fy] = [Math.sin(heading) * out, -Math.cos(heading) * out];
  return [
    { x: x + fx, y: y + fy },
    { x: x - fx, y: y - fy },
  ];
}

/**
 * The deepest overlap of two cars' circles, the first in a fixed order on a tie: how deep, and the
 * direction from `a` to `b` (east when the centres are the same). Null when they do not touch.
 * @param {Body} a @param {Body} b
 */
function contact(a, b) {
  const reach = (a.width + b.width) / 2;
  let deepest = null;
  for (const p of circles(a)) {
    for (const q of circles(b)) {
      const distance = Math.hypot(q.x - p.x, q.y - p.y);
      const overlap = reach - distance;
      if (overlap <= (deepest?.overlap ?? 0)) continue;
      const [nx, ny] = distance ? [(q.x - p.x) / distance, (q.y - p.y) / distance] : [1, 0];
      deepest = { overlap, nx, ny };
    }
  }
  return deepest;
}

/** Whether two cars overlap, whatever their `solid`. @param {Body} a @param {Body} b */
export const touching = (a, b) => contact(a, b) !== null;

/**
 * The contacts of one race: make a new one for each race and Restart. Two cars bump only after a
 * step in which both were solid and not touching, so a car put back onto another never flies
 * apart from it.
 * @param {number} [strength] scales the speed a hit exchanges, not how far overlapping cars move
 * @param {number} [skid] steps the tyres stay loose after a knock
 */
export function createContacts(strength = 1, skid = 0) {
  /** The pairs that have been apart. @type {Set<string>} */
  let apart = new Set();

  return {
    /**
     * One race step, with every car: the push each pushed car takes. Changes no body.
     * @param {Body[]} bodies
     * @returns {Map<Body["key"], Push>}
     */
    step(bodies) {
      /** @type {Map<Body["key"], Push>} */
      const pushes = new Map();
      /** @param {Body} body @param {number} sign @param {Push} push */
      const add = (body, sign, push) => {
        const sum = pushes.get(body.key) ?? { dx: 0, dy: 0, dvx: 0, dvy: 0 };
        pushes.set(body.key, {
          dx: sum.dx + sign * push.dx,
          dy: sum.dy + sign * push.dy,
          dvx: sum.dvx + sign * push.dvx,
          dvy: sum.dvy + sign * push.dvy,
          ...(sum.skid || push.skid ? { skid: Math.max(sum.skid ?? 0, push.skid ?? 0) } : {}),
        });
      };
      /** @type {Set<string>} */
      const next = new Set();
      const solid = bodies.filter((body) => body.solid);
      solid.forEach((a, i) => {
        for (const b of solid.slice(i + 1)) {
          const pair = JSON.stringify([a.key, b.key].sort());
          const hit = contact(a, b);
          if (hit && !apart.has(pair)) continue;
          next.add(pair);
          if (!hit) continue;
          const { overlap, nx, ny } = hit;
          // Equal weights: each moves half the overlap, and if they are closing they exchange
          // velocity along the line between the circles.
          const closing = Math.max(0, (a.vx - b.vx) * nx + (a.vy - b.vy) * ny);
          const bounce = ((closing * (1 + BOUNCE)) / 2) * strength;
          const push = {
            dx: (nx * overlap) / 2,
            dy: (ny * overlap) / 2,
            dvx: nx * bounce,
            dvy: ny * bounce,
            ...(skid && closing > KNOCK ? { skid } : {}),
          };
          add(a, -1, push);
          add(b, 1, push);
        }
      });
      apart = next;
      return pushes;
    },
  };
}

/**
 * One racing step's hits in a live race (spec 23-04), from where this phone draws the others: only
 * the player's own car takes its push.
 * @param {ReturnType<typeof createContacts>} contacts
 * @param {{ state: import("./race.js").RaceState, push: (by: Push) => void }} race
 * @param {{ id: string, x: number, y: number, heading: number, vx: number, vy: number,
 *   solid: boolean }[]} others
 * @param {{ length: number, width: number }} car
 */
export function bumpLive(contacts, race, others, { length, width }) {
  const { x, y, heading, vx, vy, falling, air } = race.state.car;
  const solid = race.state.phase === "racing" && !falling && !air;
  // A member's ID is never empty, so the empty key is the player's.
  const own = { key: "", x, y, heading, vx, vy, length, width, solid };
  const bodies = [own, ...others.map((o) => ({ ...o, key: o.id, length, width }))];
  const push = contacts.step(bodies).get("");
  if (push) race.push(push);
}

/**
 * The room's three choices as its `state` says them (spec 23-04): one that is missing, as from an
 * older server, or unknown reads as off, normal and none.
 * @param {Record<string, unknown>} state
 * @returns {{ collision: boolean, hits: Hits, skid: Skid }}
 */
export function roomChoices({ collision, hits, skid }) {
  const known = (/** @type {object} */ list, /** @type {unknown} */ value) =>
    typeof value === "string" && Object.hasOwn(list, value);
  return {
    collision: collision === true,
    hits: known(HIT_STRENGTHS, hits) ? /** @type {Hits} */ (hits) : "normal",
    skid: known(SKID_STEPS, skid) ? /** @type {Skid} */ (skid) : "none",
  };
}

/**
 * One racing step's hits in a race against the computer (spec 23-02), after every car has driven:
 * the player and the computer's cars are solid while racing and not falling, and each takes its
 * push.
 * @param {ReturnType<typeof createContacts>} contacts
 * @param {{ state: import("./race.js").RaceState, push: (by: Push) => void }} race
 * @param {{ states: import("./race.js").RaceState[], push: (slot: number, by: Push) => void }} computer
 * @param {{ length: number, width: number }} car
 */
export function bump(contacts, race, computer, { length, width }) {
  const bodies = [race.state, ...computer.states].map((state, key) => {
    const { x, y, heading, vx, vy, falling, air } = state.car;
    const solid = state.phase === "racing" && !falling && !air;
    return { key, x, y, heading, vx, vy, length, width, solid };
  });
  for (const [key, push] of contacts.step(bodies)) {
    if (key === 0) race.push(push);
    else computer.push(Number(key) - 1, push);
  }
}
