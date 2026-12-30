import assert from "node:assert/strict";
import test from "node:test";
import { TOY_CAR } from "../../src/game/cars.js";
import { COUNTDOWN, createRace, nextGates } from "../../src/game/race.js";
import { A_TO_B, SHORT_LOOP } from "../../src/game/tracks.js";
import { autopilot, waypoints } from "../autopilot.js";

/** The piece of the first gate awaited, then of the line, or null. @param {any} r */
const nextTile = (r) => {
  const { gates, finish } = nextGates(r);
  if (finish) return r.mode === "laps" ? r.path[0] : r.path.at(-1);
  return gates.length ? r.path[gates[0]] : null;
};

const NONE = { left: false, right: false, gas: false, brake: false };
/** @param {import("../../src/game/track.js").Track} track @param {"laps" | "aToB"} mode @param {number} [laps] */
const race = (track, mode, laps = 1) => createRace({ track, mode, laps, car: TOY_CAR });
const at = (/** @type {{ x: number, y: number } | null} */ t) => (t ? `${t.x},${t.y}` : "none");

/** The awaited piece at every step of a driven race, each kept once in a row. @param {ReturnType<typeof race>} r */
function tiles(r, drive = () => autopilot(r)) {
  /** @type {string[]} */
  const seen = [];
  for (let i = 0; i < 20000 && r.state.phase !== "finished"; i++) {
    r.step(drive());
    const now = at(nextTile(r));
    if (seen.at(-1) !== now) seen.push(now);
  }
  return seen;
}

/** The pieces the default gates lead into, then the line's. @param {ReturnType<typeof race>} r */
const gatePieces = (r) => [
  ...nextGatesAll(r).map((p) => at(r.path[p])),
  at(r.mode === "laps" ? r.path[0] : r.path.at(-1)),
];
/** @param {ReturnType<typeof race>} r */
const nextGatesAll = (r) => r.course.gates;

test("follows the race: the piece of each gate in turn, then the line's", () => {
  for (const [track, mode] of /** @type {const} */ ([
    [SHORT_LOOP, "laps"],
    [A_TO_B, "aToB"],
  ])) {
    const r = race(track, mode);
    const want = gatePieces(r);
    assert.deepEqual(tiles(r).slice(0, want.length), want);
  }
});

test("the countdown awaits the piece of the first gate", () => {
  const r = race(SHORT_LOOP, "laps");
  assert.equal(r.state.phase, "countdown");
  assert.equal(at(nextTile(r)), at(r.path[4]));
  for (let i = 0; i < COUNTDOWN; i++) r.step(NONE);
  assert.equal(at(nextTile(r)), at(r.path[4]));
});

test("a missed gate stays next until it is passed", () => {
  const r = race(A_TO_B, "aToB");
  while (r.state.phase === "countdown") r.step(NONE);
  const cut = [
    { x: 2, y: 6 },
    { x: 3, y: 6 },
    { x: 4, y: 6 },
    { x: 5, y: 6 },
    { x: 6, y: 6 },
    { x: 7, y: 6 },
    { x: 7, y: 5 },
    { x: 7, y: 4 },
    { x: 8, y: 4 },
    { x: 9, y: 4 },
    { x: 10, y: 4 },
    { x: 10, y: 5 },
    { x: 10, y: 6 },
  ];
  const drive = waypoints(r, cut);
  for (let i = 0; i < 20000 && r.state.missedUntil === 0; i++) r.step(drive());
  assert.ok(r.state.missedUntil > 0, "a gate was missed");
  const skipped = r.path[r.state.next];
  assert.equal(at(nextTile(r)), at(skipped));
  for (let i = 0; i < 60; i++) r.step(NONE);
  assert.equal(at(nextTile(r)), at(skipped), "still there after the message is gone");
});

test("none while falling, and back on the next tile to pass when the car is back", () => {
  const r = race(SHORT_LOOP, "laps");
  while (r.state.phase === "countdown") r.step(NONE);
  const before = at(nextTile(r));
  r.state.car.x = -0.2;
  r.step(NONE);
  assert.equal(r.state.car.falling, true);
  assert.equal(nextTile(r), null);
  for (let i = 0; i < 200 && r.state.car.falling; i++) r.step(NONE);
  assert.equal(r.state.car.falling, false);
  assert.equal(at(nextTile(r)), before);
});

test("none once the race is over", () => {
  const r = race(SHORT_LOOP, "laps");
  for (let i = 0; i < 20000 && r.state.phase !== "finished"; i++) r.step(autopilot(r));
  assert.equal(r.state.phase, "finished");
  assert.equal(nextTile(r), null);
});

test("never changes the race: the same controls give the same times with the next gates asked for", () => {
  const run = (/** @type {boolean} */ looking) => {
    const r = race(SHORT_LOOP, "laps", 2);
    while (r.state.phase !== "finished") {
      r.step(autopilot(r));
      if (looking) nextTile(r);
    }
    return r.state;
  };
  assert.deepEqual(run(true), run(false));
});
