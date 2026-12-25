import assert from "node:assert/strict";
import test from "node:test";
import { writeCode } from "../../src/game/code.js";
import { MAX_LAYERS, onlyRemoves, readLayers, writeLayers } from "../../src/game/layers.js";
import { checkTrack, readTrack, writeTrack } from "../../src/game/track.js";
import { A_TO_B, SHORT_LOOP, TRACKS } from "../../src/game/tracks.js";

/** @typedef {import("../../src/game/track.js").Track} Track */

/** The track with the tiles at these places of its race order removed as waypoints. */
const without = (
  /** @type {Track} */ track,
  /** @type {number[]} */ places,
  /** @type {"laps" | "aToB"} */ mode = "laps",
) => {
  const check = checkTrack(track, mode);
  assert.ok(check.ok);
  const gone = new Set(places.map((i) => check.path[i]));
  return { ...track, tiles: track.tiles.map((t) => (gone.has(t) ? { ...t, skip: true } : t)) };
};
const skipped = (/** @type {Track} */ track) =>
  track.tiles.filter((t) => t.skip).map((t) => `${t.x},${t.y}`);
const read = (/** @type {string} */ text, track = SHORT_LOOP) => readLayers(track, "laps", text);
const length = () => {
  const check = checkTrack(SHORT_LOOP, "laps");
  assert.ok(check.ok);
  return check.path.length;
};

test("nothing removed is an empty string, and the code is unchanged", () => {
  for (const t of TRACKS) assert.equal(writeLayers(t.track, t.mode), "", t.name);
  assert.equal(writeCode(without(SHORT_LOOP, [2]), "laps"), writeCode(SHORT_LOOP, "laps"));
});

test("two removed tiles read back onto the same layout", () => {
  const cut = without(SHORT_LOOP, [2, 5]);
  const text = writeLayers(cut, "laps");
  assert.equal(text, "W1S");
  const back = read(String(text));
  assert.ok(back.ok);
  assert.deepEqual(skipped(back.track).sort(), skipped(cut).sort());
  // What the track already had is replaced, not added to.
  const again = readLayers(cut, "laps", "");
  assert.ok(again.ok);
  assert.deepEqual(skipped(again.track), []);
});

test("locked tiles stay waypoints, and a lap keeps one besides the line", () => {
  // Every tile but the line, and a bit past the end.
  const all = Array.from({ length: length() - 1 }, (_, i) => i + 1);
  assert.equal(writeLayers(without(SHORT_LOOP, all), "laps"), "");
  assert.equal(writeLayers(without(SHORT_LOOP, [0]), "laps"), "");
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  const bits = (/** @type {number} */ count) => {
    let out = "";
    for (let i = 0; i < count; i += 6) {
      let n = 0;
      for (let k = 0; k < 6; k++) if (i + k < count) n |= 1 << (5 - k);
      out += chars[n];
    }
    return out;
  };
  assert.deepEqual(read(`W1${bits(length() - 1)}`), { ok: false, reason: "bad" });
  assert.deepEqual(read(`W1${bits(length())}`), { ok: false, reason: "bad" });
  // A to B: every tile between start and finish may go, the finish never.
  const run = checkTrack(A_TO_B, "aToB");
  assert.ok(run.ok);
  const between = run.path.slice(1, -1).map((_, i) => i + 1);
  const bare = writeLayers(without(A_TO_B, between, "aToB"), "aToB");
  assert.ok(bare);
  assert.ok(readLayers(A_TO_B, "aToB", bare).ok);
  assert.deepEqual(readLayers(A_TO_B, "aToB", `W1${bits(run.path.length - 1)}`), {
    ok: false,
    reason: "bad",
  });
});

test("one set of layers has one spelling; anything else is bad", () => {
  for (const text of [
    "W1",
    "W1A",
    "W1SA",
    "W1S.W1S",
    "W1S.",
    ".",
    "W1 S",
    "W1!",
    "WS",
    "1WS",
    `W1${"A".repeat(30)}B`,
  ]) {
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

test("only removes: every removed waypoint of before is still removed after", () => {
  const one = String(writeLayers(without(SHORT_LOOP, [2]), "laps"));
  const two = String(writeLayers(without(SHORT_LOOP, [2, 5]), "laps"));
  const check = (/** @type {string} */ a, /** @type {string} */ b) =>
    onlyRemoves(SHORT_LOOP, "laps", a, b);
  assert.equal(check(one, two), true);
  assert.equal(check(two, one), false);
  assert.equal(check("", one), true);
  assert.equal(check(one, one), true);
  assert.equal(check("bad", one), false);
  assert.equal(check(one, "O1AB"), false);
});

test("the longest layers string fits, and a saved track keeps skip", () => {
  // Full "W1", "S1", "O1" and "P1" sections with their dots (spec 30-01).
  assert.equal(MAX_LAYERS, 243);
  const cut = without(SHORT_LOOP, [2]);
  const back = readTrack(writeTrack(cut));
  assert.ok(back.ok);
  assert.deepEqual(skipped(back.track), skipped(cut));
  const odd = JSON.parse(writeTrack(cut));
  odd.tiles[0].skip = "yes";
  const read2 = readTrack(JSON.stringify(odd));
  assert.ok(read2.ok);
  assert.equal("skip" in read2.track.tiles[0], false);
});
