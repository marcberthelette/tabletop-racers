// An honest run for a test: a track driven with the autopilot, which now and then hands the wheel
// to a burst of random controls (a drift, the grass, a fall off the table), recorded as the game
// records it.
import assert from "node:assert/strict";
import { TOY_CAR } from "../src/game/cars.js";
import { createRecorder } from "../src/game/ghost.js";
import { createRace } from "../src/game/race.js";
import { mulberry32 } from "../src/game/rng.js";
import { autopilot } from "./autopilot.js";

/**
 * Drive a track with the autopilot, now and then taking the wheel for a burst (a drift, grass, a
 * fall off the table), and record the run as the game does.
 * @param {{ track: import("../src/game/track.js").Track, mode: import("../src/game/track.js").Mode }} built @param {number} laps @param {number} seed
 * @param {number} [bursts] how often a burst starts: one step in this many (0: never)
 */
export function honest(built, laps, seed, bursts = 250) {
  const random = mulberry32(seed);
  const race = createRace({ track: built.track, mode: built.mode, laps, car: TOY_CAR });
  const recorder = createRecorder();
  /** @type {{ left: boolean, right: boolean, gas: boolean, brake: boolean }} */
  let burst = { left: false, right: false, gas: false, brake: false };
  let left = 0;
  const none = { left: false, right: false, gas: false, brake: false };
  while (race.state.phase === "countdown") {
    race.step(none);
    recorder.record(race.state);
  }
  for (let i = 0; i < 40000 && race.state.phase !== "finished"; i++) {
    if (left === 0 && bursts > 0 && random() < 1 / bursts) {
      burst = { left: random() < 0.3, right: random() < 0.3, gas: true, brake: false };
      left = 40 + Math.floor(random() * 200);
    }
    race.step(left > 0 ? (left--, burst) : autopilot(race));
    recorder.record(race.state);
  }
  assert.equal(race.state.phase, "finished");
  const time = race.state.time;
  const samples = /** @type {Int16Array} */ (recorder.samples(time));
  return { track: built.track, mode: built.mode, laps, time, samples };
}
