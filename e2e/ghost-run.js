// A made-up ghost that the phone keeps: it passes its track's gates (spec 36-04).
import { FIELDS } from "../src/game/ghost.js";
import { recorded } from "../tests/recorded.js";

/**
 * The samples of a computer car's run of a track, stretched to take `time` steps.
 * @param {import("../src/game/track.js").Track} track @param {number} laps @param {number} time
 */
export function drivenSamples(track, laps, time) {
  const run = recorded(track, "laps", laps);
  const last = run.samples.length / FIELDS - 1;
  // A run of an odd time ends a step short of the line: that step is driven here, as far as the
  // one before it.
  if (run.time % 2 === 1) {
    for (const field of [0, 1]) {
      const at = last * FIELDS + field;
      run.samples[at] += Math.round((run.samples[at] - run.samples[at - FIELDS]) / 2);
    }
  }
  const count = Math.floor(time / 2) + 1;
  return Int16Array.from({ length: count * FIELDS }, (_, i) => {
    // Rounded down, so only the last sample is the finishing one.
    const at = Math.floor((Math.floor(i / FIELDS) * last) / (count - 1));
    return run.samples[at * FIELDS + (i % FIELDS)];
  });
}
