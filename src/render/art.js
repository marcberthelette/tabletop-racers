// The art files (spec 35-02): fetched once, before anything is drawn. The pictures put a file's
// text inside their own SVG; the race draws the texture made from it here, once, when first used.
import { CanvasSource, Texture } from "pixi.js";

/** The files of each art folder under `src/assets/`, without `.svg`. */
export const ART_FILES = /** @type {Record<string, string[]>} */ ({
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
  "worlds/breakfast": [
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
    "prop-crumbs",
    "prop-juice",
    "prop-spoon",
    "spill-crumbs-l",
    "spill-crumbs-s",
    "spill-honey-l",
    "spill-honey-m",
    "spill-honey-s",
    "spill-juice-l",
    "spill-juice-m",
    "spill-juice-s",
    "spill-milk-l",
    "spill-milk-m",
    "spill-milk-s",
    "table",
    "table-rim",
    "table-shadow",
  ],
});
/** A texture's size: enough for the closest camera on a dense screen. */
export const PIXELS_PER_TILE = 512;
/** How long one file may take to arrive, in milliseconds, before it counts as failed. */
const FETCH_LIMIT = 15000;

/** How wide the sheet of all files is, in pixels, before a wider file widens it. */
const SHEET_WIDTH = 4096;

/** @typedef {[number, number, number, number]} Box a view box, in tiles */
/** @typedef {{ x: number, y: number, width: number, height: number }} Frame in pixels */
/** @typedef {{ text: string, box: Box, image: HTMLImageElement | null, frame: Frame | null,
 *   texture: Texture | null }} Art  frame: where the file lies in `image` */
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
 * One picture holding every file at the size of its texture, in rows, tallest first: a picture
 * takes as long to decode as a small one, so one for all of them keeps the start fast.
 * @param {{ key: string, text: string, box: Box }[]} files
 */
export function artSheet(files) {
  const sizes = files.map((file) => {
    const [width, height] = [file.box[2], file.box[3]].map((n) => Math.ceil(n * PIXELS_PER_TILE));
    return { ...file, width, height };
  });
  sizes.sort((a, b) => b.height - a.height);
  const sheetWidth = Math.max(SHEET_WIDTH, ...sizes.map((f) => f.width));
  /** @type {Map<string, Frame>} */
  const frames = new Map();
  let [x, y, row] = [0, 0, 0];
  const placed = sizes.map(({ key, text, width, height }) => {
    if (x + width > sheetWidth) [x, y, row] = [0, y + row, 0];
    frames.set(key, { x, y, width, height });
    const at = `x="${x}" y="${y}" width="${width}" height="${height}"`;
    // From the root on: nothing may stand before it inside another picture.
    const nested = text
      .slice(text.indexOf("<svg"))
      .replace(/<svg\b[^>]*>/, (root) =>
        root.replace(/ (x|y|width|height)="[^"]*"/g, "").replace("<svg", `<svg ${at}`),
      );
    x += width;
    row = Math.max(row, height);
    return nested;
  });
  const [width, height] = [sheetWidth, y + row];
  const root = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">`;
  return { svg: `${root}${placed.join("")}</svg>`, width, height, frames };
}

/** The sheet of these files as an image; fails when one of them is no picture. */
async function decode(/** @type {Parameters<typeof artSheet>[0]} */ files) {
  const { svg, frames } = artSheet(files);
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error("not a picture"));
      image.src = url;
    });
    return { image, frames };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Give each of these files its place in a decoded picture. A file that is no picture is forgotten,
 * so that a retry fetches it again; the others are kept.
 * @param {string[]} keys
 */
async function picture(keys) {
  const files = keys.map((key) => {
    const { text, box } = /** @type {Art} */ (loaded.get(key));
    return { key, text, box };
  });
  if (files.length === 0) return;
  try {
    const { image, frames } = await decode(files);
    for (const key of keys) {
      Object.assign(/** @type {Art} */ (loaded.get(key)), { image, frame: frames.get(key) });
    }
  } catch {
    // Which one: each alone.
    if (keys.length === 1) loaded.delete(keys[0]);
    else for (const key of keys) await picture([key]);
  }
}

/**
 * The race's texture of a file's place in the sheet, with mipmaps so a small drawing does not
 * shimmer.
 * @param {HTMLImageElement} image @param {Frame} frame
 */
function rasterise(image, { x, y, width, height }) {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [width, height];
  canvas.getContext("2d")?.drawImage(image, x, y, width, height, 0, 0, width, height);
  return new Texture({
    source: new CanvasSource({ resource: canvas, autoGenerateMipmaps: true }),
  });
}

/** @param {string} key @param {(key: string) => Promise<string> | string} read */
async function load(key, read) {
  const text = await read(key);
  const box = /** @type {Box} */ (/viewBox="([^"]*)"/.exec(text)?.[1].split(" ").map(Number));
  if (!box) throw new Error(`${key}: no view box`);
  loaded.set(key, { text, box, image: null, frame: null, texture: null });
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
  // With no page (the unit tests) there is no race, so no picture.
  if (typeof document !== "undefined") {
    await picture(keys.filter((key) => loaded.get(key)?.image === null));
  }
  const failed = keys.filter((key, i) => results[i].status === "rejected" || !loaded.has(key));
  if (failed.length > 0) throw new Error(failed.join(", "));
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
  found.texture ??= rasterise(
    /** @type {HTMLImageElement} */ (found.image),
    /** @type {Frame} */ (found.frame),
  );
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
