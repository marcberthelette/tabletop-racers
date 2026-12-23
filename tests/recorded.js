// A run a test can send: a computer car drives the track, recorded as the game records a player.
// The autopilot of honest.js steers for a tile's middle, which a wide piece does not have.
import assert from "node:assert/strict";
import { TOY_CAR } from "../src/game/cars.js";
import { createRecorder } from "../src/game/ghost.js";
import { createOpponents } from "../src/game/opponents.js";

/**
 * @param {import("../src/game/track.js").Track} track @param {import("../src/game/track.js").Mode} mode
 * @param {number} laps
 */
export function recorded(track, mode, laps) {
  const cars = createOpponents({
    track,
    mode,
    laps,
    car: TOY_CAR,
    count: 1,
    level: "medium",
  });
  const recorder = createRecorder();
  const [state] = cars.states;
  for (let i = 0; i < 40000 && state.phase !== "finished"; i++) {
    cars.step();
    recorder.record(state);
  }
  assert.equal(state.phase, "finished");
  const samples = /** @type {Int16Array} */ (recorder.samples(state.time));
  return { laps, time: state.time, samples };
}
