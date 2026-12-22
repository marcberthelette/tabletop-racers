// The camera follows the car with north up and fills the screen: a fixed number of tiles from top
// to bottom, and as wide as the phone is.
export const TILES_HIGH = 4;

/**
 * Where the world goes on a screen of `width` by `height` pixels, centred on (`cx`, `cy`), or with
 * (`cx`, `cy`) at `anchor` pixels from the left when the car is to sit beside the menu.
 * A world point (x, y) is drawn at (view.x + x * view.scale, view.y + y * view.scale).
 * @param {number} width
 * @param {number} height
 * @param {number} cx
 * @param {number} cy
 * @param {number} [anchor]
 */
export function view(width, height, cx, cy, anchor = width / 2) {
  const scale = height / TILES_HIGH;
  return { scale, x: anchor - cx * scale, y: height / 2 - cy * scale };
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

/** The menu card is at most this wide, in pixels, and keeps this clear around it (spec 07-01). */
export const MENU_CARD = 640;
export const MARGIN = 12;

/**
 * Where the menu card goes and where the car shows beside it. The card is centred when the open
 * space on its right holds the car with a margin each side; if not, it moves to the left and gives
 * up width, so the car is always on its right.
 * @param {number} width the screen's width
 * @param {number} car how big the car is on screen, in pixels
 * @param {{ left: number, right: number }} [inset] the notches to keep clear
 * @param {number} [max] the card's own widest, in pixels (the finish panel is narrower)
 */
export function menuLayout(width, car, inset = { left: 0, right: 0 }, max = MENU_CARD) {
  const from = inset.left + MARGIN;
  const to = width - inset.right - MARGIN;
  const room = car + MARGIN;
  const centred = (from + to - max) / 2;
  const cardLeft = to - (centred + max) >= room ? centred : from;
  const cardWidth = Math.min(max, to - room - cardLeft);
  const free = to + MARGIN - (cardLeft + cardWidth);
  return { cardLeft, cardWidth, carX: cardLeft + cardWidth + free / 2 };
}
