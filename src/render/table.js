// The table and what lies on it as sprites of the world's art files (spec 35-06): the floor, the
// table's top, rim and shadow repeated or stretched from a file each, and one sprite for every item,
// its view box's origin on its point. A file's texture is shared by all of its sprites.
import { Container, NineSliceSprite, Rectangle, Sprite, Texture } from "pixi.js";
import { PIXELS_PER_TILE, artBox, artTexture } from "./art.js";

/** @typedef {import("../game/worlds.js").World} World */
/** @typedef {import("../game/track.js").Track} Track */

/** How far the floor reaches beyond the table, in tiles: further than the camera ever shows. */
const FLOOR_BEYOND = 12;
/** How far the shadow's box reaches past the table and how wide its slices are, as its file has it. */
const SHADOW_OUT = 0.5;
const SHADOW_SLICE = 0.8;

/** @param {World} world */
const folderOf = (world) => `worlds/${world.art}`;

/**
 * A file as a sprite, its view box's origin at the sprite's position, so it turns about it.
 * @param {string} folder @param {string} file
 */
export function artSprite(folder, file) {
  const [x, y, width, height] = artBox(folder, file);
  const sprite = new Sprite(artTexture(folder, file));
  sprite.anchor.set(-x / width, -y / height);
  [sprite.width, sprite.height] = [width, height];
  sprite.label = file;
  return sprite;
}

/**
 * A file repeated over a box, the last of each row and column cut to it.
 * @param {string} folder @param {string} file
 * @param {number} left @param {number} top @param {number} width @param {number} height
 * @param {(x: number, y: number) => boolean} [hidden] a repeat that is not needed
 */
function repeated(folder, file, left, top, width, height, hidden) {
  const texture = artTexture(folder, file);
  const [, , w, h] = artBox(folder, file);
  const root = new Container();
  /** The parts of the texture for cut repeats, one of each size. @type {Map<string, Texture>} */
  const cuts = new Map();
  const cut = (/** @type {number} */ sw, /** @type {number} */ sh) => {
    if (sw === 1 && sh === 1) return texture;
    const key = `${sw} ${sh}`;
    let part = cuts.get(key);
    if (!part) {
      const frame = new Rectangle(0, 0, texture.width * sw, texture.height * sh);
      cuts.set(key, (part = new Texture({ source: texture.source, frame })));
    }
    return part;
  };
  // Counted, so that sums of a fraction of a tile add no repeat of no size.
  const [across, down] = [Math.ceil(width / w - 1e-6), Math.ceil(height / h - 1e-6)];
  for (let j = 0; j < down; j++) {
    for (let i = 0; i < across; i++) {
      const [x, y] = [left + i * w, top + j * h];
      if (hidden?.(x, y)) continue;
      const sw = Math.min(1, (left + width - x) / w);
      const sh = Math.min(1, (top + height - y) / h);
      const sprite = new Sprite(cut(sw, sh));
      sprite.position.set(x, y);
      [sprite.width, sprite.height] = [w * sw, h * sh];
      root.addChild(sprite);
    }
  }
  return root;
}

/** The floor far below the table, with the table's shadow on it. @param {Track} track @param {World} world */
export function drawFloor(track, world) {
  const folder = folderOf(world);
  const { cols, rows } = track;
  const root = new Container();
  // The floor's diamonds, on the cream the screen is cleared to: none under the table.
  root.addChild(
    repeated(
      folder,
      "floor",
      -FLOOR_BEYOND,
      -FLOOR_BEYOND,
      cols + 2 * FLOOR_BEYOND,
      rows + 2 * FLOOR_BEYOND,
      (x, y) => x >= 0 && y >= 0 && x + 1 <= cols && y + 1 <= rows,
    ),
  );
  const slice = SHADOW_SLICE * PIXELS_PER_TILE;
  const shadow = new NineSliceSprite({
    texture: artTexture(folder, "table-shadow"),
    leftWidth: slice,
    rightWidth: slice,
    topHeight: slice,
    bottomHeight: slice,
    width: (cols + 2 * SHADOW_OUT) * PIXELS_PER_TILE,
    height: (rows + 2 * SHADOW_OUT) * PIXELS_PER_TILE,
  });
  shadow.position.set(-SHADOW_OUT, -SHADOW_OUT);
  shadow.scale.set(1 / PIXELS_PER_TILE);
  root.addChild(shadow);
  return root;
}

/**
 * The table top, which ends at the grid's edge, and its rim just inside it.
 * @param {Track} track @param {World} world
 */
export function drawTable(track, world) {
  const folder = folderOf(world);
  const { cols, rows } = track;
  const [, , , wide] = artBox(folder, "table-rim");
  const root = new Container();
  root.addChild(repeated(folder, "table", 0, 0, cols, rows));
  // The sides first, turned so the file's light line is on their left; the top and bottom over them.
  for (const x of [0, cols - wide]) {
    const side = repeated(folder, "table-rim", 0, 0, rows, wide);
    side.rotation = -Math.PI / 2;
    side.position.set(x, rows);
    root.addChild(side);
  }
  for (const y of [0, rows - wide]) root.addChild(repeated(folder, "table-rim", 0, y, cols, wide));
  return root;
}
