// The track picker's rules (spec 19-01).
import assert from "node:assert/strict";
import { test } from "node:test";
import { cardTitle, mineOrder } from "../../src/game/find.js";
import { BREAKFAST } from "../../src/game/worlds.js";
import { boxOf } from "../../src/game/code.js";
import { sizeOf } from "../../src/game/pieces.js";
import { LONG_LOOP, TRACKS } from "../../src/game/tracks.js";
import { trackSvg } from "../../src/render/tiles.js";
import { loadTestArt } from "../art.js";

await loadTestArt("worlds/breakfast");

test("a drawing has each tile in its place, turned as laid, cropped to the layout", () => {
  for (const { track } of TRACKS) {
    const svg = trackSvg(track, BREAKFAST);
    const box = boxOf(track);
    assert.ok(svg.includes(`viewBox="${box.x} ${box.y} ${box.cols} ${box.rows}"`));
    const placed = [
      ...svg.matchAll(/class="(?:piece|jump)"[^>]*translate\(([\d.]+) ([\d.]+)\) rotate\((\d+)\)/g),
    ];
    assert.deepEqual(
      placed.map((m) => m.slice(1).map(Number)),
      // Each about the middle of the cells it covers.
      track.tiles.map((t) => {
        const { cols, rows } = sizeOf(t);
        return [t.x + cols / 2, t.y + rows / 2, t.rotation];
      }),
    );
  }
  assert.doesNotMatch(trackSvg(LONG_LOOP, BREAKFAST), /item-/);
});

test("an online card's title: the phone's own name, else the author's track", () => {
  const row = { author: "Zany Taco", builtIn: false };
  assert.equal(cardTitle(row, "My loop"), "My loop");
  assert.equal(cardTitle(row, ""), "Zany Taco's track");
  assert.equal(cardTitle({ author: null, builtIn: false }, ""), "former racer's track");
  assert.equal(cardTitle({ author: null, builtIn: true }, ""), "Tabletop Racers' track");
});

const saved = [
  { name: "b", code: "B", valid: true },
  { name: "a", code: null, valid: false },
  { name: "c", code: "C", valid: true },
  { name: "d", code: null, valid: false },
  { name: "e", code: "E", valid: true },
];
const names = (list) => list.map((t) => t.name).join("");

test("Mine is by name with unfinished tracks last", () => {
  assert.equal(names(mineOrder(saved, false, () => false)), "bcead");
});

test("the builder's order: unfinished, then unpublished, then published, each by name", () => {
  assert.equal(names(mineOrder(saved, true, (code) => code === "B")), "adceb");
});

test("a track with old items shows last under Mine, in the builder too (spec 30-08)", () => {
  const saved = [
    { name: "a", valid: false, code: null, retired: true },
    { name: "b", valid: false, code: null },
    { name: "c", valid: true, code: "C" },
  ];
  for (const builder of [false, true]) {
    const order = mineOrder(saved, builder, () => false).map((t) => t.name);
    assert.equal(order.at(-1), "a", String(builder));
  }
});
