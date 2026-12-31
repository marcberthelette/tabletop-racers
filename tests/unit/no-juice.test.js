// Spec 38-05: there is no juice spill to see, drive through, place or generate, and a track keeps it.
import assert from "node:assert/strict";
import test from "node:test";
import { spotAt, tapSpot } from "../../src/game/builder.js";
import { createDrive, startPose, surfaceUnder } from "../../src/game/drive.js";
import { readTrackId, trackId } from "../../src/game/layers.js";
import { generateSpots } from "../../src/game/obstacles.js";
import { placeProps } from "../../src/game/props.js";
import { RULES_VERSION } from "../../src/game/rules.js";
import { MAX_SPOTS, SPOT_TYPES, isRetiredSpot } from "../../src/game/spots.js";
import { TOY_CAR } from "../../src/game/cars.js";
import { SHORT_LOOP, TRACKS } from "../../src/game/tracks.js";
import { BREAKFAST } from "../../src/game/worlds.js";
import { spillsOf } from "../../src/render/items.js";
import { trackSvg } from "../../src/render/tiles.js";
import { loadTestArt } from "../art.js";

/** @typedef {import("../../src/game/spots.js").Spot} Spot */

await loadTestArt("worlds/breakfast");

const LOOP = TRACKS[1].track;
/** A point off the road of no line piece. */
const FREE = { x: 0.5, y: 0.5 };
const juice = /** @type {Spot} */ ({ type: "juice-m", ...FREE });
const honey = /** @type {Spot} */ ({ type: "honey-s", x: 3, y: 0.5 });
const track = { ...LOOP, spots: [juice, honey] };

test("the three juice types are the retired ones, and keep their places", () => {
  assert.deepEqual(
    SPOT_TYPES.filter(isRetiredSpot).map((t) => t.type),
    ["juice-s", "juice-m", "juice-l"],
  );
  assert.equal(
    SPOT_TYPES.findIndex((t) => t.type === "juice-s"),
    6,
  );
  assert.equal(
    SPOT_TYPES.findIndex((t) => t.type === "crumbs-s"),
    9,
  );
});

test("gone: a car where the juice was drives as on a bare table", () => {
  assert.deepEqual(surfaceUnder(track, juice.x, juice.y), []);
  assert.deepEqual(surfaceUnder(track, honey.x, honey.y), ["honey"]);
  const drive = (/** @type {typeof LOOP} */ on) => {
    const d = createDrive({ track: on, car: TOY_CAR, start: startPose(on, "laps") });
    Object.assign(d.state, { x: juice.x, y: juice.y });
    for (let i = 0; i < 10; i++) d.step({ left: true, right: false, gas: true, brake: false });
    return d.state;
  };
  assert.deepEqual(drive(track), drive(LOOP));
});

test("gone: only the honey is drawn, and a picture's crop ignores juice", () => {
  assert.deepEqual(
    spillsOf(track).map((s) => s.item),
    ["honey"],
  );
  const picture = trackSvg(track, BREAKFAST);
  assert.ok(!picture.includes('class="item-juice"'));
  const view = (/** @type {string} */ svg) => /viewBox="([^"]+)"/.exec(svg)?.[1];
  assert.equal(
    view(trackSvg({ ...SHORT_LOOP, spots: [{ type: "juice-l", x: 0, y: 0 }] }, BREAKFAST)),
    view(trackSvg(SHORT_LOOP, BREAKFAST)),
  );
});

test("a track with only juice has its table decoration back", () => {
  assert.deepEqual(placeProps({ ...LOOP, spots: [juice] }, BREAKFAST), placeProps(LOOP, BREAKFAST));
  assert.ok(placeProps({ ...LOOP, spots: [juice] }, BREAKFAST).length > 0);
});

test("same track: juice stays in the track and its ID", () => {
  const id = /** @type {string} */ (trackId(track, "laps"));
  assert.notEqual(id, trackId({ ...LOOP, spots: [honey] }, "laps"));
  const read = readTrackId(id);
  assert.ok(read.ok);
  assert.deepEqual(
    read.track.spots?.map((s) => s.type),
    ["juice-m", "honey-s"],
  );
  assert.equal(trackId(read.track, "laps"), id);
});

test("builder: hidden juice cannot be tapped, and placing on its point removes it", () => {
  assert.equal(spotAt(track, juice.x, juice.y), undefined);
  const placed = tapSpot(track, "laps", "milk", juice.x, juice.y);
  assert.ok(placed.ok);
  assert.deepEqual(
    placed.track.spots?.map((s) => s.type),
    ["milk-s", "honey-s"],
  );
});

test("limit: at 40 spots the first hidden one gives way", () => {
  const others = Array.from({ length: MAX_SPOTS - 2 }, (_, i) => ({
    type: /** @type {const} */ ("crumbs-s"),
    x: (i % 8) + 1,
    y: Math.floor(i / 8) + 2,
  }));
  const later = /** @type {Spot} */ ({ type: "juice-s", x: 9, y: 9 });
  const full = { ...LOOP, spots: [juice, ...others, later] };
  const placed = tapSpot(full, "laps", "honey", 3, 0.5);
  assert.ok(placed.ok);
  assert.equal(placed.track.spots?.length, MAX_SPOTS);
  assert.deepEqual(
    placed.track.spots?.filter(isRetiredSpot).map((s) => s.type),
    ["juice-s"],
  );
});

test("generator: obstacles hold no juice", () => {
  for (let seed = 0; seed < 50; seed++) {
    const spots = generateSpots(seed, LOOP, "many").spots ?? [];
    assert.deepEqual(spots.filter(isRetiredSpot), [], `seed ${seed}`);
  }
});

test("old rules: the driving changed, so the rules version did", () => {
  assert.equal(RULES_VERSION, 3);
});
