// Test drivers for a race. Each returns the controls for one step. They use nothing outside
// themselves, so a browser test can send their source into the page.

/**
 * Drive the race the right way: steer for the next tile the race is waiting for, brake for turns.
 * @param {{ mode: string, path: { x: number, y: number }[], state: any }} race
 */
export function autopilot(race) {
  const { car, next } = race.state;
  const path = race.path;
  const last = path.length - 1;
  const target = next <= last ? path[next] : race.mode === "laps" ? path[0] : path[last];
  const want = Math.atan2(target.x + 0.5 - car.x, car.y - target.y - 0.5);
  const turn = Math.atan2(Math.sin(want - car.heading), Math.cos(want - car.heading));
  const slow = Math.abs(turn) > 0.6 && car.speed > 1;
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
