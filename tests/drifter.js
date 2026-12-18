// A fixed way to drive that slides, for the boost tests.
import { autopilot } from "./autopilot.js";

/**
 * A fixed way to drive that slides: steer for the next tile as the autopilot does, but once the
 * turn is wide, hold it for 70 steps; never brake. It is no clean driver, it only drifts.
 * @param {{ mode: string, path: { x: number, y: number }[], state: any }} race
 */
export const drifter = (race) => {
  let held = 0;
  let dir = 0;
  return () => {
    const a = autopilot(race);
    if (held > 0) {
      held -= 1;
      return { left: dir < 0, right: dir > 0, gas: true, brake: false };
    }
    const { car, next } = race.state;
    const target = race.path[Math.min(next, race.path.length - 1)];
    const want = Math.atan2(target.x + 0.5 - car.x, car.y - target.y - 0.5);
    const turn = Math.atan2(Math.sin(want - car.heading), Math.cos(want - car.heading));
    if (Math.abs(turn) > 0.8 && (a.left || a.right)) {
      dir = a.right ? 1 : -1;
      held = 70;
    }
    return { left: a.left, right: a.right, gas: true, brake: false };
  };
};
