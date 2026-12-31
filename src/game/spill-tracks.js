// The tyre tracks a car brings out of a spill (spec 38-04): for a moment after its middle leaves
// honey, milk or crumbs it lays dashes of that colour. They change nothing in the race. Pure: time
// is the race's own step count.
import { surfaceUnder } from "./drive.js";
import { createMarks } from "./marks.js";

/** The colour of the tracks, by what was driven through: the same in every theme. */
export const TRACK_COLOURS = { honey: 0xc47a00, milk: 0xffffff, crumbs: 0x8a5a2b };
/** How long after leaving a spill marks are laid, in steps: 1.5 seconds. */
const LAID_FOR = 90;
/** How long a mark takes to fade, in steps: 3 seconds. */
const LIFE = 180;
/** How strong a new mark is. */
const STRENGTH = 0.85;
/** A car slower than this, in tiles per second, lays nothing. */
const STILL = 0.05;

/** The spill tracks of one race. @param {import("./track.js").Track} track */
export function createSpillTracks(track) {
  const marks = createMarks({ life: LIFE, strength: STRENGTH });
  /** The spill last driven through. @type {import("./worlds.js").SurfaceItem | null} */
  let last = null;
  /** The step the car left it, or null while it is still in it. @type {number | null} */
  let left = null;

  return {
    marks,
    /**
     * One step of the race.
     * @param {{ x: number, y: number, heading: number, vx: number, vy: number, air: number,
     *   falling: boolean }} car
     * @param {number} time steps since "Go"
     */
    step(car, time) {
      if (car.falling) {
        last = null;
        return;
      }
      if (car.air > 0) return;
      const under = surfaceUnder(track, car.x, car.y).at(-1);
      if (under) {
        last = under;
        left = null;
        return;
      }
      if (!last) return;
      left ??= time;
      if (time - left < LAID_FOR && Math.hypot(car.vx, car.vy) > STILL) {
        marks.add(car, time, TRACK_COLOURS[last]);
      }
    },
  };
}
