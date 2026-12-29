// The camera follows the car with north up and fills the screen: a fixed number of tiles from top
// to bottom, and as wide as the phone is.
export const TILES_HIGH = 3.5;

/**
 * Where the world goes on a screen of `width` by `height` pixels, centred on (`cx`, `cy`).
 * A world point (x, y) is drawn at (view.x + x * view.scale, view.y + y * view.scale).
 * @param {number} width
 * @param {number} height
 * @param {number} cx
 * @param {number} cy
 */
export function view(width, height, cx, cy) {
  const scale = height / TILES_HIGH;
  return { scale, x: width / 2 - cx * scale, y: height / 2 - cy * scale };
}

/**
 * The whole track on the screen, for a spectator (spec 15-09): the box of its tiles with a margin
 * on each side, centred, as large as fits.
 * @param {number} width
 * @param {number} height
 * @param {{ x: number, y: number, cols: number, rows: number }} box
 * @param {number} [margin] in tiles
 */
export function fit(width, height, box, margin = 1) {
  const scale = Math.min(width / (box.cols + 2 * margin), height / (box.rows + 2 * margin));
  return {
    scale,
    x: width / 2 - (box.x + box.cols / 2) * scale,
    y: height / 2 - (box.y + box.rows / 2) * scale,
  };
}
