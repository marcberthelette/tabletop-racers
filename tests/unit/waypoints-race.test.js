// Racing, checking and live places through waypoints (spec 21-02). The removed tiles are the ones
// round a corner of Short loop, so the car can cut over the grass.
import assert from "node:assert/strict";
import test from "node:test";
import { TOY_CAR } from "../../src/game/cars.js";
import { checkRun } from "../../src/game/check.js";
import { createRecorder } from "../../src/game/ghost.js";
import { createRemotes } from "../../src/game/liverace.js";
import { createOpponents } from "../../src/game/opponents.js";
import { createRace, hud, nextTiles } from "../../src/game/race.js";
import { checkTrack } from "../../src/game/track.js";
import { SHORT_LOOP } from "../../src/game/tracks.js";
import { autopilot, waypoints } from "../autopilot.js";

/** The first piece awaited, or null: there is one outside a split road. @param {any} r */
const nextTile = (r) => nextTiles(r)[0] ?? null;

/** @typedef {ReturnType<typeof createRace>} Race */

const full = checkTrack(SHORT_LOOP, "laps");
assert.ok(full.ok);
const PATH = full.path;
/** Short loop with these places of the race order removed as waypoints. */
const without = (/** @type {number[]} */ places) => ({
  ...SHORT_LOOP,
  tiles: SHORT_LOOP.tiles.map((t) =>
    places.includes(PATH.indexOf(/** @type {any} */ (t))) ? { ...t, skip: true } : t,
  ),
});
const CORNER = [6, 7, 8];
const CUT = without(CORNER);
const NONE = { left: false, right: false, gas: false, brake: false };
const LIMIT = 60 * 60 * 5;

const race = (track = CUT, laps = 1) => createRace({ track, mode: "laps", laps, car: TOY_CAR });
const start = (/** @type {Race} */ r) => {
  while (r.state.phase === "countdown") r.step(NONE);
};
const until = (
  /** @type {Race} */ r,
  /** @type {(r: Race) => boolean} */ done,
  /** @type {() => any} */ drive = () => autopilot(r),
) => {
  for (let i = 0; i < LIMIT && !done(r); i++) r.step(drive());
  assert.ok(done(r), "never happened");
};
const onTile = (/** @type {Race} */ r, /** @type {number} */ i) =>
  Math.floor(r.state.car.x) === PATH[i].x && Math.floor(r.state.car.y) === PATH[i].y;

/** A whole race by the autopilot, which steers for the next waypoint, recorded. */
function run(track = CUT, laps = 1) {
  const r = race(track, laps);
  const recorder = createRecorder();
  let cornered = false;
  for (let i = 0; i < LIMIT && r.state.phase !== "finished"; i++) {
    r.step(r.state.phase === "countdown" ? NONE : autopilot(r));
    cornered ||= onTile(r, 7);
    recorder.record(r.state);
  }
  assert.equal(r.state.phase, "finished");
  const time = r.state.time;
  const samples = /** @type {Int16Array} */ (recorder.samples(time));
  return { r, cornered, track, mode: /** @type {const} */ ("laps"), laps, time, samples };
}

test("cut: a removed corner can be skipped over the grass and the lap counts", () => {
  const cut = run(CUT, 2);
  assert.equal(cut.cornered, false, "the corner was never driven");
  assert.equal(cut.r.state.lap, 2);
  assert.ok(cut.time < run(SHORT_LOOP, 2).time);
});

test("missed: a waypoint not passed says so at the line and no lap counts", () => {
  const r = race();
  start(r);
  // Round the inside of the table: past tiles 1 to 5, then straight back to the line.
  const way = [PATH[1], PATH[3], PATH[4], PATH[19], PATH[21], PATH[0], PATH[1]];
  until(r, () => r.state.missedUntil > 0, waypoints(r, way));
  assert.equal(r.state.lap, 0);
  assert.equal(hud(r.state).message, "Missed a tile");
});

test("tint: the waiting tile is the next waypoint, never a removed one", () => {
  const r = race();
  start(r);
  until(r, () => r.state.next === 6 || r.state.next === 9);
  assert.equal(r.state.next, 9);
  assert.equal(nextTile(r), r.path[9]);
  const first = race(without([1, 2]));
  assert.equal(first.state.next, 3);
  const last = race(without([21]));
  start(last);
  until(last, () => last.state.next > 20);
  assert.equal(last.state.next, last.path.length);
  assert.deepEqual(nextTile(last), last.path[0]);
});

test("fall: after a shortcut the car returns on the last waypoint passed, nothing lost", () => {
  const r = race();
  start(r);
  until(r, () => onTile(r, 5));
  // Off the table's left edge.
  until(
    r,
    () => r.state.car.falling,
    () => waypoints(r, [{ x: -3, y: 2 }])(),
  );
  const next = r.state.next;
  until(
    r,
    () => !r.state.car.falling,
    () => NONE,
  );
  assert.equal(r.state.next, next);
  assert.equal(next, 9);
  assert.ok(onTile(r, 5), "on tile 5, the last waypoint passed");
  // Down the road towards the next tile.
  assert.ok(Math.abs(r.state.car.heading) < 1e-9);
});

test("check: a run that used the shortcut passes with the layers and not without", () => {
  const cut = run(CUT, 2);
  assert.deepEqual(checkRun(cut), { ok: true });
  assert.deepEqual(checkRun({ ...cut, track: SHORT_LOOP }), { ok: false, reason: "tiles" });
  // More removed is fine; a waypoint of the three left in is missed.
  assert.deepEqual(checkRun({ ...cut, track: without([...CORNER, 12]) }), { ok: true });
  assert.deepEqual(checkRun({ ...cut, track: without([7]) }), { ok: false, reason: "tiles" });
  assert.deepEqual(checkRun(run(SHORT_LOOP, 2)), { ok: true });
});

test("a locked tile marked skip is still a waypoint", () => {
  const r = race(without([0]));
  assert.equal(r.state.next, 1);
  const cut = run(CUT);
  assert.deepEqual(checkRun({ ...cut, track: without([0, ...CORNER]) }), { ok: true });
});

test("computer cars keep to the road, however many tiles in a row are removed", () => {
  const track = without([5, 6, 7, 8, 9, 10, 11]);
  const cars = createOpponents({
    track,
    mode: "laps",
    laps: 1,
    car: TOY_CAR,
    count: 1,
    level: "medium",
  });
  let cornered = false;
  for (let i = 0; i < LIMIT && cars.states[0].phase !== "finished"; i++) {
    cars.step();
    const c = cars.states[0].car;
    cornered ||= Math.floor(c.x) === PATH[7].x && Math.floor(c.y) === PATH[7].y;
  }
  assert.equal(cars.states[0].phase, "finished");
  assert.equal(cornered, true);
});

test("live: a racer is placed by waypoints passed, so a long shortcut moves no lap", () => {
  // More than half the track removed.
  const track = without(Array.from({ length: 14 }, (_, i) => i + 3));
  const r = race(track);
  const remotes = createRemotes(r.path);
  let at = 0;
  const to = (/** @type {number} */ i) =>
    remotes.add("a", { x: r.path[i].x * 100 + 50, y: r.path[i].y * 100 + 50, h: 0, f: 100 }, at++);
  const L = r.path.length;
  to(0);
  assert.equal(remotes.progress("a"), 0);
  to(1);
  to(2);
  assert.equal(remotes.progress("a"), 16, "next is the waypoint at 17");
  // Straight from tile 2 to tile 17: no lap is added or taken.
  to(17);
  assert.equal(remotes.progress("a"), 17);
  to(18);
  to(21);
  to(0);
  to(1);
  assert.equal(remotes.progress("a"), L + 1, "one lap and tile 1");
});

test("live: a waypoint between two positions is counted", () => {
  const r = race();
  const remotes = createRemotes(r.path);
  const at = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ t) =>
    remotes.add("a", { x: x * 100, y: y * 100, h: 0, f: 100 }, t);
  at(3.5, 4.5, 0);
  // Two tiles on in one message.
  at(1.5, 4.5, 100);
  assert.equal(remotes.progress("a"), 2);
});
