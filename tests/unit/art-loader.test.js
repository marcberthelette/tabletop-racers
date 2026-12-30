import assert from "node:assert/strict";
import { test } from "node:test";
import { TOY_CAR } from "../../src/game/cars.js";
import { ART_FILES, artNested, artSvg, loadArt } from "../../src/render/art.js";
import { artNames, artSize, artText, elements } from "../art.js";

const read = (/** @type {string} */ key) =>
  artText(key.slice(0, key.lastIndexOf("/")), key.slice(key.lastIndexOf("/") + 1));

test("each art folder holds the files the loader lists, within 300 KB", () => {
  for (const [folder, names] of Object.entries(ART_FILES)) {
    assert.deepEqual(artNames(folder), names.map((n) => `${n}.svg`).sort(), folder);
    const total = artNames(folder).reduce((sum, name) => sum + artSize(folder, name), 0);
    assert.ok(total <= 300 * 1024, `${folder}: ${total}`);
  }
});

test("a file that fails is named, and a second load fetches only that one", async () => {
  /** @type {string[]} */
  const asked = [];
  const folder = `cars/${TOY_CAR.art}`;
  const failing = (/** @type {string} */ key) => {
    if (key.endsWith("top.svg")) throw new Error("no network");
    return read(key);
  };
  await assert.rejects(loadArt([folder], failing), /^Error: cars\/toy\/top\.svg$/);
  assert.throws(() => artSvg(folder, "top"), /not loaded/);
  await loadArt([folder], (key) => (asked.push(key), read(key)));
  assert.deepEqual(asked, ["cars/toy/top.svg"]);
  assert.match(artSvg(folder, "top"), /<svg/);
});

test("in a picture a file sits at its view box, and its white takes the colour", () => {
  const nested = artNested("cars/toy", "body", 0x2a9d44);
  assert.match(nested, /^<svg x="-0.14" y="-0.18" width="0.28" height="0.36" viewBox=/);
  assert.match(nested, /fill="#2a9d44"/);
  assert.ok(!nested.includes("#ffffff"));
});

test("the car's lamp positions are where its art paints them", () => {
  const { lamps } = TOY_CAR;
  const painted = elements(artText("cars/toy", "top.svg"))
    .filter((e) => Number(e.attributes.width) === lamps.w)
    .map(({ attributes: a }) => [
      +(Number(a.x) + lamps.w / 2).toFixed(4),
      +(Number(a.y) + lamps.h / 2).toFixed(4),
    ]);
  assert.deepEqual(painted, [...lamps.front, ...lamps.rear]);
});
