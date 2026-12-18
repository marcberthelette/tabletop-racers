// The boost flames (spec 06-03): how strong they are on a given step. No engine in here.

/** The steady glow of reduced motion: a middle strength. */
export const STILL = 0.7;
/** Steps one strength is held: a flash is two holds, so at most 3 a second (60 / 20). */
const HOLD = 10;
const BRIGHT = 1;
const DIM = 0.6;

/**
 * How strong the flames are, 0 to 1, on the race's step `time`: a fixed pattern of the step count,
 * never chance or the clock, so the same step gives the same picture.
 * @param {number} time
 * @param {boolean} still reduced motion: a steady glow
 */
export const strength = (time, still) =>
  still ? STILL : Math.floor(time / HOLD) % 2 === 0 ? BRIGHT : DIM;
