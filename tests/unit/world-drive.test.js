import assert from "node:assert/strict";
import test from "node:test";
import { TOY_CAR } from "../../src/game/cars.js";
import { createDrive, onRoad } from "../../src/game/drive.js";
import { createRace } from "../../src/game/race.js";
import { SHORT_LOOP } from "../../src/game/tracks.js";
import { BREAKFAST } from "../../src/game/worlds.js";
import { TEST_CAR, TEST_WORLD } from "../worlds.js";

const GAS = { left: false, right: false, gas: true, brake: false };
const EAST = Math.PI / 2;
/** The whole 12 by 8 grid, all table. */
const TABLE = { cols: 12, rows: 8, tiles: [] };

test("world as data: off the road the car keeps to that world's share of top speed", () => {
  for (const world of [BREAKFAST, TEST_WORLD]) {
    const d = createDrive({
      track: TABLE,
      car: TOY_CAR,
      start: { x: 0.5, y: 4.5, heading: EAST },
      world,
    });
    let fastest = 0;
    for (let i = 0; i < 240; i++) {
      d.step(GAS);
      fastest = Math.max(fastest, d.state.speed);
    }
    assert.ok(!onRoad(TABLE, d.state.x, d.state.y));
    assert.equal(fastest, TOY_CAR.topSpeed * world.surface.offRoad.speed, world.id);
  }
});

test("world as data: less grip makes the car slide further from where it points", () => {
  /** @param {import("../../src/game/worlds.js").World} world */
  const slide = (world) => {
    const d = createDrive({
      track: TABLE,
      car: TOY_CAR,
      start: { x: 2, y: 4, heading: EAST },
      world,
    });
    for (let i = 0; i < 40; i++) d.step(GAS);
    let most = 0;
    for (let i = 0; i < 30; i++) {
      d.step({ ...GAS, right: true });
      const along = Math.sin(d.state.heading) * d.state.vx - Math.cos(d.state.heading) * d.state.vy;
      most = Math.max(most, Math.hypot(d.state.vx, d.state.vy) - along);
    }
    return most;
  };
  assert.ok(slide(TEST_WORLD) > slide(BREAKFAST));
});

test("world as data: a race runs in the test world", () => {
  const race = createRace({
    track: SHORT_LOOP,
    mode: "laps",
    laps: 1,
    car: TOY_CAR,
    world: TEST_WORLD,
  });
  for (let i = 0; i < 400; i++) race.step(GAS);
  assert.ok(race.state.time > 0 && race.state.car.speed > 0);
});

test("car as data: a car with a lower top speed never passes it", () => {
  const d = createDrive({
    track: SHORT_LOOP,
    car: TEST_CAR,
    start: { x: 3.5, y: 4.5, heading: -EAST },
  });
  let fastest = 0;
  for (let i = 0; i < 600; i++) {
    d.step(GAS);
    fastest = Math.max(fastest, d.state.speed);
  }
  assert.ok(fastest <= TEST_CAR.topSpeed);
  assert.ok(fastest > TEST_CAR.topSpeed * BREAKFAST.surface.offRoad.speed);
});
