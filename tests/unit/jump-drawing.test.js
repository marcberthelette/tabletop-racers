// Spec 32-04: a jump's picture, keeping its tracks and what the game says on the lobby socket.
import assert from "node:assert/strict";
import test from "node:test";
import { sameTiles } from "../../src/game/builder.js";
import { createObjects } from "../../src/game/objects.js";
import { TOY_CAR } from "../../src/game/cars.js";
import { placeProps } from "../../src/game/props.js";
import { BREAKFAST } from "../../src/game/worlds.js";
import { css, tileSvg, trackSvg } from "../../src/render/tiles.js";
import { createTracks } from "../../src/storage.js";
import { artText, elements, loadTestArt } from "../art.js";
import { BARE_GAP_LAP, GAP_ROAD_LAP } from "../jumps.js";

await loadTestArt("worlds/breakfast");

/** The shapes of the jump's file, each with the box round its points; unturned, 1 by 3. */
const shapes = () =>
  elements(artText("worlds/breakfast", "piece-jump.svg"))
    .slice(1)
    .map(({ name, attributes: a }) => {
      const xy =
        name === "rect"
          ? [a.x, a.y, +a.x + +a.width, +a.y + +a.height].map(Number)
          : (a.d.match(/-?[\d.]+/g) ?? []).map(Number);
      const xs = xy.filter((_, i) => i % 2 === 0);
      const ys = xy.filter((_, i) => i % 2 === 1);
      return { name, attributes: a, xs, ys };
    });
const hex = (/** @type {number} */ c) => css(c);

test("the file draws the two ramps and nothing in the gap, with two chevrons on each", () => {
  const all = shapes();
  for (const { ys } of all) {
    assert.ok(ys.every((y) => y <= 1.011) || ys.every((y) => y >= 1.989), `${ys}`);
  }
  const chevrons = all.filter((s) => s.attributes.stroke === "#ffd400");
  assert.equal(chevrons.length, 4);
});

test("a ramp is drawn raised: it widens to the gap, with kerbs, posts and a shadow (#456)", () => {
  const { shadow } = BREAKFAST.colours;
  // The upper ramp: its road ends to the south, at the gap.
  const upper = shapes().filter((s) => s.ys.every((y) => y <= 1.011));
  const widest = (/** @type {number} */ from, /** @type {number} */ to) =>
    Math.max(
      ...upper
        .filter((s) => s.name === "path" && s.attributes.fill !== "none")
        .filter((s) => s.attributes.fill !== hex(shadow))
        .flatMap((s) => s.xs.filter((_, i) => s.ys[i] >= from && s.ys[i] <= to))
        .map((x) => Math.abs(x - 0.5)),
    );
  assert.ok(widest(0.6, 1) > widest(0, 0.1) + 0.05, "wider at the lip than where it starts");
  assert.ok(upper.filter((s) => s.attributes.fill === "#d7342c").length >= 6, "red kerbs");
  assert.ok(upper.some((s) => s.attributes.fill === hex(shadow) && +s.attributes.opacity >= 0.8));
  const posts = upper.filter(
    (s) => s.attributes.stroke && s.xs.length === 2 && s.xs[0] === s.xs[1],
  );
  assert.equal(posts.length, 3, "three posts under the lip");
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
