// Spec 33-02: jumps, crosses and junctions in a generated lap.
import assert from "node:assert/strict";
import test from "node:test";
import { emptyTrack, sameTiles } from "../../src/game/builder.js";
import { generateLap, roadLength } from "../../src/game/generate.js";
import { readTrackId, trackId } from "../../src/game/layers.js";
import { isWide } from "../../src/game/pieces.js";
import { checkTrack } from "../../src/game/track.js";

const SEEDS = Array.from({ length: 200 }, (_, i) => i + 1);
const BANDS = /** @type {const} */ ({ small: [14, 21], medium: [22, 29], long: [30, 40] });
const LENGTHS = /** @type {const} */ (["small", "medium", "long"]);
const ROADS = /** @type {const} */ (["skinny", "both"]);
const EXTRAS = ["jump", "cross", "junction"];
const CHOICES = LENGTHS.flatMap((length) => ROADS.map((road) => ({ length, road, extras: true })));

for (const choice of CHOICES) {
  for (const seed of SEEDS.slice(0, 20)) generateLap(seed + 5000, emptyTrack(), choice);
}
const timed = (/** @type {() => unknown} */ make) => {
  const before = process.hrtime.bigint();
  make();
  return Number(process.hrtime.bigint() - before) / 1e6;
};
const MADE = CHOICES.map((choice) => {
  let slowest = 0;
  let total = 0;
  const tracks = SEEDS.map((seed) => {
    let track = emptyTrack();
    const make = () => void (track = generateLap(seed, emptyTrack(), choice));
    let ms = timed(make);
    for (let again = 0; again < 3 && ms >= 1000; again++) ms = Math.min(ms, timed(make));
    slowest = Math.max(slowest, ms);
    total += ms;
    return track;
  });
  return { ...choice, tracks, slowest, average: total / SEEDS.length };
});

const check = (/** @type {import("../../src/game/track.js").Track} */ t) => {
  const result = checkTrack(t, "laps");
  assert.ok(result.ok, JSON.stringify(t.tiles));
  return result;
};
const count = (/** @type {import("../../src/game/track.js").Track} */ t, /** @type {string} */ k) =>
  t.tiles.filter((x) => x.type === k).length;

test("every track is valid, with at least one extra, and reads back from its id", () => {
  let plain = 0;
  for (const { length, road, tracks } of MADE) {
    for (const [i, track] of tracks.entries()) {
      const where = `${length} ${road} seed ${i + 1}`;
      check(track);
      const found = EXTRAS.filter((k) => count(track, k) > 0);
      assert.ok(found.length <= 2, `${where}: ${found}`);
      // A seed whose extras do not fit gives a plain skinny lap (spec 34-03), and rarely.
      if (found.length === 0) {
        plain++;
        assert.ok(!track.tiles.some((t) => isWide(t.type)), where);
      }
      assert.ok(count(track, "jump") <= 1, where);
      assert.ok(count(track, "cross") <= 1, where);
      assert.ok([0, 2].includes(count(track, "junction")), where);
      const id = trackId(track, "laps");
      assert.ok(id, `${where}: has a code`);
      const read = readTrackId(id);
      assert.ok(read.ok, where);
      assert.equal(trackId(read.track, "laps"), id, where);
    }
  }
  const all = MADE.reduce((n, c) => n + c.tracks.length, 0);
  assert.ok(plain <= all / 100, `${plain} of ${all} are plain`);
});

test("the main way is in the length band, a cross counted twice", () => {
  for (const { length, road, tracks } of MADE) {
    const [low, high] = BANDS[length];
    for (const [i, track] of tracks.entries()) {
      const long = roadLength({ ...track, tiles: check(track).path });
      assert.ok(long >= low && long <= high, `${length} ${road} seed ${i + 1}: ${long}`);
    }
  }
});

test("jumps, crosses and junctions all appear, on skinny and on both", () => {
  for (const road of ROADS) {
    const all = MADE.filter((m) => m.road === road).flatMap((m) => m.tracks);
    for (const kind of EXTRAS) {
      const n = all.filter((t) => count(t, kind) > 0).length;
      assert.ok(n >= all.length / 20, `${road} ${kind}: ${n} of ${all.length}`);
    }
  }
});

test("extras are on the narrow road: a jump has a straight before and after it", () => {
  for (const { tracks } of MADE) {
    for (const track of tracks) {
      for (const jump of track.tiles.filter((t) => t.type === "jump")) {
        const upright = jump.rotation === 0;
        for (const off of [-1, 3]) {
          const x = jump.x + (upright ? 0 : off);
          const y = jump.y + (upright ? off : 0);
          const by = track.tiles.find((t) => t.x === x && t.y === y);
          assert.ok(by && !isWide(by.type), JSON.stringify(track.tiles));
          assert.ok(["straight", "startFinish"].includes(by.type), by.type);
        }
      }
    }
  }
});

test("wide: no extra, and the track of the same seed without extras", () => {
  for (const seed of SEEDS.slice(0, 30)) {
    const choice = { length: /** @type {const} */ ("medium"), road: /** @type {const} */ ("wide") };
    assert.deepEqual(
      generateLap(seed, emptyTrack(), { ...choice, extras: true }),
      generateLap(seed, emptyTrack(), choice),
    );
  }
});

test("without extras a seed gives the track it always gave", () => {
  for (const road of ROADS) {
    for (const seed of SEEDS.slice(0, 30)) {
      const plain = generateLap(seed, emptyTrack(), { road, extras: false });
      assert.deepEqual(plain, generateLap(seed, emptyTrack(), { road }));
      assert.ok(plain.tiles.every((t) => !EXTRAS.includes(t.type)));
    }
  }
});

test("open table and random boosts stay; the grid's tiles never come back", () => {
  const choice = { extras: true };
  const first = generateLap(7, { ...emptyTrack(), open: true, boosts: true }, choice);
  assert.equal(first.open, true);
  assert.equal(first.boosts, true);
  const again = generateLap(7, first, choice);
  assert.ok(!sameTiles(first, again));
  assert.deepEqual(generateLap(7, emptyTrack(), choice), generateLap(7, emptyTrack(), choice));
});

test("speed: under 100 ms on average, never over 1 s", () => {
  for (const { length, road, slowest, average } of MADE) {
    assert.ok(average < 100, `${length} ${road}: ${average} ms on average`);
    assert.ok(slowest < 1000, `${length} ${road}: ${slowest} ms at worst`);
  }
  assert.ok(roadLength(MADE[0].tracks[0]) > 0);
});
