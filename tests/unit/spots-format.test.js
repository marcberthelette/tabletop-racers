// Spec 30-01: a track keeps placed items and options.
import assert from "node:assert/strict";
import test from "node:test";
import { writeCode } from "../../src/game/code.js";
import {
  MAX_LAYERS,
  isSurfaced,
  readLayers,
  readTrackId,
  sentAs,
  surfacesOf,
  trackId,
  withId,
  writeLayers,
} from "../../src/game/layers.js";
import { readLink } from "../../src/game/link.js";
import { MAX_SPOTS, SPOT_TYPES } from "../../src/game/spots.js";
import { checkTrack, readTrack, writeTrack } from "../../src/game/track.js";
import { SHORT_LOOP } from "../old-tracks.js";

/** @typedef {import("../../src/game/track.js").Track} Track */

const CODE = /** @type {string} */ (writeCode(SHORT_LOOP, "laps"));
const check = checkTrack(SHORT_LOOP, "laps");
assert.ok(check.ok);
const FIRST = check.path[0];
/** Three spots, already in their saved order: by row, then column. */
const SPOTS = /** @type {const} */ ([
  { type: "cup", x: 0, y: 0 },
  { type: "honey-s", x: 3.5, y: 2 },
  { type: "juice-l", x: 1, y: 6.5 },
]);
/** @type {Track} */
const OPEN = { ...SHORT_LOOP, open: true, boosts: true, spots: [...SPOTS] };
/** Offsets of the spots, in half tiles from the start cell's centre. @param {Track} track */
const offsets = (track) => {
  const found = checkTrack(track, "laps");
  assert.ok(found.ok);
  const [first] = found.path;
  return (track.spots ?? []).map((s) => [s.type, s.x - first.x - 0.5, s.y - first.y - 0.5]);
};
const bad = { ok: false, reason: "bad" };
const newer = { ok: false, reason: "newer" };
const read = (/** @type {string} */ text) => readLayers(SHORT_LOOP, "laps", text);
const B = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
/** A spot's three characters. */
const spot = (/** @type {number} */ type, /** @type {number} */ dx, /** @type {number} */ dy) =>
  B[type] + B[dx + 32] + B[dy + 32];

test("the spot types keep their order, each a kind with circles or a box", () => {
  assert.deepEqual(
    SPOT_TYPES.map((t) => t.type),
    [
      "honey-s",
      "honey-m",
      "honey-l",
      "milk-s",
      "milk-m",
      "milk-l",
      "juice-s",
      "juice-m",
      "juice-l",
      "crumbs-s",
      "crumbs-l",
      "cereal-s",
      "cereal-l",
      "cup",
      "mug",
      "bowl",
      "plate",
      "box-across",
      "box-down",
      "flatbox-up",
      "flatbox-right",
      "flatbox-down",
      "flatbox-left",
    ],
  );
  const width = (/** @type {string} */ type) => {
    const { circles = [] } = /** @type {typeof SPOT_TYPES[number]} */ (
      SPOT_TYPES.find((t) => t.type === type)
    );
    return (
      Math.max(...circles.map(([x, , r]) => x + r)) - Math.min(...circles.map(([x, , r]) => x - r))
    );
  };
  const across = { "honey-s": 1, "honey-m": 1.5, "honey-l": 2, "milk-s": 1, "milk-m": 1.5 };
  const more = { "milk-l": 2, "juice-s": 1.5, "juice-m": 2, "juice-l": 2.5, "crumbs-s": 0.5 };
  for (const [type, size] of Object.entries({ ...across, ...more, "crumbs-l": 0.8, cup: 1.1 })) {
    assert.ok(Math.abs(width(type) - size) < 1e-9, `${type}: ${width(type)}`);
  }
  for (const t of SPOT_TYPES) assert.equal(t.type.startsWith(t.kind), true, t.type);
  assert.equal(MAX_SPOTS, 40);
});

test("round trip: the options and spots are the same relative to the start", () => {
  const id = trackId(OPEN, "laps");
  assert.ok(id?.startsWith(`${CODE}.O1D.P1`), String(id));
  const got = readTrackId(/** @type {string} */ (id));
  assert.ok(got.ok);
  assert.equal(got.track.open, true);
  assert.equal(got.track.boosts, true);
  assert.deepEqual(offsets(got.track), offsets(OPEN));
  assert.equal(trackId(got.track, "laps"), id);
  const layers = writeLayers(OPEN, "laps");
  assert.equal(layers, surfacesOf(/** @type {string} */ (id)));
  assert.equal(isSurfaced(/** @type {string} */ (id)), true);
  assert.deepEqual(sentAs(/** @type {string} */ (id)), { code: CODE, surfaces: layers });
  assert.equal(withId({ code: CODE, surfaces: layers }).code, id);
  const link = readLink(`#t=${CODE}.${layers}`);
  assert.ok(link?.ok);
  assert.equal(link.track.spots?.length, 3);
});

test("the saved text: offsets in half tiles from the start cell, sorted by row then column", () => {
  const track = { ...SHORT_LOOP, spots: [...SPOTS].reverse() };
  const want = SPOTS.map((s) =>
    spot(
      SPOT_TYPES.findIndex((t) => t.type === s.type),
      (s.x - FIRST.x - 0.5) * 2,
      (s.y - FIRST.y - 0.5) * 2,
    ),
  ).join("");
  assert.equal(writeLayers(track, "laps"), `P1${want}`);
  assert.equal(writeLayers({ ...SHORT_LOOP, open: true }, "laps"), "O1B");
  assert.equal(writeLayers({ ...SHORT_LOOP, boosts: true }, "laps"), "O1C");
});

test("plain unchanged: nothing new gives the code, and options off are left out", () => {
  const off = { ...SHORT_LOOP, open: false, boosts: false, spots: [] };
  assert.equal(trackId(off, "laps"), CODE);
  const got = read("");
  assert.ok(got.ok);
  assert.deepEqual(Object.keys(got.track).sort(), ["cols", "rows", "tiles"]);
  // The text alone says what the track has.
  const cleared = readLayers(OPEN, "laps", "");
  assert.ok(cleared.ok);
  assert.deepEqual(Object.keys(cleared.track).sort(), ["cols", "rows", "tiles"]);
});

test("a boost pad alone has the same id as before", () => {
  const found = checkTrack(SHORT_LOOP, "laps");
  assert.ok(found.ok);
  const boost = {
    ...SHORT_LOOP,
    tiles: SHORT_LOOP.tiles.map((t) =>
      t === found.path[2] ? { ...t, item: /** @type {const} */ ("boost") } : t,
    ),
  };
  assert.equal(trackId(boost, "laps"), `${CODE}.S1AI`);
});

test("tracks that differ in an option or a spot differ in id", () => {
  const ids = [
    SHORT_LOOP,
    { ...SHORT_LOOP, open: true },
    { ...SHORT_LOOP, boosts: true },
    { ...SHORT_LOOP, spots: [SPOTS[0]] },
    { ...SHORT_LOOP, spots: [{ ...SPOTS[0], x: 0.5 }] },
    { ...SHORT_LOOP, spots: [{ ...SPOTS[0], type: /** @type {const} */ ("milk-s") }] },
  ].map((t) => trackId(t, "laps"));
  assert.equal(new Set(ids).size, ids.length);
});

test("retired: an old value is refused, after bad and newer, with the track without it", () => {
  for (let value = 1; value <= 7; value++) {
    const got = readTrackId(`${CODE}.S1A${B[value]}`);
    assert.ok(!got.ok && got.reason === "retired", String(value));
  }
  const boost = readTrackId(`${CODE}.S1AI`);
  assert.ok(boost.ok);
  const got = read(`W1g.S1BI.O1D.P1${spot(0, 0, 0)}`);
  assert.ok(!got.ok && got.reason === "retired");
  assert.ok(got.track);
  assert.equal(got.track.open, true);
  assert.equal(got.track.spots?.length, 1);
  assert.equal(got.track.tiles.filter((t) => t.item === "boost").length, 1);
  assert.equal(got.track.tiles.filter((t) => t.item && t.item !== "boost").length, 0);
  assert.deepEqual(read("S1B.O1A"), bad);
  assert.deepEqual(read("S1B.O1Q"), newer);
  assert.deepEqual(read("S1BJ"), newer);
});

test("one spelling: order, repeats, too many and out of range are bad", () => {
  const two = [spot(0, 0, 0), spot(0, 1, 0)];
  assert.equal(read(`P1${two.join("")}`).ok, true);
  assert.deepEqual(read(`P1${two[1]}${two[0]}`), bad);
  assert.deepEqual(read(`P1${spot(0, 0, 1)}${spot(0, 0, 0)}`), bad);
  assert.deepEqual(read(`P1${two[0]}${spot(1, 0, 0)}`), bad);
  const many = (/** @type {number} */ n) =>
    Array.from({ length: n }, (_, i) => spot(0, i % 20, Math.floor(i / 20))).join("");
  assert.equal(read(`P1${many(40)}`).ok, true);
  assert.deepEqual(read(`P1${many(41)}`), bad);
  for (const [dx, dy] of [
    [24, 0],
    [-24, 0],
    [0, 16],
    [0, -16],
  ]) {
    assert.deepEqual(read(`P1${spot(0, dx, dy)}`), bad, `${dx},${dy}`);
  }
  assert.equal(read(`P1${spot(13, 23, 15)}`).ok, true);
  assert.equal(read(`P1${spot(18, 0, 0)}`).ok, true);
  assert.deepEqual(read(`P1${spot(23, 0, 0)}`), newer);
  assert.deepEqual(read(`P1${spot(0, 0, 0)}A`), bad);
  assert.deepEqual(read("O1BB"), bad);
  assert.deepEqual(read(`P1${two[0]}.O1B`), bad);
  assert.deepEqual(read("O1B.S1AI"), bad);
  assert.deepEqual(read("O1B.W1g"), bad);
  assert.deepEqual(read("O2B"), newer);
  assert.deepEqual(read("O1B.".repeat(100)), bad);
});

test("the longest layers string fits, and its surfaces are 400 characters", () => {
  assert.equal(MAX_LAYERS, 498);
});

test("writing drops unknown, off-grid-step and repeated spots, and keeps the first 40", () => {
  const many = Array.from({ length: 45 }, (_, i) => ({
    type: /** @type {const} */ ("cup"),
    x: i % 9,
    y: Math.floor(i / 9),
  }));
  const messy = /** @type {Track} */ (
    /** @type {unknown} */ ({
      ...SHORT_LOOP,
      spots: [
        { type: "glue", x: 1, y: 1 },
        { type: "cup", x: 1.25, y: 1 },
        { type: "cup", x: 2, y: 0 },
        ...many,
      ],
      open: "yes",
    })
  );
  const got = readTrack(writeTrack(messy));
  assert.ok(got.ok);
  assert.equal(got.track.spots?.length, 40);
  assert.equal(got.track.open, undefined);
  assert.equal(new Set(got.track.spots?.map((s) => `${s.x},${s.y}`)).size, 40);
  const layers = writeLayers(messy, "laps");
  assert.equal(layers?.length, 2 + 40 * 3);
  // Too far from the start to be written.
  assert.equal(writeLayers({ ...SHORT_LOOP, spots: [{ type: "cup", x: 40, y: 0 }] }, "laps"), "");
});

test("saved tracks keep options and spots, and say when an old item was taken off", () => {
  const got = readTrack(writeTrack(OPEN));
  assert.ok(got.ok);
  assert.deepEqual(got.track, { ...got.track, open: true, boosts: true, spots: [...SPOTS] });
  assert.equal(got.retired, undefined);
  const data = JSON.parse(writeTrack(SHORT_LOOP));
  data.tiles[2].item = "honey";
  const old = readTrack(JSON.stringify(data));
  assert.ok(old.ok);
  assert.equal(old.retired, true);
  assert.ok(old.track.tiles.every((t) => !t.item));
});
