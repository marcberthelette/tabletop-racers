// Spec 30-04: what the spots, the open table and the random boost look like.
import assert from "node:assert/strict";
import test from "node:test";
import { shownAlpha } from "../../src/game/pickups.js";
import { placeProps } from "../../src/game/props.js";
import { SPOT_TYPES } from "../../src/game/spots.js";
import { SHORT_LOOP } from "../../src/game/tracks.js";
import { BREAKFAST } from "../../src/game/worlds.js";
import { css, spotSvg, spotsSvg, trackSvg } from "../../src/render/tiles.js";
import { ROAD, artText, loadTestArt } from "../art.js";

await loadTestArt("worlds/breakfast");

/** @typedef {import("../../src/game/spots.js").Spot} Spot */

const count = (/** @type {string} */ text, /** @type {string} */ part) =>
  text.split(part).length - 1;
const view = (/** @type {string} */ svg) =>
  String(/viewBox="([^"]+)"/.exec(svg)?.[1])
    .split(" ")
    .map(Number);

test("each kind looks different", () => {
  const looks = ["honey-s", "milk-s"].map((type) =>
    artText("worlds/breakfast", `spill-${type}.svg`),
  );
  assert.equal(new Set(looks).size, 2);
});

test("spotSvg is a whole picture of one spot, cropped to its circles", () => {
  for (const { type, circles, box } of SPOT_TYPES.filter((t) => !t.retired)) {
    const svg = spotSvg(type, BREAKFAST);
    assert.ok(svg.startsWith("<svg") && svg.endsWith("</svg>"), type);
    const [x, y, w, h] = view(svg);
    if (box) {
      // A box's picture is cropped to its shape (spec 39-03).
      for (const [at, size, side] of [
        [x, w, box[0]],
        [y, h, box[1]],
      ]) {
        assert.ok(Math.abs(at + side / 2) < 1e-3 && Math.abs(size - side) < 1e-3, type);
      }
    }
    for (const [dx, dy, r] of circles ?? []) {
      assert.ok(dx - r >= x - 1e-3 && dx + r <= x + w + 1e-3, type);
      assert.ok(dy - r >= y - 1e-3 && dy + r <= y + h + 1e-3, type);
    }
  }
});

test("spotsSvg: one layer over the table, spills, heaps and cups, none on the start", () => {
  const spots = /** @type {Spot[]} */ ([
    { type: "honey-s", x: 1, y: 1 },
    { type: "cup", x: 3, y: 1 },
    { type: "cereal-s", x: 5, y: 5 },
  ]);
  const track = { ...SHORT_LOOP, spots };
  const svg = spotsSvg(track, BREAKFAST);
  assert.deepEqual(view(svg), [0, 0, track.cols, track.rows]);
  assert.equal(count(svg, 'class="item-honey"'), 1);
  assert.equal(count(svg, 'class="item-cup"'), 1);
  assert.equal(count(svg, 'class="item-cereal"'), 5);
  const line = SHORT_LOOP.tiles.find((t) => t.type === "startFinish");
  assert.ok(line);
  const on = spotsSvg(
    { ...SHORT_LOOP, spots: [{ type: "cup", x: line.x + 0.5, y: line.y + 0.5 }] },
    BREAKFAST,
  );
  assert.equal(count(on, "item-cup"), 0);
});

test("picture: the card shows the spots, and its crop widens to them, not past the table", () => {
  const plain = view(trackSvg(SHORT_LOOP, BREAKFAST));
  const near = trackSvg({ ...SHORT_LOOP, spots: [{ type: "milk-l", x: 0, y: 0 }] }, BREAKFAST);
  assert.ok(near.includes('class="item-milk"'));
  const [x, y, w, h] = view(near);
  assert.deepEqual([x, y], [0, 0]);
  assert.ok(w >= plain[2] && h >= plain[3]);
  assert.ok(x + w <= SHORT_LOOP.cols && y + h <= SHORT_LOOP.rows);
});

test("picture: an open track has no road, only the line and the course in small dots", () => {
  const road = `fill="${css(ROAD)}"`;
  assert.ok(trackSvg(SHORT_LOOP, BREAKFAST).includes(road));
  const open = trackSvg({ ...SHORT_LOOP, open: true }, BREAKFAST);
  assert.ok(!open.includes(road));
  assert.ok(open.includes("stroke-dasharray"));
  assert.ok(open.includes('class="start-line"'));
  assert.ok(!open.includes("item-cereal"), "no border loop is drawn one by one");
  assert.ok(open.length < 6000, `${open.length}`);
});

test("no flat decoration on a track with spots or an open table", () => {
  assert.ok(placeProps(SHORT_LOOP, BREAKFAST).length > 0);
  assert.deepEqual(placeProps({ ...SHORT_LOOP, open: true }, BREAKFAST), []);
  assert.deepEqual(
    placeProps({ ...SHORT_LOOP, spots: [{ type: "cup", x: 1, y: 1 }] }, BREAKFAST),
    [],
  );
});

test("the random boost blinks every 10 steps; with reduced motion it fades instead", () => {
  // The first boost is there from step 300 and blinks from 570.
  assert.equal(shownAlpha(400, false), 1);
  assert.equal(shownAlpha(400, true), 1);
  const blink = Array.from({ length: 40 }, (_, i) => shownAlpha(570 + i, false));
  assert.deepEqual([blink[0], blink[10], blink[20], blink[30]], [1, 0.15, 1, 0.15]);
  assert.equal(new Set(blink.slice(0, 10)).size, 1);
  const fade = Array.from({ length: 90 }, (_, i) => shownAlpha(570 + i, true));
  assert.ok(fade.every((a, i) => i === 0 || a < fade[i - 1]));
  assert.ok(fade[89] > 0 && fade[0] <= 1);
});
