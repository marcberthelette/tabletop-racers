// The camera follows the car with north up and fills the screen: a fixed number of tiles from top
// to bottom, and as wide as the phone is.
export const TILES_HIGH = 4;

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
