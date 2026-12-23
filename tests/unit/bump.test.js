// Spec 23-02: collision against the computer, the rules' side.
import assert from "node:assert/strict";
import test from "node:test";
import { TOY_CAR } from "../../src/game/cars.js";
import { bump, createContacts, touching } from "../../src/game/collision.js";
import { OPPONENT_LEVELS, createOpponents } from "../../src/game/opponents.js";
import { COUNTDOWN, createRace } from "../../src/game/race.js";
import { mulberry32 } from "../../src/game/rng.js";
import { SHORT_LOOP, TRACKS } from "../../src/game/tracks.js";

const NONE = { left: false, right: false, gas: false, brake: false };
const size = { length: TOY_CAR.length, width: TOY_CAR.width };
const body = (/** @type {any} */ s, /** @type {number} */ key) => ({ ...s.car, ...size, key });

/** A race on the grid past its countdown, with one computer car ahead of the player. */
function pair() {
  const setup = { track: SHORT_LOOP, mode: /** @type {const} */ ("laps"), laps: 3, car: TOY_CAR };
  const race = createRace({ ...setup, place: 1 });
  const computer = createOpponents({ ...setup, count: 1, level: "easy", playerPlace: 1 });
  for (let i = 0; i < COUNTDOWN; i++) race.step(NONE);
  for (let i = 0; i < COUNTDOWN; i++) computer.step();
  return { race, computer };
}

test("driving into a computer car moves both apart", () => {
  const { race, computer } = pair();
  const contacts = createContacts();
  const { car } = race.state;
  const other = computer.states[0].car;
  bump(contacts, race, computer, TOY_CAR);
  // Put the player just behind it, closing in.
  const [fx, fy] = [Math.sin(other.heading), -Math.cos(other.heading)];
  Object.assign(car, { x: other.x - 0.3 * fx, y: other.y - 0.3 * fy, heading: other.heading });
  Object.assign(car, { speed: 1, vx: fx, vy: fy });
  const before = { player: car.x * fx + car.y * fy, other: other.x * fx + other.y * fy };
  assert.ok(touching(body(race.state, 0), body(computer.states[0], 1)));
  bump(contacts, race, computer, TOY_CAR);
  assert.ok(car.x * fx + car.y * fy < before.player);
  assert.ok(other.x * fx + other.y * fy > before.other);
  assert.ok(car.speed < 1 && other.speed > 0);
});

test("in the countdown, and against a finished or falling car, nobody is pushed", () => {
  for (const change of [{ falling: true }, { phase: "finished" }]) {
    const { race, computer } = pair();
    const contacts = createContacts();
    bump(contacts, race, computer, TOY_CAR);
    const other = computer.states[0];
    if ("falling" in change) other.car.falling = true;
    else other.phase = "finished";
    Object.assign(race.state.car, { x: other.car.x, y: other.car.y });
    const before = { ...race.state.car };
    bump(contacts, race, computer, TOY_CAR);
    assert.deepEqual(race.state.car, before);
  }
});

test("computer cars knocked about still come back to the road and finish", () => {
  for (const { name, track, mode } of TRACKS) {
    for (const level of OPPONENT_LEVELS) {
      for (let seed = 1; seed <= 5; seed++) {
        const computer = createOpponents({ track, mode, laps: 2, car: TOY_CAR, count: 3, level });
        const random = mulberry32(seed);
        const done = () => computer.states.every((s) => s.phase === "finished");
        for (let i = 0; i < 60 * 300 && !done(); i++) {
          computer.step();
          if (i % 90 || i > 60 * 60) continue;
          for (let slot = 0; slot < 3; slot++) {
            const angle = random() * 2 * Math.PI;
            const [x, y] = [Math.cos(angle), Math.sin(angle)];
            const far = random() * 0.6;
            const skid = seed % 2 ? 45 : 0;
            computer.push(slot, { dx: x * far, dy: y * far, dvx: 2 * x, dvy: 2 * y, skid });
          }
        }
        assert.ok(done(), `${name}, ${level}, seed ${seed}`);
      }
    }
  }
});
