// Spec 27-01: surfaces and objects are part of a track's identity.
import assert from "node:assert/strict";
import test from "node:test";
import { writeCode } from "../../src/game/code.js";
import {
  onlyRemoves,
  readLayers,
  readTrackId,
  surfacesOf,
  trackId,
  waypointsOf,
  writeLayers,
} from "../../src/game/layers.js";
import { checkTrack, readTrack, writeTrack } from "../../src/game/track.js";
import { SHORT_LOOP, TRACKS } from "../../src/game/tracks.js";

/** @typedef {import("../../src/game/track.js").Track} Track */

const path = (/** @type {Track} */ track) => {
  const check = checkTrack(track, "laps");
  assert.ok(check.ok);
  return check.path;
};
/** The track with these items on places of its race order. */
const withItems = (/** @type {Track} */ track, /** @type {Record<number, "boost">} */ items) => {
  const list = path(track);
  return {
    ...track,
    tiles: track.tiles.map((t) => {
      const item = items[list.indexOf(t)];
      return item ? { ...t, item } : t;
    }),
  };
};
const items = (/** @type {Track} */ track) => path(track).map((t) => t.item ?? null);
const BOOST = withItems(SHORT_LOOP, { 2: "boost" });

test("plain unchanged: every built-in track's id is its code", () => {
  for (const t of TRACKS) {
    assert.equal(trackId(t.track, t.mode), writeCode(t.track, t.mode), t.name);
    assert.equal(writeLayers(t.track, t.mode), "", t.name);
  }
  assert.equal(trackId({ ...SHORT_LOOP, tiles: SHORT_LOOP.tiles.slice(1) }, "laps"), null);
});

test("two tracks: the ids differ and the codes are equal", () => {
  assert.notEqual(trackId(BOOST, "laps"), trackId(SHORT_LOOP, "laps"));
  assert.equal(writeCode(BOOST, "laps"), writeCode(SHORT_LOOP, "laps"));
  assert.equal(trackId(BOOST, "laps"), `${writeCode(SHORT_LOOP, "laps")}.S1AI`);
});

test("round trip: boost pads and a removed waypoint come back", () => {
  const list = path(SHORT_LOOP);
  const cut = withItems(
    {
      ...SHORT_LOOP,
      tiles: SHORT_LOOP.tiles.map((t) => (t === list[3] ? { ...t, skip: true } : t)),
    },
    { 1: "boost", 4: "boost" },
  );
  const id = trackId(cut, "laps");
  const layers = writeLayers(cut, "laps");
  assert.ok(id && layers);
  assert.equal(layers, `${waypointsOf(layers)}.${surfacesOf(layers)}`);
  assert.equal(surfacesOf(layers), "S1IAAI");
  assert.ok(waypointsOf(layers).startsWith("W1"));
  const read = readTrackId(id);
  assert.ok(read.ok && read.mode === "laps");
  assert.deepEqual(items(read.track), items(cut));
  const marked = readLayers(read.track, "laps", layers);
  assert.ok(marked.ok);
  assert.deepEqual(items(marked.track), items(cut));
  assert.equal(path(marked.track)[3].skip, true);
  assert.equal(trackId(marked.track, "laps"), id);
  // Text without surfaces clears them.
  const clean = readLayers(marked.track, "laps", waypointsOf(layers));
  assert.ok(clean.ok);
  assert.ok(clean.track.tiles.every((t) => !t.item));
});

test("saved tracks keep items, drop unknown ones and ignore one on the line", () => {
  const read = readTrack(writeTrack(BOOST));
  assert.ok(read.ok);
  assert.deepEqual(items(read.track), items(BOOST));
  const odd = JSON.parse(writeTrack(BOOST));
  for (const t of odd.tiles) t.item = t.type === "startFinish" ? "boost" : "glue";
  const clean = readTrack(JSON.stringify(odd));
  assert.ok(clean.ok);
  assert.ok(clean.track.tiles.every((t) => !t.item));
  const onLine = withItems(SHORT_LOOP, { 0: "boost" });
  assert.ok(!writeTrack(onLine).includes("boost"));
  assert.equal(writeLayers(onLine, "laps"), "");
  assert.equal(trackId(onLine, "laps"), trackId(SHORT_LOOP, "laps"));
});

test("refused: the line, a trailing clean piece, past the end, one spelling only", () => {
  const read = (/** @type {string} */ text) => readLayers(SHORT_LOOP, "laps", text);
  const bad = { ok: false, reason: "bad" };
  const newer = { ok: false, reason: "newer" };
  const long = path(SHORT_LOOP).length;
  assert.deepEqual(read("S1BA"), bad);
  assert.deepEqual(read(`S1${"A".repeat(long - 1)}B`), bad);
  assert.deepEqual(read("S1"), bad);
  assert.deepEqual(read("S1B.W1g"), bad);
  assert.deepEqual(read("S1B.S1B"), bad);
  assert.deepEqual(read("S1J"), newer);
  assert.deepEqual(read("S2B"), newer);
  const code = writeCode(SHORT_LOOP, "laps");
  for (const id of [
    `${code}.`,
    `${code}.W1g`,
    `${code}.W1g.S1B`,
    `${code}.S1BA`,
    "T1",
    "nonsense",
  ]) {
    assert.deepEqual(readTrackId(id), bad, id);
  }
  assert.deepEqual(readTrackId(`${code}.S1J`), newer);
  assert.deepEqual(readTrackId(`${code}.S2B`), newer);
  assert.deepEqual(readTrackId("T9abcdefg"), newer);
  // An item on the start/finish: place 0 has no character, so only a tile past the end can say it.
  const aToB = TRACKS.find((t) => t.mode === "aToB");
  assert.ok(aToB);
  const check = checkTrack(aToB.track, "aToB");
  assert.ok(check.ok);
  const finish = `S1${"A".repeat(check.path.length - 2)}B`;
  assert.deepEqual(readLayers(aToB.track, "aToB", finish), bad);
});

test("only waypoints: different surfaces are never only removals", () => {
  const boost = writeLayers(BOOST, "laps") ?? "";
  assert.equal(onlyRemoves(SHORT_LOOP, "laps", "", boost), false);
  assert.equal(onlyRemoves(SHORT_LOOP, "laps", boost, ""), false);
  assert.equal(onlyRemoves(SHORT_LOOP, "laps", boost, boost), true);
  assert.equal(onlyRemoves(SHORT_LOOP, "laps", boost, `W1g.${boost}`), true);
});
