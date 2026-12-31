// The art themes: each must be able to take the place of today's art.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { STYLES, isThemed } from "../../src/game/cars.js";
import { writeCode } from "../../src/game/code.js";
import { SPOT_TYPES } from "../../src/game/spots.js";
import { checkTrack } from "../../src/game/track.js";
import { BREAKFAST, THEMES, themedWorld } from "../../src/game/worlds.js";
import { artFills, artNames, artSize, artText, assertPlain, elements, frame } from "../art.js";

const WORLD = "worlds/breakfast";
const CAR = "cars/toy";
/** Each theme's road colour, as its pieces paint it. */
const ROADS = {
  cartoon: 0x4b4f66,
  clay: 0x57506a,
  comic: 0x2c2f55,
  cyberpunk: 0x8388ad,
  pixel: 0x3c4152,
  realistic: 0x34373c,
  retro: 0x4a2c1c,
  sketch: 0x5d5b66,
  watercolour: 0x55678a,
  wood: 0x6b4322,
};
const WORLD_THEMES = THEMES.map((t) => t.id).filter((id) => id !== "classic");
const info = (/** @type {string} */ theme) => ({
  road: ROADS[/** @type {keyof typeof ROADS} */ (theme)],
  colours: themedWorld(theme).colours,
});

const luminance = (/** @type {number} */ c) => {
  const [r, g, b] = [c >> 16, (c >> 8) & 0xff, c & 0xff].map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (/** @type {number} */ a, /** @type {number} */ b) => {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
};

const LOOSE = /^spill-(honey|milk)-/;

/** The files of a folder keep today's frame and rules. */
function check(
  /** @type {string} */ folder,
  /** @type {string} */ name,
  /** @type {string} */ like,
  /** @type {number} */ limit,
) {
  const text = artText(folder, name);
  const label = `${folder}/${name}`;
  assertPlain(text, label);
  assert.ok(artSize(folder, name) <= limit, `${label}: ${artSize(folder, name)}`);
  // Classic's honey and milk have a wider frame than the themes' (spec 38-03).
  if (!LOOSE.test(name)) assert.equal(frame(text).viewBox, frame(like).viewBox, label);
}

test("each world theme has today's files, sizes, frames and plain shapes", () => {
  for (const theme of WORLD_THEMES) {
    const folder = `worlds/${theme}`;
    const names = artNames(folder).filter((n) => n.endsWith(".svg"));
    assert.deepEqual(names, artNames(WORLD), theme);
    for (const name of names) {
      const limit = name.startsWith("piece-") ? 10 * 1024 : 20 * 1024;
      check(folder, name, artText(WORLD, name), limit);
    }
    const total = names.reduce((sum, name) => sum + artSize(folder, name), 0);
    assert.ok(total <= 300 * 1024, `${theme}: ${total}`);
  }
});

test("a world theme keeps where the road joins and where a spill lies", () => {
  for (const theme of WORLD_THEMES) {
    const folder = `worlds/${theme}`;
    const { road } = info(theme);
    for (const name of artNames(WORLD)) {
      if (name.startsWith("spill-") && !LOOSE.test(name)) {
        const outline = (/** @type {string} */ f) => elements(artText(f, name))[1].attributes.d;
        assert.equal(outline(folder), outline(WORLD), `${theme}/${name}`);
      }
      if (!name.startsWith("piece-") || name === "piece-jump.svg") continue;
      /** The road's rectangles, which carry it past the piece's sides. */
      const rects = (/** @type {string} */ f, /** @type {number} */ colour) =>
        elements(artText(f, name))
          .filter((e) => e.name === "rect")
          .filter((e) => Number.parseInt(e.attributes.fill.slice(1), 16) === colour)
          .map(({ attributes: a }) => [a.x, a.y, a.width, a.height].join(" "));
      const today = artFills(WORLD, "piece-straight").at(-1) ?? 0;
      assert.deepEqual(rects(folder, road), rects(WORLD, today), `${theme}/${name}`);
    }
  }
});

test("a world theme reads clearly: road on table, rim on floor, the floor's two colours", () => {
  for (const theme of WORLD_THEMES) {
    const folder = `worlds/${theme}`;
    const { road, colours } = info(theme);
    const [rim] = artFills(folder, "table-rim");
    const [floor] = artFills(folder, "floor");
    assert.equal(artFills(folder, "table")[0], colours.table, theme);
    assert.ok(contrast(road, colours.table) >= 3, `${theme}: road on table`);
    assert.ok(contrast(rim, floor) >= 3, `${theme}: rim on floor`);
    assert.ok(contrast(floor, colours.floor) >= 3, `${theme}: floor`);
  }
});

test("each car style has the car's files, with one livery for its patterns", () => {
  const today = artNames(CAR).filter((n) => !n.startsWith("pattern-"));
  for (const { id: style } of STYLES.filter((s) => isThemed(s.id))) {
    const folder = `cars/${style}`;
    const names = artNames(folder).filter((n) => n.endsWith(".svg"));
    assert.deepEqual(names, [...today, "livery.svg"].sort(), style);
    for (const name of names) {
      const like = artText(CAR, name === "livery.svg" ? "body.svg" : name);
      check(folder, name, like, 24 * 1024);
    }
    // What takes a colour is white wherever it draws.
    for (const name of ["body.svg", "livery.svg", "silhouette.svg"]) {
      for (const { attributes } of elements(artText(folder, name)).slice(1)) {
        assert.ok(["#ffffff", "none"].includes(attributes.fill), `${style}/${name}`);
        assert.ok([undefined, "#ffffff"].includes(attributes.stroke), `${style}/${name}`);
      }
    }
  }
});

test("each world theme has a track of its own that the game can race and share", () => {
  const codes = new Set();
  for (const theme of WORLD_THEMES) {
    const layout = JSON.parse(
      readFileSync(new URL(`../../themes/worlds/${theme}/layout.json`, import.meta.url), "utf8"),
    );
    const check = checkTrack(layout, layout.mode);
    assert.ok(check.ok, `${theme}: ${JSON.stringify(check)}`);
    codes.add(writeCode(layout, layout.mode));
    for (const { type, x, y } of layout.spots) {
      assert.ok(
        SPOT_TYPES.some((t) => t.type === type),
        `${theme}: ${type}`,
      );
      assert.ok(x >= 0 && y >= 0 && x <= layout.cols && y <= layout.rows, `${theme}: ${type}`);
    }
  }
  assert.ok(!codes.has(null));
  assert.equal(codes.size, WORLD_THEMES.length, "no two tracks alike");
});

test("there is one art folder per track theme, and a theme changes no rule of the table", () => {
  const folders = readdirSync(new URL("../../src/assets/worlds/", import.meta.url));
  assert.deepEqual(folders.filter((f) => f !== "breakfast").sort(), [...WORLD_THEMES].sort());
  assert.equal(themedWorld("classic"), BREAKFAST);
  assert.equal(themedWorld("gold"), BREAKFAST);
  assert.equal(themedWorld("toString"), BREAKFAST);
  for (const id of WORLD_THEMES) {
    const world = themedWorld(id);
    assert.equal(world.art, id);
    for (const key of /** @type {const} */ (["surface", "spills", "props", "track"])) {
      assert.equal(world[key], BREAKFAST[key], `${id}: ${key}`);
    }
  }
});
