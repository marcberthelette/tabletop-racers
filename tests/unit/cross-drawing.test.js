// Spec 32-08: a cross's picture and keeping its tracks.
import assert from "node:assert/strict";
import test from "node:test";
import { sameTiles } from "../../src/game/builder.js";
import { TOY_CAR } from "../../src/game/cars.js";
import { createObjects } from "../../src/game/objects.js";
import { BREAKFAST } from "../../src/game/worlds.js";
import { css, tileSvg, trackSvg } from "../../src/render/tiles.js";
import { createTracks } from "../../src/storage.js";
import { ROAD, artText, elements, loadTestArt } from "../art.js";
import { EIGHT } from "../crosses.js";

await loadTestArt("worlds/breakfast");

test("the picture is one cell of the cross's file, with no line", () => {
  const svg = tileSvg("cross", BREAKFAST);
  assert.match(svg, /^<svg viewBox="0 0 1 1"/);
  assert.match(svg, /data-file="piece-cross"/);
  assert.doesNotMatch(svg, /start-line/);
});

test("the cross's file draws both roads over both edges", () => {
  const fills = elements(artText("worlds/breakfast", "piece-cross.svg"))
    .filter((e) => e.name === "rect")
    .map((e) => e.attributes.fill);
  const [{ edge }, road] = [BREAKFAST.colours, ROAD];
  assert.ok(fills.lastIndexOf(css(edge)) < fills.indexOf(css(road)), "every edge under every road");
});

test("a track picture draws the cross on the table and not on an open one", () => {
  assert.match(trackSvg(EIGHT, BREAKFAST), /data-file="piece-cross"/);
  assert.doesNotMatch(trackSvg({ ...EIGHT, open: true }, BREAKFAST), /piece-cross/);
});

test("an open table's cereal marks the corners and leaves both roads clear", () => {
  const things = createObjects({ ...EIGHT, open: true }, "laps", TOY_CAR).objects();
  const near = things.filter((p) => p.x >= 3 && p.x <= 4 && p.y >= 3 && p.y <= 4);
  assert.ok(near.length >= 4);
  const onRoad = (/** @type {number} */ v) => v > 3.26 && v < 3.74;
  assert.ok(!near.some((p) => onRoad(p.x) || onRoad(p.y)));
  // The course dots of its picture stay off the roads as well.
  const d = /<path d="([^"]+)" fill="none"/.exec(trackSvg({ ...EIGHT, open: true }, BREAKFAST));
  const points = [...(d?.[1] ?? "").matchAll(/[ML]([\d.]+) ([\d.]+)/g)].map((m) => [+m[1], +m[2]]);
  const inCross = points.filter(([x, y]) => x > 3 && x < 4 && y > 3 && y < 4);
  assert.ok(inCross.length > 0);
  assert.ok(!inCross.some(([x, y]) => onRoad(x) || onRoad(y)));
});

test("a cross track is saved as entry version 8 and reads back", () => {
  /** @type {Map<string, string>} */
  const items = new Map();
  const store = {
    get length() {
      return items.size;
    },
    key: (/** @type {number} */ i) => [...items.keys()][i] ?? null,
    getItem: (/** @type {string} */ key) => items.get(key) ?? null,
    setItem: (/** @type {string} */ key, /** @type {string} */ value) => void items.set(key, value),
    removeItem: (/** @type {string} */ key) => void items.delete(key),
  };
  const tab = () =>
    createTracks(
      () => store,
      () => "w1",
    );
  const unfinished = { ...EIGHT, tiles: EIGHT.tiles.slice(0, 8) };
  for (const track of [EIGHT, { ...EIGHT, open: true }, unfinished]) {
    items.clear();
    assert.ok(tab().save({ name: "Sticky Toast", mode: "laps", track }).ok);
    const saved = [...items.entries()].find(([k]) => k.includes(":track:"));
    assert.equal(JSON.parse(saved?.[1] ?? "{}").version, 8);
    const { tracks, newer } = tab().list();
    assert.equal(newer, 0);
    assert.ok(sameTiles(tracks[0].track, track));
  }
});
