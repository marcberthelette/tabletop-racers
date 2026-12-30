// How a gate stands over its line (spec 36-06): height is drawn as a lean, so the race and the
// builder show the same gate. Lengths are in tiles; a height is in units of the lean.

/** Where one unit of height is drawn from the point on the table below it. */
export const LEAN = { x: -0.21, y: -0.45 };
/** A gate: its posts' height, and the bar's lower and upper edge. */
export const GATE_SHAPE = { post: 1.25, bottom: 0.92, top: 1.28 };
/** The banner over the finish line, drawn bigger. */
export const FINISH_SHAPE = { post: 1.45, bottom: 0.9, top: 1.45 };
/** The width of a post. */
export const POST = 0.13;
/** The width of a post's foot. */
export const FOOT = 0.18;

/** @typedef {{ x: number, y: number }} Point */

/** A point raised to a height. @param {Point} p @param {number} h */
export const raised = (p, h) => ({ x: p.x + LEAN.x * h, y: p.y + LEAN.y * h });

/**
 * The gate over a line: its two feet, left one first, and the bar as its top left corner with the
 * way across it and the way down it.
 * @param {import("./gates.js").GateLine} line @param {typeof GATE_SHAPE} [shape]
 */
export function gateShape(line, shape = GATE_SHAPE) {
  const { x, y, dx, dy, half } = line;
  const ends = [-half, half].map((s) => ({ x: x - dy * s, y: y + dx * s }));
  const [a, b] = ends.sort((p, q) => p.x - q.x || p.y - q.y);
  const corner = raised(a, shape.top);
  const low = raised(a, shape.bottom);
  return {
    feet: [a, b],
    bar: {
      ...corner,
      across: { x: b.x - a.x, y: b.y - a.y },
      down: { x: low.x - corner.x, y: low.y - corner.y },
    },
  };
}
