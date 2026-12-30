import assert from "node:assert/strict";
import test from "node:test";
import { writeCode } from "../../src/game/code.js";
import {
  crossesGate,
  defaultGates,
  everyRouteGated,
  gateLine,
  gatesOf,
  withGates,
} from "../../src/game/gates.js";
import {
  joinLayers,
  onlyRemovesGates,
  readLayers,
  readTrackId,
  routeOf,
  trackId,
  writeLayers,
} from "../../src/game/layers.js";
import { checkTrack, readTrack, writeTrack } from "../../src/game/track.js";
import { A_TO_B, SHORT_LOOP, TRACKS } from "../../src/game/tracks.js";
import { EIGHT } from "../crosses.js";
import { SPLIT_LAP } from "../junctions.js";

/** @typedef {import("../../src/game/track.js").Track} Track */
/** @typedef {"laps" | "aToB"} Mode */

const road = (/** @type {Track} */ track, /** @type {Mode} */ mode = "laps") => {
  const check = checkTrack(track, mode);
  assert.ok(check.ok);
  return check;
};
/** The track with exactly these gates. */
const gated = (/** @type {Track} */ track, /** @type {number[]} */ places) =>
  withGates(track, road(track), places);
const layers = (/** @type {Track} */ track, /** @type {Mode} */ mode = "laps") =>
  /** @type {string} */ (writeLayers(track, mode));
const read = (/** @type {string} */ text, track = SHORT_LOOP) => readLayers(track, "laps", text);
const gatesAfter = (/** @type {string} */ text, track = SHORT_LOOP) => {
  const got = read(text, track);
  assert.ok(got.ok, text);
  return gatesOf(got.track, "laps");
};

test("default: every 4 pieces, none near the line, and nothing is written", () => {
  const n = road(SHORT_LOOP).path.length;
  assert.equal(n, 22);
  assert.deepEqual(gatesOf(SHORT_LOOP, "laps"), [4, 8, 12, 16]);
  assert.equal(layers(SHORT_LOOP), "");
  assert.equal(trackId(SHORT_LOOP, "laps"), writeCode(SHORT_LOOP, "laps"));
});

test("small: a lap with no fourth place has one gate in its middle", () => {
  const small = { ...road(SHORT_LOOP), path: road(SHORT_LOOP).path.slice(0, 6) };
  assert.deepEqual(defaultGates(small, "laps"), [3]);
});

test("every built-in track has gates on every route", () => {
  for (const t of TRACKS) {
    const mode = /** @type {Mode} */ (t.mode);
    const gates = gatesOf(t.track, mode);
    assert.ok(gates && everyRouteGated(t.track, mode, gates), t.name);
  }
});

test("round trip: custom gates come back on the same seams", () => {
  const custom = gated(SHORT_LOOP, [3, 9]);
  const text = layers(custom);
  assert.match(text, /^G1/);
  assert.deepEqual(gatesAfter(text), [3, 9]);
  const json = readTrack(writeTrack(custom));
  assert.ok(json.ok);
  assert.deepEqual(gatesOf(json.track, "laps"), [3, 9]);
  assert.equal(trackId(custom, "laps"), trackId(SHORT_LOOP, "laps"));
});

test("old waypoints: a W1 alone leaves the default gates", () => {
  assert.deepEqual(gatesAfter("W1g"), [4, 8, 12, 16]);
});

test("one spelling: the default, a route with no gate and a stray bit are refused", () => {
  // Places 4, 8, 12 and 16 are bits 3, 7, 11 and 15.
  assert.equal(read("G1ERE").ok, false);
  assert.equal(read("G1A").ok, false);
  assert.equal(read(`G1${"A".repeat(3)}_`).ok, false);
  assert.equal(readTrackId(`${writeCode(SHORT_LOOP, "laps")}.G1g`).ok, false);
});

test("only removes: a subset is one, an added seam and an older game are not", () => {
  const all = "";
  const one = layers(gated(SHORT_LOOP, [8]));
  const more = layers(gated(SHORT_LOOP, [4, 8, 9, 12, 16]));
  assert.ok(onlyRemovesGates(SHORT_LOOP, "laps", all, one));
  assert.ok(onlyRemovesGates(SHORT_LOOP, "laps", one, one));
  assert.equal(onlyRemovesGates(SHORT_LOOP, "laps", all, more), false);
  assert.equal(onlyRemovesGates(SHORT_LOOP, "laps", one, "W1g"), false);
  assert.equal(onlyRemovesGates(SHORT_LOOP, "laps", one, "junk"), false);
});

test("cross: a gate on the second pass only stays on that entry", () => {
  const check = road(EIGHT);
  const passes = check.path.flatMap((t, i) => (t.type === "cross" ? [i] : []));
  assert.equal(passes.length, 2);
  const custom = gated(EIGHT, [passes[1]]);
  const cross = custom.tiles.find((t) => t.type === "cross");
  assert.equal(cross?.gate, undefined);
  assert.equal(cross?.gateAgain, true);
  assert.deepEqual(gatesAfter(layers(custom), EIGHT), [passes[1]]);
});

test("with surfaces: gates, table and spots read together from layers and id", () => {
  const large = {
    ...gated(SHORT_LOOP, [3, 9]),
    cols: 16,
    rows: 10,
    spots: [{ type: /** @type {const} */ ("cup"), x: 5, y: 2 }],
    tiles: gated(SHORT_LOOP, [3, 9]).tiles.map((t, i) =>
      i === 1 ? { ...t, item: /** @type {const} */ ("boost") } : t,
    ),
  };
  const text = layers(large);
  const id = /** @type {string} */ (trackId(large, "laps"));
  const fromId = readTrackId(id);
  assert.ok(fromId.ok);
  const got = readLayers(fromId.track, "laps", joinLayers(routeOf(text), id));
  assert.ok(got.ok);
  assert.deepEqual(gatesOf(got.track, "laps"), [3, 9]);
  assert.equal(layers(got.track), text);
});

test("split road: each way has a gate by default, and a free way is refused", () => {
  const check = road(SPLIT_LAP);
  const [side] = check.sides;
  const gates = /** @type {number[]} */ (gatesOf(SPLIT_LAP, "laps"));
  assert.ok(gates.some((p) => p > side.split && p <= side.join));
  assert.ok(gates.some((p) => p >= check.path.length));
  // Only the main way of the split: the side way is free.
  assert.equal(everyRouteGated(SPLIT_LAP, "laps", [side.split + 1]), false);
  assert.equal(everyRouteGated(SPLIT_LAP, "laps", [side.split + 1, check.path.length]), true);
});

test("A to B: no gate right before the finish", () => {
  const n = road(A_TO_B, "aToB").path.length;
  assert.equal(gateLine(A_TO_B, "aToB", n - 1), null);
  assert.equal(gateLine(A_TO_B, "aToB", 0), null);
  assert.equal(everyRouteGated(A_TO_B, "aToB", []), false);
  const two = { ...road(A_TO_B, "aToB"), path: road(A_TO_B, "aToB").path.slice(0, 2) };
  assert.deepEqual(defaultGates(two, "aToB"), [1]);
});

test("crossing: forwards between the posts only", () => {
  // Short loop leaves its line westward: place 4 is entered from the east.
  const line = gateLine(SHORT_LOOP, "laps", 4);
  assert.ok(line);
  const { x, y, dx, dy, half } = line;
  assert.equal(half, 0.37);
  const at = (/** @type {number} */ along, /** @type {number} */ across = 0) => ({
    x: x + dx * along - dy * across,
    y: y + dy * along + dx * across,
  });
  assert.ok(crossesGate(line, at(-0.1), at(0.1)));
  assert.ok(crossesGate(line, at(-0.1), at(0)));
  assert.equal(crossesGate(line, at(0), at(0.1)), false);
  assert.equal(crossesGate(line, at(0.1), at(-0.1)), false);
  assert.equal(crossesGate(line, at(-0.1, 0.4), at(0.1, 0.4)), false);
  assert.ok(crossesGate(line, at(-0.1, 0.4), at(0.1, 0.4), 0.13));
  assert.equal(gateLine(SHORT_LOOP, "laps", 0), null);
});
