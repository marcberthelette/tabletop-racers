// The art files (spec 35-02): fetched once, before anything is drawn. The pictures put a file's
// text inside their own SVG; the race draws the texture made from it here, once, when first used.
import { CanvasSource, Texture } from "pixi.js";
import { STYLES, TOY_CAR, isThemed, makeCar } from "../game/cars.js";
import { THEMES } from "../game/worlds.js";

/** A themed car's files: the toy car's, with one livery in place of its patterns (spec 37-02). */
const THEMED_CAR = ["body", "flame", "livery", "shadow", "silhouette", "top", "wheels"];
const THEMED_CARS = Object.fromEntries(
  STYLES.filter((s) => isThemed(s.id)).map((s) => [`cars/${s.id}`, THEMED_CAR]),
);

/** The breakfast table's files; every track theme has the same (spec 37-03). */
const TABLE = [
  "boost-arrow",
  "boost-arrow-wide",
  "cup",
  "floor",
  "gate-bar",
  "gate-foot",
  "gate-post",
  "line-finish",
  "line-start",
  "line-wide",
  "loop",
  "object-bowl",
  "object-box-across",
  "object-box-down",
  "object-flatbox-up",
  "object-flatbox-right",
  "object-flatbox-down",
  "object-flatbox-left",
  "object-mug",
  "object-plate",
  "pickup",
  "piece-cross",
  "piece-curve",
  "piece-finish",
  "piece-innerTurn",
  "piece-jump",
  "piece-junction",
  "piece-outerTurn",
  "piece-start",
  "piece-startFinish",
  "piece-straight",
  "piece-wideCurve",
  "piece-wideStartFinish",
  "piece-wideStraight",
  "piece-widen",
  "spill-honey-l",
  "spill-honey-m",
  "spill-honey-s",
  "spill-milk-l",
  "spill-milk-m",
  "spill-milk-s",
  "table",
  "table-rim",
  "table-shadow",
];
const THEMED_WORLDS = Object.fromEntries(
  THEMES.filter((t) => t.id !== "classic").map((t) => [`worlds/${t.id}`, TABLE]),
);

/** The files of each art folder under `src/assets/`, without `.svg`. */
export const ART_FILES = /** @type {Record<string, string[]>} */ ({
  ...THEMED_CARS,
  "cars/toy": [
    "body",
    "flame",
    "pattern-cross",
    "pattern-double",
    "pattern-single",
    "shadow",
    "silhouette",
    "top",
    "wheels",
  ],
  "worlds/breakfast": TABLE,
  ...THEMED_WORLDS,
});
/** A texture's size: enough for the closest camera on a dense screen. */
export const PIXELS_PER_TILE = 512;
/** How long one file may take to arrive, in milliseconds, before it counts as failed. */
const FETCH_LIMIT = 15000;

/** @typedef {{ text: string, box: [number, number, number, number], image: HTMLImageElement | null, texture: Texture | null }} Art
 *   box: the view box, in tiles */
/** @type {Map<string, Art>} */
const loaded = new Map();
/** @type {Map<string, Promise<void>>} */
const loading = new Map();

/** A file's address, with the build's version as this module's own address carries it. */
const address = (/** @type {string} */ key) =>
  new URL(`../assets/${key}${new URL(import.meta.url).search}`, import.meta.url);

/** @param {string} key such as "cars/toy/body.svg" */
async function fetchArt(key) {
  const answer = await fetch(address(key), { signal: AbortSignal.timeout(FETCH_LIMIT) });
  if (!answer.ok) throw new Error(`${key}: ${answer.status}`);
  return answer.text();
}

/**
 * A file as an image the size of its texture, so a file that is no picture fails at the start.
 * @param {string} text @param {Art["box"]} box
 */
async function decode(text, [, , w, h]) {
  const [width, height] = [w, h].map((tiles) => Math.ceil(tiles * PIXELS_PER_TILE));
  const sized = text.replace(/<svg\b[^>]*>/, (root) =>
    root
      .replace(/ width="[^"]*"/, ` width="${width}"`)
      .replace(/ height="[^"]*"/, ` height="${height}"`),
  );
  const url = URL.createObjectURL(new Blob([sized], { type: "image/svg+xml" }));
  try {
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error("not a picture"));
      image.src = url;
    });
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * The race's texture of a decoded file, with mipmaps so a small drawing does not shimmer.
 * @param {HTMLImageElement} image
 */
function rasterise(image) {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [image.width, image.height];
  canvas.getContext("2d")?.drawImage(image, 0, 0);
  return new Texture({
    source: new CanvasSource({ resource: canvas, autoGenerateMipmaps: true }),
  });
}

/** @param {string} key @param {(key: string) => Promise<string> | string} read */
async function load(key, read) {
  const text = await read(key);
  const box = /** @type {Art["box"]} */ (
    /viewBox="([^"]*)"/.exec(text)?.[1].split(" ").map(Number)
  );
  if (!box) throw new Error(`${key}: no view box`);
  // With no page (the unit tests) there is no race, so no image.
  const image = typeof document === "undefined" ? null : await decode(text, box);
  loaded.set(key, { text, box, image, texture: null });
}

/**
 * Load every file of these folders that is not loaded yet. Throws, naming the files that failed;
 * a second call fetches only those.
 * @param {string[]} folders such as "cars/toy"
 * @param {(key: string) => Promise<string> | string} [read] the unit tests read from the disk
 */
export async function loadArt(folders, read = fetchArt) {
  const keys = folders.flatMap((f) => ART_FILES[f].map((name) => `${f}/${name}.svg`));
  const results = await Promise.allSettled(
    keys.map((key) => {
      if (loaded.has(key)) return Promise.resolve();
      let now = loading.get(key);
      if (!now) {
        now = load(key, read).finally(() => loading.delete(key));
        loading.set(key, now);
      }
      return now;
    }),
  );
  const failed = keys.filter((_, i) => results[i].status === "rejected");
  if (failed.length > 0) throw new Error(failed.join(", "));
}

/** Is every file of this folder loaded? @param {string} folder */
export const isArtLoaded = (folder) =>
  ART_FILES[folder]?.every((name) => loaded.has(`${folder}/${name}.svg`)) === true;

/**
 * Load art the game can play without (a theme): false when it cannot be, and a later call tries
 * again.
 * @param {string[]} folders
 */
export const tryLoadArt = (folders) =>
  loadArt(folders).then(
    () => true,
    () => false,
  );

/** The theme of a look, loaded if it can be. @param {import("../game/cars.js").Look} look */
export const loadLookArt = (look) => tryLoadArt([`cars/${makeCar(look).art}`]);

/**
 * The car as it can be drawn now: itself, or today's car in its colours while its theme's files are
 * not there.
 * @param {import("../game/cars.js").Car} car
 * @returns {import("../game/cars.js").Car}
 */
export function drawableCar(car) {
  if (isArtLoaded(`cars/${car.art}`)) return car;
  const colours = { ...car.look };
  delete colours.style;
  return { ...car, art: TOY_CAR.art, look: colours };
}

/** @param {string} folder @param {string} name */
function art(folder, name) {
  const found = loaded.get(`${folder}/${name}.svg`);
  if (!found) throw new Error(`${folder}/${name}.svg is not loaded`);
  return found;
}

/** A file's text. @param {string} folder @param {string} name */
export const artSvg = (folder, name) => art(folder, name).text;

/** A file's view box, in tiles: x, y, width, height. @param {string} folder @param {string} name */
export const artBox = (folder, name) => art(folder, name).box;

/** The race's texture of a file. @param {string} folder @param {string} name */
export function artTexture(folder, name) {
  const found = art(folder, name);
  // Made on first use: most races use a few of the files, and a large texture is slow to draw.
  found.texture ??= rasterise(/** @type {HTMLImageElement} */ (found.image));
  return found.texture;
}

/**
 * A file as part of a picture: its root placed at its view box, in tiles, and recoloured where a
 * colour is given (its white takes it).
 * @param {string} folder @param {string} name @param {number} [colour]
 */
export function artNested(folder, name, colour) {
  const { text, box } = art(folder, name);
  const [x, y, width, height] = box;
  const root = `<svg x="${x}" y="${y}" width="${width}" height="${height}" viewBox="${box.join(" ")}">`;
  const nested = text.replace(/<svg\b[^>]*>/, root);
  return colour === undefined
    ? nested
    : nested.replaceAll('"#ffffff"', `"#${colour.toString(16).padStart(6, "0")}"`);
}

/**
 * The line file a start or finish piece carries, or none for any other.
 * @param {import("../game/track.js").TileType} type
 */
export const lineFile = (type) =>
  type === "start"
    ? "line-start"
    : type === "finish" || type === "startFinish"
      ? "line-finish"
      : type === "wideStartFinish"
        ? "line-wide"
        : null;
