// A fixed way to drive that slides, for the boost tests.
import { withGates } from "../src/game/gates.js";
import { checkTrack } from "../src/game/track.js";

/**
 * The track with one gate, on the straight just after the line: a car that slides wide still passes
 * it, so these tests are about the driving alone.
 * @param {import("../src/game/track.js").Track} track @param {import("../src/game/track.js").Mode} mode
 */
export const oneGate = (track, mode) => {
  const check = checkTrack(track, mode);
  if (!check.ok) throw new Error("This track cannot be raced");
  return withGates(track, check, [1]);
};

/**
 * A fixed way to drive that slides: steer for the middle of the next piece of road, and once the
 * turn is wide, hold it for 70 steps; never brake. It is no clean driver, it only drifts.
 * @param {{ mode: string, path: { x: number, y: number }[], state: any }} race
 */
export const drifter = (race) => {
  let held = 0;
  let dir = 0;
  return () => {
    const { car, road } = race.state;
    const { next } = road;
    const last = race.path.length - 1;
    const target = next <= last ? race.path[next] : race.path[race.mode === "laps" ? 0 : last];
    const want = Math.atan2(target.x + 0.5 - car.x, car.y - target.y - 0.5);
    const turn = Math.atan2(Math.sin(want - car.heading), Math.cos(want - car.heading));
    const [left, right] = [turn < -0.05, turn > 0.05];
    if (held > 0) {
      held -= 1;
      return { left: dir < 0, right: dir > 0, gas: true, brake: false };
    }
    if (Math.abs(turn) > 0.8 && (left || right)) {
      dir = right ? 1 : -1;
      held = 70;
    }
    return { left, right, gas: true, brake: false };
  };
};
