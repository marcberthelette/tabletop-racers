// The finish celebration's rules (spec 07-09): how many pieces fall and for how long, and where
// each piece is at any moment. Pure: the seed and the world's colours come in as arguments, so a
// burst can be made again exactly and nothing here touches the screen or the clock.
import { mulberry32 } from "./rng.js?v=b156876";

/** An ordinary finish: a small burst. */
export const SMALL = { pieces: 40, seconds: 1.5 };
/** A new best: a large burst, with a second wave a quarter second after the first. */
export const LARGE = { pieces: 150, seconds: 3 };
/** Seconds after the burst starts that a new best's second wave begins. */
export const SECOND_WAVE_AT = 0.25;
/** A piece that falls to the bottom of the screen, as fractions of the screen's width and height. */
const TOP = -0.06;
const REACH = 1.12;
/** How much of its fall a piece spends fading out at the end. */
const FADE = 0.15;

/**
 * @typedef {object} Piece
 * @property {number} x where it starts across the screen, 0 to 1
 * @property {number} delay seconds after the burst starts that it appears
 * @property {number} fall seconds it takes to fall, so it is gone when the burst ends
 * @property {number} sway how far it drifts sideways, as a fraction of the width
 * @property {number} phase where in its sway and its turn it starts, in radians
 * @property {number} spin turns per second, in radians
 * @property {number} w width in pixels
 * @property {number} h height in pixels
 * @property {number} colour 0xRRGGBB
 */

/**
 * The pieces of one burst.
 * @param {boolean} newBest a new best makes the large burst, anything else the small one
 * @param {number} seed makes the same burst again
 * @param {number[]} colours the world's confetti colours; with none the pieces are white
 * @returns {{ seconds: number, pieces: Piece[] }}
 */
export function makeBurst(newBest, seed, colours) {
  const { pieces: count, seconds } = newBest ? LARGE : SMALL;
  const random = mulberry32(seed);
  // A new best's second wave: about a quarter of the pieces, starting a quarter second later.
  const late = newBest ? Math.round(count * 0.27) : 0;
  /** @type {Piece[]} */
  const pieces = [];
  for (let i = 0; i < count; i++) {
    const delay = i >= count - late ? SECOND_WAVE_AT + random() * 0.15 : random() * 0.2;
    pieces.push({
      x: random(),
      delay,
      fall: seconds - delay,
      sway: 0.02 + random() * 0.04,
      phase: random() * 2 * Math.PI,
      spin: (random() - 0.5) * 14,
      w: 6 + random() * 6,
      h: 10 + random() * 8,
      colour: colours.length > 0 ? colours[Math.floor(random() * colours.length)] : 0xffffff,
    });
  }
  return { seconds, pieces };
}

/**
 * Where a piece is `seconds` after the burst started: null before its turn and after it has fallen.
 * @param {Piece} piece
 * @param {number} seconds
 * @returns {{ x: number, y: number, rotation: number, alpha: number } | null} x and y are fractions
 *   of the screen's width and height
 */
export function piecePose(piece, seconds) {
  const s = seconds - piece.delay;
  if (s < 0 || s > piece.fall) return null;
  const q = s / piece.fall;
  return {
    x: piece.x + piece.sway * Math.sin(piece.phase + q * 6),
    y: TOP + REACH * q ** 1.3,
    rotation: piece.phase + piece.spin * s,
    alpha: q > 1 - FADE ? (1 - q) / FADE : 1,
  };
}
