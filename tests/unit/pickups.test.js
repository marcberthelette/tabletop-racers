// Spec 30-03: random boosts that come and go.
import assert from "node:assert/strict";
import test from "node:test";
import { TOY_CAR } from "../../src/game/cars.js";
import { onRoad } from "../../src/game/drive.js";
import { trackId } from "../../src/game/layers.js";
import { createPickups } from "../../src/game/pickups.js";
import { createRace } from "../../src/game/race.js";
import { createOpponents } from "../../src/game/opponents.js";
import { isLine } from "../../src/game/track.js";
import { SHORT_LOOP, TRACKS } from "../../src/game/tracks.js";

const TRACK = { ...SHORT_LOOP, boosts: true };
const ID = /** @type {string} */ (trackId(TRACK, "laps"));
const make = (track = TRACK, id = ID) => createPickups(track, "laps", id, TOY_CAR);
const NONE = { left: false, right: false, gas: false, brake: false };
const GAS = { ...NONE, gas: true };
/** Two seconds before the first, the first, and so on: every 10 s, for 6 s. */
const FIRST = 300;
const EVERY = 600;

/** A car standing at a point, with what a boost does to it. */
const parked = (/** @type {{ x: number, y: number }} */ at) => {
  let boosts = 0;
  return {
    state: /** @type {any} */ ({ x: at.x, y: at.y, heading: 0, falling: false }),
    boost: () => void boosts++,
    push: () => {},
    boosts: () => boosts,
  };
};

test("timing: from step 300, for 360 steps, every 600, blinking from step 270 of each", () => {
  const p = make();
  assert.equal(p.current(0), null);
  assert.equal(p.current(FIRST - 1), null);
  for (const start of [FIRST, FIRST + EVERY, FIRST + 5 * EVERY]) {
    assert.equal(p.current(start)?.blinking, false);
    assert.equal(p.current(start + 269)?.blinking, false);
    assert.equal(p.current(start + 270)?.blinking, true);
    assert.equal(p.current(start + 359)?.blinking, true);
    assert.equal(p.current(start + 360), null);
  }
});

test("same every race: the place comes from the id and the step alone", () => {
  const a = make();
  const b = make();
  // Asked in any order, or after others: the same answer.
  const late = b.current(FIRST + 3 * EVERY);
  for (let k = 0; k < 4; k++) {
    assert.deepEqual(a.current(FIRST + k * EVERY), b.current(FIRST + k * EVERY));
  }
  assert.deepEqual(a.current(FIRST + 3 * EVERY), late);
  const places = new Set(
    Array.from({ length: 12 }, (_, k) => JSON.stringify(a.current(FIRST + k * EVERY))),
  );
  assert.ok(places.size > 6, `${places.size}`);
  const other = make(TRACK, `${ID}x`);
  assert.notDeepEqual(other.current(FIRST), a.current(FIRST));
});

test("place: on the road of a piece that is not a line, heading the way of the race", () => {
  for (const t of TRACKS) {
    const track = { ...t.track, boosts: true };
    const p = createPickups(track, t.mode, String(trackId(track, t.mode)), TOY_CAR);
    for (let k = 0; k < 20; k++) {
      const boost = p.current(FIRST + k * EVERY);
      assert.ok(boost, t.name);
      assert.ok(onRoad(track, boost.x, boost.y), `${t.name} ${boost.x},${boost.y}`);
      const on = track.tiles.filter(
        (x) =>
          isLine(x.type) &&
          Math.floor(boost.x) === x.x &&
          Math.floor(boost.y) === x.y &&
          x.type !== "wideStartFinish",
      );
      assert.equal(on.length, 0, t.name);
      assert.ok(Number.isFinite(boost.heading));
    }
  }
});

test("take it: the first car to touch it is boosted and it is gone, for the others too", () => {
  const p = make();
  const at = /** @type {{ x: number, y: number }} */ (p.current(FIRST));
  const [me, them] = [parked(at), parked(at)];
  p.step([me, them], FIRST);
  assert.deepEqual([me.boosts(), them.boosts()], [1, 0]);
  assert.equal(p.current(FIRST + 1), null);
  p.step([them], FIRST + 1);
  assert.equal(them.boosts(), 0);
  // The next one is where it would have been anyway.
  assert.deepEqual(p.current(FIRST + EVERY), make().current(FIRST + EVERY));
  p.reset();
  assert.ok(p.current(FIRST + 1));
});

test("expires: a car too far, or falling, takes nothing", () => {
  const p = make();
  const at = /** @type {{ x: number, y: number }} */ (p.current(FIRST));
  const far = parked({ x: at.x + 0.5, y: at.y });
  const falling = parked(at);
  falling.state.falling = true;
  for (let n = FIRST; n < FIRST + 360; n++) p.step([far, falling], n);
  assert.deepEqual([far.boosts(), falling.boosts()], [0, 0]);
  assert.equal(p.current(FIRST + 360), null);
});

test("switch off: without boosts, or on a track that cannot be raced, there is none", () => {
  for (const track of [SHORT_LOOP, { ...TRACK, tiles: TRACK.tiles.slice(1) }]) {
    const p = createPickups(track, "laps", ID, TOY_CAR);
    for (let n = 0; n < 2000; n += 100) assert.equal(p.current(n), null);
    p.step([parked({ x: 0, y: 0 })], FIRST);
  }
});

test("its effect is a pad's: 90 steps, never shortened, a jump only when not braking", () => {
  const race = createRace({ track: TRACK, mode: "laps", laps: 1, car: TOY_CAR });
  race.boost();
  assert.equal(race.state.car.boost, 0, "nothing in the countdown");
  while (race.state.phase === "countdown") race.step(NONE);
  race.step(GAS);
  race.boost();
  assert.equal(race.state.car.boost, 90);
  assert.ok(race.state.car.speed > TOY_CAR.topSpeed);
  race.state.car.boost = 200;
  race.boost();
  assert.equal(race.state.car.boost, 200);
  race.step({ ...NONE, brake: true });
  const speed = race.state.car.speed;
  race.state.car.boost = 0;
  race.boost();
  assert.equal(race.state.car.speed, speed);
});

test("computer cars are boosted the same way", () => {
  const o = createOpponents({
    track: TRACK,
    mode: "laps",
    laps: 1,
    car: TOY_CAR,
    count: 1,
    level: "easy",
  });
  while (o.states[0].phase === "countdown") o.step();
  o.boost(0);
  assert.equal(o.states[0].car.boost, 90);
});
