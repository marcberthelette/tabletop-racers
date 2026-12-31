// Spec 23-01: two cars touching, and a race taking a push.
import assert from "node:assert/strict";
import test from "node:test";
import { TOY_CAR } from "../../src/game/cars.js";
import { createContacts, touching } from "../../src/game/collision.js";
import { createOpponents } from "../../src/game/opponents.js";
import { COUNTDOWN, createRace } from "../../src/game/race.js";
import { finishLine } from "../../src/game/gates.js";
import { checkTrack } from "../../src/game/track.js";
import { A_TO_B, SHORT_LOOP } from "../../src/game/tracks.js";
import { autopilot } from "../autopilot.js";

const EAST = Math.PI / 2;
const WEST = -Math.PI / 2;
const NONE = { left: false, right: false, gas: false, brake: false };
const GAS = { ...NONE, gas: true };

/** @param {string} key @param {Partial<import("../../src/game/collision.js").Body>} [change] */
const body = (key, change = {}) => ({
  key,
  x: 1,
  y: 1,
  heading: EAST,
  vx: 0,
  vy: 0,
  length: TOY_CAR.length,
  width: TOY_CAR.width,
  solid: true,
  ...change,
});

/** A pair that has been seen apart, then stepped as given. */
function bumped(/** @type {any} */ a, /** @type {any} */ b) {
  const contacts = createContacts();
  contacts.step([{ ...a, x: a.x - 1 }, b]);
  return contacts.step([a, b]);
}

test("head on: both are pushed apart, equally and opposite", () => {
  const out = bumped(body("a", { vx: 1 }), body("b", { x: 1.3, heading: WEST, vx: -1 }));
  const a = /** @type {any} */ (out.get("a"));
  const b = /** @type {any} */ (out.get("b"));
  assert.ok(a.dx < 0 && b.dx > 0);
  assert.equal(a.dx, -b.dx);
  assert.equal(a.dvx, -b.dvx);
  // Half the overlap each, and 0.75 of the closing speed: a bounce of 0.5.
  assert.ok(Math.abs(b.dx - 0.01) < 1e-9);
  assert.ok(Math.abs(a.dvx - -1.5) < 1e-9);
});

test("side by side: nothing 0.19 tiles apart, pushed sideways at 0.17", () => {
  const a = body("a", { vx: 1 });
  assert.equal(bumped(a, body("b", { y: 1.19, vx: 1 })).size, 0);
  const out = bumped(a, body("b", { y: 1.17, vx: 1 }));
  assert.ok((out.get("a")?.dy ?? 0) < 0 && (out.get("b")?.dy ?? 0) > 0);
  assert.equal(out.get("b")?.dx, 0);
  assert.equal(out.get("b")?.dvx, 0);
});

test("overlapping since the first step: no push until apart once", () => {
  const contacts = createContacts();
  const [a, b] = [body("a"), body("b", { x: 1.1 })];
  assert.equal(contacts.step([a, b]).size, 0);
  assert.equal(contacts.step([a, b]).size, 0);
  assert.equal(contacts.step([a, { ...b, x: 2 }]).size, 0);
  assert.equal(contacts.step([a, b]).size, 2);
});

test("not solid: nobody is pushed, and solid again over a car needs them apart first", () => {
  const contacts = createContacts();
  const [a, b, far] = [body("a"), body("b", { x: 1.1 }), body("b", { x: 2 })];
  contacts.step([a, far]);
  assert.equal(contacts.step([a, { ...b, solid: false }]).size, 0);
  assert.equal(contacts.step([a, b]).size, 0);
  contacts.step([a, far]);
  assert.equal(contacts.step([a]).size, 0);
  assert.equal(contacts.step([a, b]).size, 0, "missing from a step counts too");
});

test("the same centre, and several cars at once, without changing the bodies", () => {
  const contacts = createContacts();
  const bodies = [body("a"), body("b"), body("c")];
  contacts.step(bodies.map((b, i) => ({ ...b, x: b.x + i })));
  const copy = structuredClone(bodies);
  const out = contacts.step(bodies);
  assert.deepEqual(bodies, copy);
  assert.equal(out.size, 3);
  for (const push of out.values()) assert.ok(Object.values(push).every(Number.isFinite));
});

test("touching is two circles a car, whatever their solid", () => {
  const a = body("a", { solid: false });
  assert.equal(touching(a, body("b", { x: 1.31, solid: false })), true);
  assert.equal(touching(a, body("b", { x: 1.33 })), false);
});

/** A race past its countdown. @param {typeof SHORT_LOOP} [track] @param {"laps" | "aToB"} [mode] */
function started(track = SHORT_LOOP, mode = "laps") {
  const race = createRace({ track, mode, laps: 1, car: TOY_CAR });
  for (let i = 0; i < COUNTDOWN; i++) race.step(NONE);
  return race;
}

test("from behind: the slower speeds up, the faster slows, neither past its top speed", () => {
  const [slow, fast] = [started(), started()];
  const { car: a } = slow.state;
  const { car: b } = fast.state;
  const [fx, fy] = [Math.sin(a.heading), -Math.cos(a.heading)];
  Object.assign(a, { speed: 1, vx: fx, vy: fy });
  Object.assign(b, { speed: 3, vx: 3 * fx, vy: 3 * fy, x: a.x - 0.3 * fx, y: a.y - 0.3 * fy });
  const size = { length: TOY_CAR.length, width: TOY_CAR.width, solid: true };
  const contacts = createContacts();
  contacts.step([
    { ...a, ...size, key: "a", x: a.x + fx },
    { ...b, ...size, key: "b" },
  ]);
  const out = contacts.step([
    { ...a, ...size, key: "a" },
    { ...b, ...size, key: "b" },
  ]);
  slow.push(/** @type {any} */ (out.get("a")));
  fast.push(/** @type {any} */ (out.get("b")));
  assert.ok(a.speed > 1 && a.speed <= TOY_CAR.topSpeed);
  assert.ok(b.speed < 3);
});

test("a push never lifts a car over its top speed, nor below its reverse top speed", () => {
  const race = started();
  const { car } = race.state;
  const [fx, fy] = [Math.sin(car.heading), -Math.cos(car.heading)];
  const push = (/** @type {number} */ by) =>
    race.push({ dx: 0, dy: 0, dvx: by * fx, dvy: by * fy });
  push(10);
  assert.equal(car.speed, TOY_CAR.topSpeed);
  Object.assign(car, { speed: TOY_CAR.topSpeed, boost: 10 });
  push(10);
  assert.equal(car.speed, TOY_CAR.topSpeed * TOY_CAR.boostSpeed);
  Object.assign(car, { speed: 4, boost: 0 });
  push(1);
  assert.equal(car.speed, 4, "already faster: not raised");
  push(-20);
  assert.equal(car.speed, -TOY_CAR.topSpeed / 3);
});

test("over the line: a push that crosses it counts the lap, the last one included", () => {
  const race = createRace({ track: A_TO_B, mode: "aToB", laps: 1, car: TOY_CAR });
  for (let i = 0; i < 20000 && race.state.next < race.path.length; i++) race.step(autopilot(race));
  const finish = race.path[race.path.length - 1];
  const { car } = race.state;
  // Drive on until just short of the middle of the finish tile.
  const check = checkTrack(A_TO_B, "aToB");
  assert.ok(check.ok);
  const line = finishLine(check, "aToB");
  const along = () => (car.x - finish.x - 0.5) * line.dx + (car.y - finish.y - 0.5) * line.dy;
  for (let i = 0; i < 2000 && along() < -0.1; i++) race.step(autopilot(race));
  assert.equal(race.state.phase, "racing");
  const [fx, fy] = [Math.sin(car.heading), -Math.cos(car.heading)];
  race.push({ dx: 0.2 * fx, dy: 0.2 * fy, dvx: 0, dvy: 0 });
  assert.equal(race.state.phase, "finished");
  assert.deepEqual(race.state.lapTimes, [race.state.time]);
});

test("off the table: a car pushed past the edge falls, and then ignores pushes", () => {
  const race = started();
  const { car } = race.state;
  race.push({ dx: -car.x - 0.1, dy: 0, dvx: 0, dvy: 0 });
  assert.equal(car.falling, true);
  const x = car.x;
  race.push({ dx: 1, dy: 0, dvx: 1, dvy: 0 });
  assert.equal(car.x, x);
});

test("a push does nothing in the countdown", () => {
  const race = createRace({ track: SHORT_LOOP, mode: "laps", laps: 1, car: TOY_CAR });
  const before = { ...race.state.car };
  race.push({ dx: 1, dy: 1, dvx: 1, dvy: 1 });
  race.step(GAS);
  assert.deepEqual(race.state.car, before);
});

test("a computer car takes a push on its own race", () => {
  const cars = createOpponents({
    track: SHORT_LOOP,
    mode: "laps",
    laps: 1,
    car: TOY_CAR,
    count: 2,
    level: "easy",
  });
  for (let i = 0; i < COUNTDOWN; i++) cars.step();
  const [first, second] = cars.states.map((s) => s.car.x);
  cars.push(1, { dx: 0.05, dy: 0, dvx: 0, dvy: 0 });
  assert.equal(cars.states[0].car.x, first);
  assert.equal(cars.states[1].car.x, second + 0.05);
});

test("a stronger hit throws the cars apart faster, and moves them no further", () => {
  const pair = /** @type {const} */ ([
    body("a", { vx: 1 }),
    body("b", { x: 1.3, heading: WEST, vx: -1 }),
  ]);
  const hit = (/** @type {number} */ strength) => {
    const contacts = createContacts(strength);
    contacts.step([{ ...pair[0], x: 0 }, pair[1]]);
    return /** @type {any} */ (contacts.step([...pair]).get("b"));
  };
  assert.ok(Math.abs(hit(3).dvx - 3 * hit(1).dvx) < 1e-9);
  assert.equal(hit(3).dx, hit(1).dx);
});

test("a real knock carries the skid chosen, a gentle one and a choice of none carry none", () => {
  const hit = (/** @type {number} */ speed, /** @type {number} */ skid) => {
    const contacts = createContacts(1, skid);
    const [a, b] = [body("a", { vx: speed }), body("b", { x: 1.3, heading: WEST })];
    contacts.step([{ ...a, x: 0 }, b]);
    return contacts.step([a, b]).get("b");
  };
  assert.equal(hit(1, 45)?.skid, 45);
  assert.equal(hit(0.1, 45)?.skid, undefined);
  assert.equal(hit(1, 0)?.skid, undefined);
});

test("a skidding car keeps sliding the way it was knocked, then grips again", () => {
  /** Sideways tiles a knock of 1 tile a second carries a car. */
  const knocked = (/** @type {number} */ skid) => {
    const race = started();
    const { car } = race.state;
    // Down the road, clear of the finish line's posts.
    car.x -= 0.5;
    const [sx, sy] = [Math.cos(car.heading), Math.sin(car.heading)];
    const from = car.x * sx + car.y * sy;
    race.push({ dx: 0, dy: 0, dvx: sx, dvy: sy, skid });
    for (let i = 0; i < 90; i++) race.step(NONE);
    assert.equal(car.skid, 0);
    assert.ok(Math.hypot(car.vx, car.vy) < 0.2);
    return car.x * sx + car.y * sy - from;
  };
  assert.ok(knocked(20) > 1.5 * knocked(0));
  assert.ok(knocked(45) > 1.3 * knocked(20));
});

test("sliding in a skid earns no boost", () => {
  const race = started();
  const { car } = race.state;
  for (let i = 0; i < 90; i++) race.step(GAS);
  const [sx, sy] = [Math.cos(car.heading), Math.sin(car.heading)];
  race.push({ dx: 0, dy: 0, dvx: 2.5 * sx, dvy: 2.5 * sy, skid: 45 });
  race.step(GAS);
  assert.equal(car.sliding, true, "it shows as a slide");
  for (let i = 0; i < 90; i++) {
    race.step(GAS);
    // The slide counts towards a boost only once the tyres have gripped again.
    if (car.skid > 0) assert.equal(car.slideSteps, 0);
    assert.equal(car.boost, 0);
  }
});
