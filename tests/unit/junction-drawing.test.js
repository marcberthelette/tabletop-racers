// Spec 32-12: a junction's picture and keeping its tracks.
import assert from "node:assert/strict";
import test from "node:test";
import { sameTiles } from "../../src/game/builder.js";
import { TOY_CAR } from "../../src/game/cars.js";
import { createObjects } from "../../src/game/objects.js";
import { edges } from "../../src/game/track.js";
import { BREAKFAST } from "../../src/game/worlds.js";
import { css, tileSvg, trackSvg } from "../../src/render/tiles.js";
import { createTracks } from "../../src/storage.js";
import { SPLIT_LAP } from "../junctions.js";

const ROADS = "M.5 0V1M.5 1A.5 .5 0 0 1 1 .5";

test("the picture is one cell, both roads over both edges, mirrored when flipped", () => {
  const svg = tileSvg("junction", BREAKFAST);
  assert.match(svg, /viewBox="0 0 1 1"/);
  const paths = [...svg.matchAll(/<path d="([^"]+)"[^>]*stroke="(#\w+)"/g)];
  assert.deepEqual(
    paths.map((m) => m[2]),
    [css(BREAKFAST.colours.edge), css(BREAKFAST.colours.road)],
  );
  for (const [, d] of paths) assert.equal(d, ROADS);
  assert.ok(!svg.includes(css(BREAKFAST.colours.line)), "no line and no arrow");
  assert.doesNotMatch(svg, /scale\(-1 1\)/);
  assert.match(tileSvg("junction", BREAKFAST, true), /scale\(-1 1\)/);
});

test("a flipped junction's side road leaves on the other side", () => {
  const tile = {
    x: 0,
    y: 0,
    type: /** @type {const} */ ("junction"),
    rotation: /** @type {const} */ (0),
  };
  assert.deepEqual([...edges(tile)].sort(), [0, 1, 2]);
  assert.deepEqual([...edges({ ...tile, flip: true })].sort(), [0, 2, 3]);
});

test("a track picture honours the flip", () => {
  const svg = trackSvg(SPLIT_LAP, BREAKFAST);
  assert.equal(svg.match(/scale\(-1 1\)/g)?.length, 1, "one flipped junction");
});

test("an open table's lining leaves both roads of a junction clear", () => {
  const things = createObjects({ ...SPLIT_LAP, open: true }, "laps", TOY_CAR).objects();
  // The split at 3,4: stem west, straight arm east, side arm south.
  const near = things.filter((p) => p.x >= 3 && p.x <= 4 && p.y >= 4 && p.y <= 5);
  assert.ok(near.length >= 2);
  for (const p of near) {
    const [u, v] = [p.x - 3, p.y - 4];
    const corner = Math.hypot(u, v - 1);
    assert.ok(!(v > 0.26 && v < 0.74), `${p.x},${p.y} is on the straight road`);
    assert.ok(!(corner > 0.26 && corner < 0.74), `${p.x},${p.y} is on the side road`);
  }
});

test("a junction track, finished or not, is saved as entry version 9 and reads back", () => {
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
  const unfinished = { ...SPLIT_LAP, tiles: SPLIT_LAP.tiles.slice(0, 8) };
  for (const track of [SPLIT_LAP, { ...SPLIT_LAP, open: true }, unfinished]) {
    items.clear();
    assert.ok(tab().save({ name: "Sticky Toast", mode: "laps", track }).ok);
    const saved = [...items.entries()].find(([k]) => k.includes(":track:"));
    assert.equal(JSON.parse(saved?.[1] ?? "{}").version, 9);
    const { tracks, newer } = tab().list();
    assert.equal(newer, 0);
    assert.ok(sameTiles(tracks[0].track, track));
  }
});
