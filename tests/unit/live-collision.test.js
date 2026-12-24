// Collision in a live race (spec 23-04): which other cars are solid, how fast they move, the
// push the player takes and the room's three choices.
import assert from "node:assert/strict";
import test from "node:test";
import { makeCar } from "../../src/game/cars.js";
import { bumpLive, createContacts, roomChoices } from "../../src/game/collision.js";
import { gridPose } from "../../src/game/grid.js";
import { DRAW_DELAY, STALE, createRemotes, progressOf } from "../../src/game/liverace.js";
import { createRace } from "../../src/game/race.js";
import { SHORT_LOOP } from "../../src/game/tracks.js";

const car = makeCar();
const { path } = createRace({ track: SHORT_LOOP, mode: "laps", laps: 1, car });
const pos = (/** @type {object} */ over = {}) => ({ x: 100, y: 100, h: 0, f: 100, n: 60, ...over });
/** A car seen twice, 100 ms and 6 race steps apart, drawn halfway between. */
function seen(first = {}, second = {}, topSpeed = 100) {
  const remotes = createRemotes(path, topSpeed);
  remotes.add("a", pos(first), 1000);
  remotes.add("a", pos({ x: 120, n: 66, ...second }), 1100);
  return remotes;
}
const drawn = (/** @type {ReturnType<typeof createRemotes>} */ r, at = 1050 + DRAW_DELAY) =>
  r.cars(at)[0];

test("velocity comes from the two points around the car, timed by the sender's steps", () => {
  // 0.2 tiles in 6 steps of a sixtieth of a second: 2 tiles a second.
  const c = drawn(seen());
  assert.ok(Math.abs(c.vx - 2) < 1e-9);
  assert.equal(c.vy, 0);
  assert.equal(c.solid, true);
  // Drawn at the last point, the last two are used.
  assert.ok(Math.abs(drawn(seen(), 1500).vx - 2) < 1e-9);
});

test("velocity is capped at the top speed, and is nothing when the steps are the same", () => {
  assert.ok(Math.abs(drawn(seen({}, {}, 1)).vx - 1) < 1e-9);
  assert.equal(drawn(seen({}, { n: 60 })).vx, 0);
});

test("a car with one point, one falling and one finished are not solid", () => {
  const one = createRemotes(path, 100);
  one.add("a", pos(), 1000);
  assert.equal(drawn(one).solid, false);
  assert.equal(drawn(seen({ f: 99 })).solid, false);
  assert.equal(drawn(seen({}, { f: 50 })).solid, false);
  const done = seen();
  done.finish("a");
  assert.equal(drawn(done).solid, false);
});

test("a silent car, a gap in its points and a stopped race clock are not solid", () => {
  assert.equal(drawn(seen(), 1100 + STALE).solid, true);
  assert.equal(drawn(seen(), 1100 + STALE + 1).solid, false);
  const gap = seen();
  gap.add("a", pos({ x: 130, n: 72 }), 1100 + STALE + 1);
  assert.equal(drawn(gap, 2000 + DRAW_DELAY).solid, false);
  // Still sending, but its clock has not moved for 2 seconds: a locked phone.
  const stopped = seen();
  for (let at = 1200; at <= 1100 + STALE + 100; at += 100) stopped.add("a", pos({ n: 66 }), at);
  assert.equal(drawn(stopped, 1100 + STALE).solid, true);
  assert.equal(drawn(stopped, 1100 + STALE + 100).solid, false);
  // The clock moves again.
  stopped.add("a", pos({ n: 72 }), 1100 + STALE + 200);
  stopped.add("a", pos({ n: 78 }), 1100 + STALE + 300);
  assert.equal(drawn(stopped, 1100 + STALE + 300 + DRAW_DELAY).solid, true);
});

test("only the player's car takes the push, and only while racing", () => {
  const other = { id: "a", x: 5.1, y: 5, heading: 0, vx: 0, vy: 0, solid: true };
  const me = (/** @type {string} */ phase, x = 5) => {
    /** @type {any[]} */
    const pushes = [];
    return {
      state: { phase, car: { x, y: 5, heading: 0, vx: 1, vy: 0, falling: false } },
      push: (/** @type {any} */ p) => pushes.push(p),
      pushes,
    };
  };
  for (const [phase, solid, hits] of /** @type {const} */ ([
    ["racing", true, 1],
    ["finished", true, 0],
    ["countdown", true, 0],
    ["racing", false, 0],
  ])) {
    const contacts = createContacts();
    const far = me(phase, 1);
    bumpLive(contacts, /** @type {any} */ (far), [{ ...other, solid }], car);
    const near = me(phase);
    bumpLive(contacts, /** @type {any} */ (near), [{ ...other, solid }], car);
    assert.equal(near.pushes.length, hits, `${phase} ${solid}`);
    if (hits) assert.ok(near.pushes[0].dx < 0 && near.pushes[0].dvx < 0);
  }
});

test("the room's choices read as off, normal and none when missing or unknown", () => {
  assert.deepEqual(roomChoices({}), { collision: false, hits: "normal", skid: "none" });
  assert.deepEqual(roomChoices({ collision: "yes", hits: "toString", skid: 3 }), {
    collision: false,
    hits: "normal",
    skid: "none",
  });
  assert.deepEqual(roomChoices({ collision: true, hits: "strong", skid: "long" }), {
    collision: true,
    hits: "strong",
    skid: "long",
  });
});

test("cars starting from the back of the grid are not placed a lap ahead or down", () => {
  const remotes = createRemotes(path);
  const back = gridPose(path, 7);
  const send = (/** @type {{ x: number, y: number }} */ p, /** @type {number} */ at) =>
    remotes.add("a", pos({ x: Math.round(p.x * 100), y: Math.round(p.y * 100) }), at);
  send(back, 0);
  const before = remotes.progress("a");
  assert.ok(before <= 0 && before >= -1, `${before}`);
  send(gridPose(path, 0), 100);
  send({ x: path[1].x + 0.5, y: path[1].y + 0.5 }, 200);
  assert.equal(remotes.progress("a"), progressOf({ lap: 0, next: 2 }, path.length));
});
