// What every art file must be (spec 35-01): plain shapes only, so a file is safe to put into the
// page's own SVG and a theme cannot bring code or outside links with it.
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { loadArt } from "../src/render/art.js";

const ELEMENTS = new Set(["svg", "g", "rect", "circle", "ellipse", "path", "polygon"]);
const ATTRIBUTES = new Set(
  (
    "xmlns viewBox width height x y rx ry cx cy r d points transform fill fill-opacity " +
    "stroke stroke-opacity stroke-width stroke-linecap stroke-linejoin stroke-dasharray opacity"
  ).split(" "),
);

/** The folder of an art folder such as "cars/toy". @param {string} folder */
export const artDir = (folder) => new URL(`../src/assets/${folder}/`, import.meta.url);
/** @param {string} folder */
export const artNames = (folder) => readdirSync(artDir(folder)).sort();
/** @param {string} folder @param {string} name */
export const artText = (folder, name) => readFileSync(new URL(name, artDir(folder)), "utf8");
/** @param {string} folder @param {string} name */
export const artSize = (folder, name) => statSync(new URL(name, artDir(folder))).size;

/** Each element of a file and its attributes, in order. @param {string} text */
export const elements = (text) =>
  [...text.matchAll(/<([a-zA-Z][\w:-]*)((?:\s+[\w:-]+="[^"]*")*)\s*\/?>/g)].map((m) => ({
    name: m[1],
    attributes: Object.fromEntries(
      [...m[2].matchAll(/([\w:-]+)="([^"]*)"/g)].map((a) => [a[1], a[2]]),
    ),
  }));

const ONLY_ELEMENTS = /^(?:\s|<[a-zA-Z][\w-]*(?:\s+[\w:-]+="[^"<>]*")*\s*\/?>|<\/[\w-]+>)*$/;

/** Throws, naming the file, unless it holds plain shapes only. @param {string} text @param {string} name */
export function assertPlain(text, name) {
  // The whole file is elements and closing tags: no text, comment or other markup between them.
  assert.match(text, ONLY_ELEMENTS, `${name} holds something that is not an element`);
  for (const { name: element, attributes } of elements(text)) {
    assert.ok(ELEMENTS.has(element), `${name} holds a <${element}>`);
    for (const [key, value] of Object.entries(attributes)) {
      assert.ok(ATTRIBUTES.has(key), `${name} holds the attribute ${key}`);
      assert.ok(!/url\(|&/.test(value), `${name} links outside itself in ${key}`);
    }
  }
}

/** A file's view box and size. @param {string} text */
export function frame(text) {
  const { viewBox, width, height } = elements(text)[0].attributes;
  return { viewBox, width: Number(width), height: Number(height) };
}

/** The colours a file fills its shapes with, in order. @param {string} folder @param {string} name */
export const artFills = (folder, name) =>
  elements(artText(folder, `${name}.svg`)).flatMap(({ attributes: { fill } }) =>
    fill && fill !== "none" ? [Number.parseInt(fill.slice(1), 16)] : [],
  );

// The breakfast track's colours, read from its straight piece: edges under the road.
const STRAIGHT = artFills("worlds/breakfast", "piece-straight");
export const ROAD = /** @type {number} */ (STRAIGHT.at(-1));

/** Load art as the game does, from the disk: the unit tests draw pictures of it. @param {...string} folders */
export const loadTestArt = (...folders) =>
  loadArt(folders, (key) => readFileSync(new URL(`../src/assets/${key}`, import.meta.url), "utf8"));
