// A tournament (spec 31-01): 4 or 8 races, points by finishing place and field size, the standings,
// each race's grid and the draw of its tracks. Pure rules: the random numbers come in as arguments.
import { joinLayers, readLayers, readTrackId } from "./layers.js";
import { OPPONENT_LEVELS } from "./opponents.js";
import { MAX_LAPS, MIN_LAPS } from "./race-screen.js";

/** @type {readonly number[]} */
export const RACE_COUNTS = [4, 8];
/** @type {readonly ["reverse", "standings"]} */
export const GRID_ORDERS = /** @type {const} */ (["reverse", "standings"]);
/** Points for 1st to 8th of 8; a smaller field takes the last of them. */
export const POINTS = [15, 12, 9, 6, 4, 2, 1, 0];

/**
 * @typedef {object} Standing
 * @property {string} id
 * @property {number} seat the index in `newStandings`' ids
 * @property {number} points
 * @property {(number | null)[]} places one per race run; null is a race not finished
 */

/**
 * @param {number | null} place 1 to `drivers`, or null for no finish
 * @param {number} drivers 2 to 8
 */
export const pointsFor = (place, drivers) =>
  place === null ? 0 : POINTS[POINTS.length - drivers + place - 1];

/** @param {string[]} ids @returns {Standing[]} */
export const newStandings = (ids) => ids.map((id, seat) => ({ id, seat, points: 0, places: [] }));

/**
 * More points; then more 1st places, then more 2nd places, and so on; then the better place in the
 * latest race; then the lower seat.
 * @param {Standing} a @param {Standing} b
 */
function ahead(a, b) {
  if (a.points !== b.points) return b.points - a.points;
  for (let place = 1; place <= POINTS.length; place++) {
    const count = (/** @type {Standing} */ s) => s.places.filter((p) => p === place).length;
    if (count(a) !== count(b)) return count(b) - count(a);
  }
  const latest = (/** @type {Standing} */ s) => s.places.at(-1) ?? Number.MAX_SAFE_INTEGER;
  return latest(a) - latest(b) || a.seat - b.seat;
}

/**
 * The standings after one more race.
 * @param {Standing[]} standings @param {string[]} finishers ids of those who finished, first first
 * @returns {Standing[]} new ones, best first
 */
export function addRace(standings, finishers) {
  const known = new Set(standings.map((s) => s.id));
  const order = finishers.filter((id) => known.has(id));
  return standings
    .map((s) => {
      const at = order.indexOf(s.id);
      const place = at < 0 ? null : at + 1;
      return {
        ...s,
        points: s.points + pointsFor(place, standings.length),
        places: [...s.places, place],
      };
    })
    .sort(ahead);
}

/**
 * The next race's grid, front to back: shuffled for the first race.
 * @param {Standing[]} standings best first
 * @param {(typeof GRID_ORDERS)[number]} order
 * @param {() => number} random
 */
export function gridFor(standings, order, random) {
  const ids = standings.map((s) => s.id);
  if (standings.some((s) => s.places.length > 0)) {
    return order === "reverse" ? ids.reverse() : ids;
  }
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids;
}

/**
 * The tracks of a tournament. Each slot takes a source drawn evenly from those with a track left,
 * then one of those tracks, so many saved tracks do not crowd out the others.
 * @template T
 * @param {{ builtIn: T[], mine: T[], fresh: null | ((seed: number) => T) }} pool
 * @param {number} count
 * @param {() => number} random
 * @returns {T[]}
 */
export function drawTracks({ builtIn, mine, fresh }, count, random) {
  if (!fresh && !builtIn.length && !mine.length) throw new Error("No track to draw");
  const pick = (/** @type {number} */ n) => Math.floor(random() * n);
  const used = new Set();
  /** @type {T[]} */
  const drawn = [];
  const left = () => {
    const last = drawn.at(-1);
    const sources = [builtIn, mine]
      .map((list) => list.filter((t) => !used.has(t) && t !== last))
      .filter((list) => list.length > 0);
    return /** @type {(T[] | null)[]} */ (fresh ? [...sources, null] : sources);
  };
  while (drawn.length < count) {
    let sources = left();
    if (!sources.length) {
      used.clear();
      sources = left();
    }
    // Only one track in the pool: it comes again.
    if (!sources.length) sources = [[/** @type {T} */ (drawn.at(-1))]];
    const list = sources[pick(sources.length)];
    const track = list
      ? list[pick(list.length)]
      : /** @type {(seed: number) => T} */ (fresh)(pick(2 ** 32));
    used.add(track);
    drawn.push(track);
  }
  return drawn;
}

/**
 * A track of a tournament: the plain code, its waypoint section and its surface sections, as the
 * lobby's messages carry them (spec 31-02).
 * @typedef {{ name: string, code: string, layers: string, surfaces: string }} Chosen
 * @typedef {"builtIn" | "mine" | "fresh"} Source
 * @typedef {{ races: number, choose: "draw" | "pick", sources: Source[],
 *   length: "small" | "medium" | "long", road: "skinny" | "wide" | "both", laps: number,
 *   opponents: number, level: (typeof OPPONENT_LEVELS)[number],
 *   order: (typeof GRID_ORDERS)[number] }} Setup
 */

/** @type {Setup} */
const SETUP = {
  races: 4,
  choose: "draw",
  sources: ["builtIn"],
  length: "medium",
  road: "both",
  laps: 3,
  opponents: 3,
  level: "medium",
  order: "reverse",
};

/** The saved choices: each invalid one reads as its default. @param {any} data @returns {Setup} */
export function readSetup(data) {
  /** @template T @param {readonly T[]} known @param {unknown} value @param {T} usual */
  const one = (known, value, usual) => known.find((k) => k === value) ?? usual;
  const sources = /** @type {Source[]} */ (["builtIn", "mine", "fresh"]).filter((s) =>
    Array.isArray(data?.sources) ? data.sources.includes(s) : false,
  );
  const laps = Array.from({ length: MAX_LAPS - MIN_LAPS + 1 }, (_, i) => MIN_LAPS + i);
  return {
    races: one(RACE_COUNTS, data?.races, SETUP.races),
    choose: one(["draw", "pick"], data?.choose, SETUP.choose),
    sources: sources.length ? sources : [...SETUP.sources],
    length: one(["small", "medium", "long"], data?.length, SETUP.length),
    road: one(["skinny", "wide", "both"], data?.road, SETUP.road),
    laps: one(laps, data?.laps, SETUP.laps),
    opponents: one([1, 2, 3], data?.opponents, SETUP.opponents),
    level: one(OPPONENT_LEVELS, data?.level, SETUP.level),
    order: one(GRID_ORDERS, data?.order, SETUP.order),
  };
}

/** The lap track a choice names, or null when it does not read. @param {Chosen} chosen */
export function trackOfChoice({ code, layers, surfaces }) {
  const id = surfaces === "" ? code : `${code}.${surfaces}`;
  const read = readTrackId(id);
  if (!read.ok || read.mode !== "laps") return null;
  const marked = readLayers(read.track, "laps", joinLayers(layers, id));
  return marked.ok ? marked.track : null;
}

/**
 * The grid of a race against the computer: the player is "you", computer car `i` is `i + 1`.
 * @param {Standing[]} standings @param {(typeof GRID_ORDERS)[number]} order
 * @param {() => number} random
 * @param {boolean} front whether the player must stand in front (a free-lap track, spec 23-06)
 */
export function soloGrid(standings, order, random, front) {
  let ids = gridFor(standings, order, random);
  if (front) ids = ["you", ...ids.filter((id) => id !== "you")];
  return {
    ids,
    playerPlace: ids.indexOf("you"),
    places: Array.from({ length: ids.length - 1 }, (_, i) => ids.indexOf(String(i + 1))),
  };
}

/**
 * The finishing order of a race against the computer. The player is ahead of a car with the same
 * time, as `finishPlace` has it, and of every car still racing.
 * @param {number} time the player's
 * @param {number[]} order the computer cars' indexes, first placed first
 * @param {{ phase: string, time: number }[]} states theirs
 */
export function soloFinishers(time, order, states) {
  const before = order.filter((i) => states[i].phase === "finished" && states[i].time < time);
  const after = order.filter((i) => !before.includes(i));
  const id = (/** @type {number} */ i) => String(i + 1);
  return [...before.map(id), "you", ...after.map(id)];
}

/**
 * The standings as the list shows them.
 * @param {Standing[]} standings best first @param {Record<string, string>} names
 */
export const standingRows = (standings, names) =>
  standings.map((s, i) => ({
    place: i + 1,
    name: names[s.id] ?? "",
    points: s.points,
    gained: pointsFor(s.places.at(-1) ?? null, standings.length),
    you: s.id === "you",
  }));

/**
 * The standings as the lobby server tells them (spec 31-04): best first, `last` the place in the
 * latest race or null, `gone` a racer who left.
 * @param {{ id: string, name: string, points: number, last: number | null, gone: boolean }[]} standings
 * @param {string} you the player's member id
 */
export const serverRows = (standings, you) =>
  standings.map((s, i) => ({
    place: i + 1,
    name: s.name,
    points: s.points,
    gained: pointsFor(s.last, standings.length),
    you: s.id === you,
    gone: s.gone,
  }));
