// Spec 32-02: flying over a jump, counting it, the computer's cars and the run check.
import assert from "node:assert/strict";
import test from "node:test";
import { CARS } from "../../src/game/cars.js";
import { checkRun } from "../../src/game/check.js";
import { bump, createContacts } from "../../src/game/collision.js";
import { createRecorder } from "../../src/game/ghost.js";
import { createRemotes, positionOf } from "../../src/game/liverace.js";
import { OPPONENT_LEVELS, createOpponents } from "../../src/game/opponents.js";
import { createRace } from "../../src/game/race.js";
import { withGates } from "../../src/game/gates.js";
import { checkTrack } from "../../src/game/track.js";
import { BARE_GAP_LAP, GAP_ROAD_LAP, STRAIGHT_JUMP } from "../jumps.js";

const car = CARS[0];
const COAST = { left: false, right: false, gas: false, brake: false };
const GAS = { ...COAST, gas: true };
const BRAKE = { ...COAST, brake: true };

/** The straight A to B jump track with its gate on the seam past the far ramp. */
const gatedAt = (/** @type {number} */ place) => {
  const check = checkTrack(STRAIGHT_JUMP, "aToB");
  assert.ok(check.ok);
  return withGates(STRAIGHT_JUMP, check, [place]);
};
const GATED = gatedAt(3);

/** A race on the straight A to B jump track, past its countdown. */
const race = (track = GATED) => {
  const r = createRace({ track, mode: "aToB", laps: 1, car });
  while (r.state.phase === "countdown") r.step(COAST);
  return r;
};
/** The car heading east at this speed, on the middle of the road. @param {ReturnType<typeof race>} r @param {number} x @param {number} speed */
const launch = (r, x, speed) => {
  // Past the straight before the jump.
  r.state.road.next = jumpAt(r);
  Object.assign(r.state.car, { x, y: 3.5, heading: Math.PI / 2, speed, vx: speed, vy: 0 });
};
/** Hold these controls while `while_` answers true. @param {ReturnType<typeof race>} r @param {typeof COAST} controls @param {() => boolean} while_ @param {(() => void)} [each] */
const drive = (r, controls, while_, each) => {
  for (let i = 0; i < 2000 && while_(); i++) {
    r.step(controls);
    each?.();
  }
};
/** The place of the jump in the path. @param {ReturnType<typeof race>} r */
const jumpAt = (r) => r.path.findIndex((t) => /** @type {any} */ (t).type === "jump");

test("a car fast enough flies, keeps its way, lands after a tile and the jump counts", () => {
  const r = race();
  launch(r, 2.9, car.topSpeed);
  const at = jumpAt(r);
  let heading = 0;
  let flew = 0;
  let from = 0;
  let to = 0;
  drive(
    r,
    { ...BRAKE, left: true },
    () => r.state.car.x < 4.3,
    () => {
      const c = r.state.car;
      if (c.air > 0) {
        flew += 1;
        from ||= c.x;
        to = c.x;
        assert.ok(c.air <= 1);
        assert.equal(c.scale, 1);
        heading ||= c.heading;
        assert.equal(c.heading, heading, "no steering in the air");
        assert.ok(c.vx > car.topSpeed * 0.9);
        assert.equal(r.state.road.next, at, "nothing counts in the air");
      }
    },
  );
  assert.ok(flew > 0);
  assert.ok(from >= 3 && to - from < 1);
  assert.equal(r.state.road.next, at + 1);
});

test("a flight lasts one tile whatever the steering, gas or brake", () => {
  const r = race();
  launch(r, 2.99, car.topSpeed * 0.6);
  r.step(GAS);
  assert.ok(r.state.car.air > 0);
  const took = r.state.car.x;
  drive(r, BRAKE, () => r.state.car.air > 0);
  assert.ok(r.state.car.x - took >= 1 - 0.05 && r.state.car.x - took <= 1 + 0.05);
});

test("slow: at 45% it drives into the gap, and the far ramp's raised end stops it there", () => {
  const r = race();
  launch(r, 2.9, car.topSpeed * 0.45);
  let air = 0;
  drive(
    r,
    COAST,
    () => r.state.car.x < 3.2,
    () => (air = Math.max(air, r.state.car.air)),
  );
  assert.equal(air, 0);
  let farthest = 0;
  for (let i = 0; i < 300; i++) {
    r.step(GAS);
    farthest = Math.max(farthest, r.state.car.x);
  }
  assert.ok(farthest < 4, `${farthest}`);
  assert.equal(r.state.phase, "racing");
});

test("go back: after a missed jump, back behind the ramp and fast, it counts", () => {
  const r = race();
  launch(r, 2.9, car.topSpeed * 0.3);
  drive(r, COAST, () => r.state.car.x < 3.02);
  // Reversing is too slow to fly: back out of the gap, off the ramp.
  drive(r, BRAKE, () => r.state.car.x > 1.2);
  assert.equal(r.state.car.air, 0);
  assert.equal(r.state.road.next, jumpAt(r));
  drive(r, GAS, () => r.state.phase !== "finished");
  assert.equal(r.state.phase, "finished");
});

test("flown backwards, the jump does not count", () => {
  const r = race();
  r.state.road.next = jumpAt(r);
  Object.assign(r.state.car, {
    x: 4.1,
    y: 3.5,
    heading: (3 * Math.PI) / 2,
    speed: car.topSpeed,
    vx: -car.topSpeed,
    vy: 0,
  });
  let air = 0;
  drive(
    r,
    COAST,
    () => r.state.car.x > 2.6,
    () => (air = Math.max(air, r.state.car.air)),
  );
  assert.ok(air > 0);
  assert.equal(r.state.road.next, jumpAt(r));
});

test("a fall past the gate brings the car back on the piece past it, facing on", () => {
  const r = race();
  launch(r, 2.9, car.topSpeed);
  drive(r, COAST, () => r.state.road.next === jumpAt(r));
  drive(r, GAS, () => r.state.last === 0);
  Object.assign(r.state.car, { y: -0.2 });
  drive(r, COAST, () => r.state.fall === 0);
  drive(r, COAST, () => r.state.car.falling);
  assert.deepEqual([r.state.car.x, r.state.car.y], [5.5, 3.5]);
  assert.equal(r.state.car.heading, Math.PI / 2);
  assert.equal(r.state.car.air, 0);
});

test("a fall past a gate on the jump brings the car back before it", () => {
  const r = race(gatedAt(2));
  launch(r, 1.9, car.topSpeed);
  drive(r, COAST, () => r.state.last === 0);
  Object.assign(r.state.car, { y: -0.2 });
  drive(r, COAST, () => r.state.fall === 0);
  drive(r, COAST, () => r.state.car.falling);
  assert.deepEqual([r.state.car.x, r.state.car.y], [1.5, 3.5]);
});

test("off the table is judged only on landing", () => {
  const r = race();
  launch(r, 2.99, car.topSpeed);
  r.step(COAST);
  r.state.car.y = -0.5;
  r.step(COAST);
  assert.ok(r.state.car.air > 0);
  assert.equal(r.state.car.falling, false);
  drive(r, COAST, () => r.state.car.air > 0);
  assert.equal(r.state.car.falling, true);
});

test("honey on a ramp cannot stop a car that holds the gas", () => {
  const r = race({ ...STRAIGHT_JUMP, spots: [{ type: "honey-s", x: 2.5, y: 3.5 }] });
  let air = 0;
  drive(
    r,
    GAS,
    () => r.state.phase !== "finished",
    () => (air = Math.max(air, r.state.car.air)),
  );
  assert.ok(air > 0);
  assert.equal(r.state.phase, "finished");
});

test("a car in the air cannot be hit and takes no boost", () => {
  const r = race();
  launch(r, 2.99, car.topSpeed);
  r.step(COAST);
  const before = { ...r.state.car };
  r.push({ dx: 1, dy: 1, dvx: 1, dvy: 1, skid: 30 });
  r.boost();
  assert.deepEqual({ ...r.state.car }, before);
});

test("over a road: a car in the gap and one flying over it do not touch", () => {
  const ground = race();
  const flyer = race();
  launch(flyer, 2.99, car.topSpeed);
  flyer.step(COAST);
  assert.ok(flyer.state.car.air > 0);
  Object.assign(ground.state.car, { x: flyer.state.car.x, y: flyer.state.car.y });
  ground.state.car.speed = 0;
  const computer = {
    states: [flyer.state],
    push: () => assert.fail("the car in the air was pushed"),
  };
  const contacts = createContacts();
  bump(contacts, { state: ground.state, push: () => assert.fail("pushed") }, computer, car);
  bump(contacts, { state: ground.state, push: () => assert.fail("pushed") }, computer, car);
});

test("positions say a car is in the air, and a friend's is not solid there", () => {
  const car2 = { x: 3.5, y: 3.5, heading: Math.PI / 2, scale: 1 };
  assert.equal("a" in positionOf({ ...car2, air: 0 }, 2), false);
  assert.equal(positionOf({ ...car2, air: 0.5 }, 2).a, 1);
  const r = race();
  const remotes = createRemotes(r.path);
  const at = (/** @type {number} */ x, /** @type {number} */ n, /** @type {0 | 1} */ a) => ({
    x,
    y: 350,
    h: 250,
    f: 100,
    n,
    ...(a && { a }),
  });
  remotes.add("m", at(280, 10, 0), 1000);
  remotes.add("m", at(330, 16, 1), 1100);
  remotes.add("m", at(380, 22, 1), 1200);
  remotes.add("m", at(430, 28, 0), 1300);
  const drawn = (/** @type {number} */ t) => remotes.cars(t + 150)[0];
  assert.equal(drawn(1050).air, false);
  assert.equal(drawn(1150).air, true);
  assert.equal(drawn(1150).solid, false);
  // As braking: from the earlier of the two positions it is drawn between.
  assert.equal(drawn(1250).air, true);
  assert.equal(drawn(1300).air, false);
});

test("computer cars of every level finish both jump laps, three at a time", () => {
  for (const track of [BARE_GAP_LAP, GAP_ROAD_LAP]) {
    for (const level of OPPONENT_LEVELS) {
      const computer = createOpponents({ track, mode: "laps", laps: 3, car, count: 3, level });
      let air = 0;
      for (let i = 0; i < 60 * 200; i++) {
        computer.step();
        air = Math.max(air, ...computer.states.map((s) => s.car.air));
        if (computer.states.every((s) => s.phase === "finished")) break;
      }
      assert.ok(air > 0);
      assert.deepEqual(
        computer.states.map((s) => s.phase),
        ["finished", "finished", "finished"],
        level,
      );
    }
  }
});

/** A recorded run: the race driven by `script`, which steps the race itself. */
const recorded = (
  /** @type {(r: ReturnType<typeof race>, step: (c: typeof COAST, on: () => boolean) => void) => void} */ script,
) => {
  const r = createRace({ track: STRAIGHT_JUMP, mode: "aToB", laps: 1, car });
  const recorder = createRecorder();
  while (r.state.phase === "countdown") r.step(COAST);
  recorder.record(r.state);
  script(r, (controls, on) => drive(r, controls, on, () => recorder.record(r.state)));
  assert.equal(r.state.phase, "finished");
  const samples = /** @type {Int16Array} */ (recorder.samples(r.state.time));
  return {
    track: GATED,
    mode: /** @type {const} */ ("aToB"),
    laps: 1,
    time: r.state.time,
    samples,
  };
};

test("run check: a finished jump run is accepted, one with the jump retaken too", () => {
  const straight = recorded((r, step) => step(GAS, () => r.state.phase !== "finished"));
  assert.deepEqual(checkRun(straight), { ok: true });
  const retaken = recorded((r, step) => {
    // Too slow the first time: into the gap, back behind the ramp and at it again.
    // Creeping over the lip, so it can still back out: the raised end stops a car clear of it.
    while (r.state.car.x < 3.02) {
      step(GAS, () => r.state.car.speed < 0.7 && r.state.car.x < 3.02);
      step(COAST, () => r.state.car.speed > 0.5 && r.state.car.x < 3.02);
    }
    step(BRAKE, () => r.state.car.x > 1.2);
    step(GAS, () => r.state.phase !== "finished");
  });
  assert.deepEqual(checkRun(retaken), { ok: true });
});

test("run check: a run that goes round a gate is refused", () => {
  // East along row 3, up a row to pass the far ramp, and back down to the finish.
  const points = [
    [0.5, 3.5],
    [3.5, 3.5],
    [3.5, 2.5],
    [5.5, 2.5],
    [5.5, 3.5],
    [6.6, 3.5],
  ];
  const list = [];
  for (let i = 1; i < points.length; i++) {
    const [[ax, ay], [bx, by]] = [points[i - 1], points[i]];
    const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 0.1);
    for (let k = 0; k < n; k++) {
      list.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n]);
    }
  }
  const samples = new Int16Array(
    list.flatMap(([x, y]) => [Math.round(x * 100), Math.round(y * 100), 250, 100]),
  );
  const run = {
    track: GATED,
    mode: /** @type {const} */ ("aToB"),
    laps: 1,
    time: (list.length - 1) * 2,
    samples,
  };
  assert.deepEqual(checkRun(run), { ok: false, reason: "tiles" });
});

test("line below: flying over a start/finish in the gap counts no line or waypoint", () => {
  // The same lap with its start/finish in the gap, on the road that runs through it.
  const track = {
    ...GAP_ROAD_LAP,
    tiles: GAP_ROAD_LAP.tiles.map((t) =>
      t.x === 2 && t.y === 2
        ? { ...t, type: /** @type {any} */ ("startFinish") }
        : t.type === "startFinish"
          ? { ...t, type: /** @type {any} */ ("straight") }
          : t,
    ),
  };
  const r = createRace({ track, mode: "laps", laps: 1, car });
  while (r.state.phase === "countdown") r.step(COAST);
  const next = r.state.next;
  Object.assign(r.state.car, { x: 2.5, y: 3.01, heading: 0, speed: 3, vx: 0, vy: -3 });
  r.step(GAS);
  assert.ok(r.state.car.air > 0);
  for (let i = 0; i < 100 && r.state.car.air > 0; i++) {
    r.step(GAS);
    assert.equal(r.state.lap, 0);
  }
  assert.equal(r.state.next, next);
  assert.equal(r.state.missedUntil, 0);
});
