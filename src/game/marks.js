// The faint tyre marks a sliding car leaves on the table. A fixed pool is reused, oldest first, so
// nothing new is made as the race goes on. Pure: time is the race's own step count, so pausing
// freezes the marks and a new race starts with none.

/** How many dashes there can be at once. */
export const POOL = 200;
/** How long a dash lasts, in steps: 2 seconds. */
export const LIFE = 120;
/** How dark a new dash is: 25%. */
export const MARK_ALPHA = 0.25;
/** A dash is left every second step. */
const EVERY = 2;
/** The rear wheels, in tiles: how far each side of the middle and how far behind it. */
const SIDE = 0.09;
const BEHIND = 0.1;

export function createMarks() {
  const x = new Float32Array(POOL);
  const y = new Float32Array(POOL);
  const heading = new Float32Array(POOL);
  const born = new Int32Array(POOL).fill(-1_000_000);
  let next = 0;
  let newest = -1_000_000;

  /** @param {number} i @param {number} time */
  const alpha = (i, time) => {
    const age = time - born[i];
    return age < 0 || age >= LIFE ? 0 : MARK_ALPHA * (1 - age / LIFE);
  };

  return {
    x,
    y,
    heading,
    alpha,
    /**
     * Leave a dash under each rear wheel, on every second step.
     * @param {{ x: number, y: number, heading: number }} car
     * @param {number} time steps since "Go"
     */
    add(car, time) {
      if (time % EVERY !== 0) return;
      const sin = Math.sin(car.heading);
      const cos = Math.cos(car.heading);
      for (const side of [-SIDE, SIDE]) {
        x[next] = car.x + cos * side - sin * BEHIND;
        y[next] = car.y + sin * side + cos * BEHIND;
        heading[next] = car.heading;
        born[next] = time;
        next = (next + 1) % POOL;
      }
      newest = time;
    },
    /** How many dashes can be seen at this step. @param {number} time */
    count(time) {
      let n = 0;
      for (let i = 0; i < POOL; i++) if (alpha(i, time) > 0) n += 1;
      return n;
    },
    /** Whether any dash is still fading, so the scene must be drawn again. @param {number} time */
    fading(time) {
      return time - newest < LIFE;
    },
  };
}
