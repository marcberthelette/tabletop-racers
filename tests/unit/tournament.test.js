// Spec 31-01: tournament rules.
import assert from "node:assert/strict";
import test from "node:test";
import { gridPose } from "../../src/game/grid.js";
import { createOpponents } from "../../src/game/opponents.js";
import { mulberry32 } from "../../src/game/rng.js";
import { TOY_CAR } from "../../src/game/cars.js";
import { COUNTDOWN } from "../../src/game/race.js";
import {
  GRID_ORDERS,
  POINTS,
  RACE_COUNTS,
  addRace,
  drawTracks,
  gridFor,
  newStandings,
  pointsFor,
} from "../../src/game/tournament.js";
import { SHORT_LOOP, TRACKS } from "../../src/game/tracks.js";
import { checkTrack } from "../../src/game/track.js";

const IDS = ["a", "b", "c", "d", "e", "f", "g", "h"];
const points = (/** @type {{ id: string, points: number }[]} */ standings) =>
  standings.map((s) => s.points);
const ids = (/** @type {{ id: string }[]} */ standings) => standings.map((s) => s.id);
/** A `random` that gives these values in turn. @param {number[]} values */
const fixed = (values) => {
  let i = 0;
  return () => values[i++ % values.length];
};

test("the choices", () => {
  assert.deepEqual(RACE_COUNTS, [4, 8]);
  assert.deepEqual(GRID_ORDERS, ["reverse", "standings"]);
  assert.deepEqual(POINTS, [15, 12, 9, 6, 4, 2, 1, 0]);
});

test("points: 8 drivers, and 5, take the last values of the list", () => {
  assert.deepEqual(points(addRace(newStandings(IDS), IDS)), [15, 12, 9, 6, 4, 2, 1, 0]);
  const five = IDS.slice(0, 5);
  assert.deepEqual(points(addRace(newStandings(five), five)), [6, 4, 2, 1, 0]);
  assert.equal(pointsFor(null, 5), 0);
  assert.equal(pointsFor(1, 2), 1);
});

test("did not finish: 0 and a null place; a stranger is ignored", () => {
  const next = addRace(newStandings(IDS.slice(0, 5)), ["b", "zz", "a", "c"]);
  assert.deepEqual(ids(next), ["b", "a", "c", "d", "e"]);
  assert.deepEqual(points(next), [6, 4, 2, 0, 0]);
  assert.deepEqual(
    next.map((s) => s.places),
    [[1], [2], [3], [null], [null]],
  );
});

test("standings are new ones, in the given order with their seats", () => {
  const start = newStandings(["a", "b"]);
  assert.deepEqual(start, [
    { id: "a", seat: 0, points: 0, places: [] },
    { id: "b", seat: 1, points: 0, places: [] },
  ]);
  addRace(start, ["b", "a"]);
  assert.deepEqual(start[0].places, []);
});

/** @param {[string, number, (number | null)[]][]} rows in seat order; then a race nobody finishes */
const order = (rows) =>
  ids(
    addRace(
      rows.map(([id, pts, places], seat) => ({ id, seat, points: pts, places })),
      [],
    ),
  );

test("tie: more wins, then more seconds, then the latest race, then the lower seat", () => {
  assert.deepEqual(
    order([
      ["a", 12, [2]],
      ["b", 12, [1]],
    ]),
    ["b", "a"],
  );
  assert.deepEqual(
    order([
      ["a", 12, [3, 3]],
      ["b", 12, [2, 4]],
    ]),
    ["b", "a"],
  );
  // The latest race: nobody finished the one added, so it is checked before adding.
  const run = addRace(addRace(newStandings(["a", "b"]), ["a", "b"]), ["b", "a"]);
  assert.deepEqual(ids(run), ["b", "a"]);
  assert.deepEqual(
    order([
      ["a", 0, [null]],
      ["b", 0, [null]],
    ]),
    ["a", "b"],
  );
});

test("first grid: the shuffle the random values give, whatever the order choice", () => {
  const start = newStandings(["a", "b", "c", "d"]);
  const values = [0, 0, 0];
  const grid = gridFor(start, "standings", fixed(values));
  assert.deepEqual(grid, gridFor(start, "reverse", fixed(values)));
  assert.deepEqual(grid, ["b", "c", "d", "a"]);
});

test("later grid: standings puts the leader in front, reverse at the back", () => {
  const after = addRace(newStandings(["a", "b", "c"]), ["a", "b", "c"]);
  assert.deepEqual(gridFor(after, "standings", Math.random), ["a", "b", "c"]);
  assert.deepEqual(gridFor(after, "reverse", Math.random), ["c", "b", "a"]);
});

test("draw: 8 built-in lap tracks, 8 races, no repeat", () => {
  const laps = TRACKS.filter((t) => t.mode === "laps");
  const builtIn = Array.from({ length: 8 }, (_, i) => ({ id: i, name: laps[0].name }));
  for (let seed = 1; seed <= 50; seed++) {
    const drawn = drawTracks({ builtIn, mine: [], fresh: null }, 8, mulberry32(seed));
    assert.equal(new Set(drawn).size, 8);
  }
});

test("draw: 2 saved tracks, 4 races, never twice in a row", () => {
  const mine = [{ id: 1 }, { id: 2 }];
  for (let seed = 1; seed <= 50; seed++) {
    const drawn = drawTracks({ builtIn: [], mine, fresh: null }, 4, mulberry32(seed));
    assert.equal(drawn.length, 4);
    drawn.forEach((t, i) => i && assert.notEqual(t, drawn[i - 1]));
  }
});

test("draw: one saved and 8 built in, the saved one comes once", () => {
  const builtIn = Array.from({ length: 8 }, (_, i) => ({ id: i }));
  const mine = [{ id: 100 }];
  const drawn = drawTracks({ builtIn, mine, fresh: null }, 8, mulberry32(1));
  assert.equal(drawn.filter((t) => t === mine[0]).length, 1);
});

test("draw: one track repeats; a new one gets a seed; an empty pool throws", () => {
  const only = { id: 1 };
  assert.deepEqual(drawTracks({ builtIn: [only], mine: [], fresh: null }, 3, Math.random), [
    only,
    only,
    only,
  ]);
  const fresh = (/** @type {number} */ seed) => ({ seed });
  assert.deepEqual(drawTracks({ builtIn: [], mine: [], fresh }, 2, fixed([0.5])), [
    { seed: 2 ** 31 },
    { seed: 2 ** 31 },
  ]);
  assert.throws(() => drawTracks({ builtIn: [], mine: [], fresh: null }, 1, Math.random));
});

const race = { track: SHORT_LOOP, mode: /** @type {const} */ ("laps"), laps: 1, car: TOY_CAR };
const opponents = (/** @type {Partial<Parameters<typeof createOpponents>[0]>} */ change = {}) =>
  createOpponents({ ...race, count: 3, level: "medium", ...change });

test("places: each car stands on its place; without them the start is as before", () => {
  const { path } = /** @type {any} */ (checkTrack(SHORT_LOOP, "laps"));
  const o = opponents({ places: [3, 0, 1], playerPlace: 2 });
  [3, 0, 1].forEach((place, i) => {
    const { x, y } = gridPose(path, place);
    assert.deepEqual([o.states[i].car.x, o.states[i].car.y], [x, y]);
  });
  assert.deepEqual(opponents({ places: undefined }).states, opponents().states);
});

test("places must be one each, different, 0 to 7", () => {
  for (const places of [
    [0, 1],
    [0, 1, 1],
    [0, 1, 8],
    [0, 1, -1],
    [0, 1, 1.5],
  ]) {
    assert.throws(() => opponents({ places }), `${places}`);
  }
});

test("finish all: ordered by time, the finished one unchanged", () => {
  const o = opponents({ level: "hard" });
  for (let i = 0; i < 60 * 120 && !o.states.some((s) => s.phase === "finished"); i++) o.step();
  const done = o.states.findIndex((s) => s.phase === "finished");
  const before = structuredClone(o.states[done]);
  const order = o.finishAll(36000);
  assert.deepEqual(o.states[done], before);
  assert.ok(o.states.every((s) => s.phase === "finished"));
  assert.deepEqual(
    order,
    [0, 1, 2].sort((a, b) => o.states[a].time - o.states[b].time || a - b),
  );
});

test("finish all: cars still racing after the step limit come last, the further one first", () => {
  const o = opponents({ places: [2, 0, 1] });
  for (let i = 0; i < COUNTDOWN; i++) o.step();
  const order = o.finishAll(120);
  assert.ok(o.states.every((s) => s.phase === "racing" && s.time === 120));
  const [first, , last] = order;
  assert.deepEqual([...order].sort(), [0, 1, 2]);
  assert.ok(o.states[first].next >= o.states[last].next);
});
