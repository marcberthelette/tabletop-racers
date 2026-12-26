// Spec 32-04: a jump's picture, keeping its tracks and what the game says on the lobby socket.
import assert from "node:assert/strict";
import test from "node:test";
import { sameTiles } from "../../src/game/builder.js";
import { createObjects } from "../../src/game/objects.js";
import { TOY_CAR } from "../../src/game/cars.js";
import { placeProps } from "../../src/game/props.js";
import { BREAKFAST } from "../../src/game/worlds.js";
import { jumpShapes } from "../../src/render/items.js";
import { tileSvg, trackSvg } from "../../src/render/tiles.js";
import { createTracks } from "../../src/storage.js";
import { BARE_GAP_LAP, GAP_ROAD_LAP } from "../jumps.js";

/** @typedef {import("../../src/game/track.js").Tile} Tile */

/** @param {number} rotation @returns {Tile} */
const jump = (rotation) =>
  /** @type {Tile} */ ({ x: 2, y: 1, type: "jump", rotation: /** @type {0} */ (rotation) });
/** The points of a shape. */
const points = (/** @type {any} */ s) => s.points ?? [{ x: s.x, y: s.y }];

test("the picture draws the two ramps and nothing in the gap, upright and level", () => {
  for (const rotation of [0, 90]) {
    const shapes = jumpShapes(jump(rotation), BREAKFAST);
    const along = rotation === 0 ? "y" : "x";
    const start = rotation === 0 ? 1 : 2;
    for (const shape of shapes) {
      const at = points(shape).map((/** @type {any} */ p) => p[along] - start);
      const low = at.every((/** @type {number} */ a) => a <= 1.01);
      const high = at.every((/** @type {number} */ a) => a >= 1.99);
      assert.ok(low || high, `${rotation}: ${at}`);
    }
    // Two chevrons on each ramp.
    assert.equal(shapes.filter((s) => s.kind === "line" && s.points.length === 3).length, 4);
  }
});

test("the tile picture is 1 by 3 and a track picture draws the road in the gap", () => {
  assert.match(tileSvg("jump", BREAKFAST), /viewBox="0 0 1 3"/);
  assert.match(trackSvg(GAP_ROAD_LAP, BREAKFAST), /class="jump"/);
  assert.match(trackSvg({ ...GAP_ROAD_LAP, open: true }, BREAKFAST), /class="jump"/);
});

test("an open table's cereal follows the ramps and leaves the gap and its road clear", () => {
  const inGap = (/** @type {{ x: number, y: number }} */ p, /** @type {number} */ x) =>
    p.x > x && p.x < x + 1 && p.y > 2 && p.y < 3;
  const bare = createObjects({ ...BARE_GAP_LAP, open: true }, "laps", TOY_CAR).objects();
  assert.ok(bare.some((p) => p.x > 3 && p.x < 4 && p.y < 2));
  assert.ok(!bare.some((p) => inGap(p, 3)));
  // The road that crosses the gap (row 2) is passable: nothing within its lane there.
  const crossed = createObjects({ ...GAP_ROAD_LAP, open: true }, "laps", TOY_CAR).objects();
  assert.ok(!crossed.some((p) => p.x > 1.9 && p.x < 3.1 && Math.abs(p.y - 2.5) < 0.2));
});

test("no prop lies in a gap", () => {
  for (let n = 0; n < 40; n++) {
    const track = { ...BARE_GAP_LAP, cols: 5, rows: 5 + (n % 4) };
    for (const prop of placeProps(track, BREAKFAST)) {
      assert.ok(!(Math.floor(prop.x) === 3 && Math.floor(prop.y) === 2), String(n));
    }
  }
});

test("a jump track is saved as entry version 7 and reads back", () => {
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
  for (const track of [GAP_ROAD_LAP, { ...BARE_GAP_LAP, open: true }]) {
    items.clear();
    assert.ok(tab().save({ name: "Sticky Toast", mode: "laps", track }).ok);
    const saved = [...items.entries()].find(([k]) => k.includes(":track:"));
    assert.equal(JSON.parse(saved?.[1] ?? "{}").version, 7);
    const { tracks, newer } = tab().list();
    assert.equal(newer, 0);
    assert.ok(sameTiles(tracks[0].track, track));
  }
});
