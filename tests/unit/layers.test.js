import assert from "node:assert/strict";
import test from "node:test";
import { MAX_LAYERS, readLayers, writeLayers } from "../../src/game/layers.js";
import { readTrack, writeTrack } from "../../src/game/track.js";
import { SHORT_LOOP, TRACKS } from "../../src/game/tracks.js";

/** @typedef {import("../../src/game/track.js").Track} Track */

const read = (/** @type {string} */ text, track = SHORT_LOOP) => readLayers(track, "laps", text);

test("a track with nothing on it and its default gates is an empty string", () => {
  for (const t of TRACKS) assert.equal(writeLayers(t.track, t.mode), "", t.name);
});

test("an older version's W1 is read for its spelling alone, and never written", () => {
  for (const text of ["W1S", "W1g", `W1${"_".repeat(20)}`]) {
    const back = read(text);
    assert.ok(back.ok, text);
    assert.equal(writeLayers(back.track, "laps"), "", text);
  }
});

test("one set of layers has one spelling; anything else is bad", () => {
  for (const text of ["W1", "W1A", "W1SA", "W1S.W1S", "W1S.", ".", "W1 S", "W1!", "WS", "1WS"]) {
    assert.deepEqual(read(text), { ok: false, reason: "bad" }, text);
  }
  assert.deepEqual(read(/** @type {any} */ (5)), { ok: false, reason: "bad" });
  assert.deepEqual(read("", { ...SHORT_LOOP, tiles: [] }), { ok: false, reason: "bad" });
  assert.equal(writeLayers({ ...SHORT_LOOP, tiles: [] }, "laps"), null);
});

test("an unknown kind or version is from a newer game", () => {
  for (const text of ["X1AB", "W2AB", "W1S.X1AB", `X1${"A".repeat(40)}`]) {
    assert.deepEqual(read(text), { ok: false, reason: "newer" }, text);
  }
  assert.deepEqual(read("X1AB.nonsense"), { ok: false, reason: "bad" });
});

test("the longest layers string fits, and a saved track drops an old skip", () => {
  // Full "W1", "G1", "S1", "O1" and "P1" sections with their dots (specs 30-01 and 36-01).
  assert.equal(MAX_LAYERS, 498);
  const odd = JSON.parse(writeTrack(SHORT_LOOP));
  odd.tiles[2].skip = true;
  const back = readTrack(JSON.stringify(odd));
  assert.ok(back.ok);
  assert.ok(!("skip" in back.track.tiles[2]));
});
