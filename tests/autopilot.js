// Test drivers for a race. Each returns the controls for one step. They use nothing outside
// themselves, so a browser test can send their source into the page.

/**
 * Drive the race the right way: steer for the next tile the race is waiting for, brake for turns.
 * @param {{ mode: string, path: { x: number, y: number }[], state: any }} race
 * @param {boolean} [plain] straight for the middle of each piece, braking early: wide in bends, so
 *   only for a track whose gates it is sure to pass
 */
export function autopilot(race, plain = false) {
  const { car, road } = race.state;
  // The road counter of a race: the next piece to drive over.
  const next = road?.next ?? race.state.next;
  const path = race.path;
  const last = path.length - 1;
  const target = next <= last ? path[next] : race.mode === "laps" ? path[0] : path[last];
  // Through the seam the piece is entered by, where a gate may stand, then on to its middle.
  const from = next > 0 && next <= last ? path[next - 1] : target;
  const seam = { x: (from.x + target.x) / 2 + 0.5, y: (from.y + target.y) / 2 + 0.5 };
  const near = plain || from === target || Math.hypot(seam.x - car.x, seam.y - car.y) < 0.5;
  const aim = near ? { x: target.x + 0.5, y: target.y + 0.5 } : seam;
  const want = Math.atan2(aim.x - car.x, car.y - aim.y);
  const turn = Math.atan2(Math.sin(want - car.heading), Math.cos(want - car.heading));
  const slow = Math.abs(turn) > 0.6 && car.speed > (plain ? 1 : 1.3);
  return { left: turn < -0.05, right: turn > 0.05, gas: !slow, brake: slow };
}

/**
 * Drive through these cells in turn, road or grass, then stay on the last.
 * @param {{ state: any }} race
 * @param {{ x: number, y: number }[]} cells
 */
export function waypoints(race, cells) {
  let i = 0;
  return () => {
    const { car } = race.state;
    if (
      i < cells.length - 1 &&
      Math.floor(car.x) === cells[i].x &&
      Math.floor(car.y) === cells[i].y
    )
      i += 1;
    return autopilot({ mode: "aToB", path: [cells[i], cells[i]], state: { car, next: 1 } });
  };
}

/**
 * Drive along these points, in order and round again: the middle of a road with pieces bigger than
 * a cell, which has no tile centre to steer for.
 * @param {{ state: any }} race
 * @param {{ x: number, y: number }[]} points about a tenth of a tile apart
 */
export function follow(race, points) {
  let i = 0;
  return () => {
    const { car } = race.state;
    const n = points.length;
    const near = (/** @type {number} */ k) =>
      Math.hypot(points[k % n].x - car.x, points[k % n].y - car.y);
    // The nearest of the points just ahead, then aim half a tile beyond it.
    let best = i;
    for (let k = i + 1; k <= i + 10; k++) if (near(k) < near(best)) best = k;
    i = best;
    const aim = points[(i + 5) % n];
    const want = Math.atan2(aim.x - car.x, car.y - aim.y);
    const turn = Math.atan2(Math.sin(want - car.heading), Math.cos(want - car.heading));
    const fast = car.speed > 1.1;
    return { left: turn < -0.05, right: turn > 0.05, gas: !fast, brake: car.speed > 1.4 };
  };
}
