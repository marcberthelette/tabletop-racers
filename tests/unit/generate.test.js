// Spec 25-06: a random lap of a chosen length, on skinny road, wide road or both.
import assert from "node:assert/strict";
import test from "node:test";
import { emptyTrack, sameTiles } from "../../src/game/builder.js";
import { generateLap, roadLength } from "../../src/game/generate.js";
import { footprint, isStartFinish, isWide } from "../../src/game/pieces.js";
import { TABLES, checkTrack } from "../../src/game/track.js";
import { SHORT_LOOP } from "../../src/game/tracks.js";

const SEEDS = Array.from({ length: 1000 }, (_, i) => i + 1);
const BANDS = /** @type {const} */ ({ small: [14, 21], medium: [22, 29], long: [30, 40] });
const LENGTHS = /** @type {const} */ (["small", "medium", "long"]);
const ROADS = /** @type {const} */ (["skinny", "wide", "both"]);
const CHOICES = LENGTHS.flatMap((length) => ROADS.map((road) => ({ length, road })));
const SKINNY = ["straight", "curve", "startFinish"];
const WIDE = ["wideStraight", "wideCurve", "wideStartFinish"];
const JOINERS = ["widen", "outerTurn", "innerTurn"];

/** Every choice's 1,000 tracks, made once and timed. */
// Each choice is warmed up first: what is timed is a track, not the engine compiling the code.
for (const choice of CHOICES) {
  for (const seed of SEEDS.slice(0, 20)) generateLap(seed + 5000, emptyTrack(), choice);
}
const started = process.hrtime.bigint();
let slowest = 0;
/** How long one track takes, in milliseconds. */
const timed = (/** @type {() => unknown} */ make) => {
  const before = process.hrtime.bigint();
  make();
  return Number(process.hrtime.bigint() - before) / 1e6;
};
const MADE = CHOICES.map((choice) => ({
  ...choice,
  tracks: SEEDS.map((seed) => {
    let track = emptyTrack();
    const make = () => void (track = generateLap(seed, emptyTrack(), choice));
    let ms = timed(make);
    // A pause of the machine is not the track's time: a slow one is timed again.
    for (let again = 0; again < 3 && ms >= 50; again++) ms = Math.min(ms, timed(make));
    slowest = Math.max(slowest, ms);
    return track;
  }),
}));
const MS = Number(process.hrtime.bigint() - started) / 1e6;

/** @param {import("../../src/game/track.js").Track} track */
const path = (track) => {
  const check = checkTrack(track, "laps");
  assert.ok(check.ok, JSON.stringify(track.tiles));
  return check.path;
};
const text = (/** @type {import("../../src/game/track.js").Track} */ t) =>
  JSON.stringify([...t.tiles].sort((a, b) => a.y - b.y || a.x - b.x));

/** The road that is wide: the wide pieces and the joining ones. */
const wideRoad = (/** @type {import("../../src/game/track.js").Track} */ t) =>
  roadLength({ ...t, tiles: t.tiles.filter((x) => isWide(x.type)) });

test("road length is the middle of the road", () => {
  const one = (/** @type {import("../../src/game/track.js").TileType} */ type) =>
    roadLength({ cols: 12, rows: 8, tiles: [{ x: 0, y: 0, type, rotation: 0 }] });
  assert.ok(Math.abs(one("straight") - 1) < 0.01);
  assert.ok(Math.abs(one("curve") - Math.PI / 4) < 0.01);
  assert.ok(Math.abs(one("wideCurve") - Math.PI / 2) < 0.01);
});

test("always valid: every choice, seeds 1 to 1,000", () => {
  for (const { length, road, tracks } of MADE) {
    const [low, high] = BANDS[length];
    tracks.forEach((track, i) => {
      const where = `${length} ${road} seed ${i + 1}`;
      assert.equal(track.cols, TABLES.medium[0], where);
      assert.equal(track.rows, TABLES.medium[1], where);
      assert.equal(path(track).length, track.tiles.length, `${where}: every piece on the loop`);
      assert.equal(track.tiles.filter((t) => isStartFinish(t.type)).length, 1, where);
      const long = roadLength(track);
      assert.ok(long >= low && long <= high, `${where}: ${long} cells of road`);
      const cells = track.tiles.flatMap(footprint);
      const xs = cells.map((c) => c.x);
      const ys = cells.map((c) => c.y);
      assert.ok(Math.max(...xs) - Math.min(...xs) >= 5, `${where}: 6 columns`);
      assert.ok(Math.max(...ys) - Math.min(...ys) >= 3, `${where}: 4 rows`);
      assert.ok(Math.min(...xs) >= 0 && Math.max(...xs) < TABLES.medium[0], where);
      assert.ok(Math.min(...ys) >= 0 && Math.max(...ys) < TABLES.medium[1], where);
      for (const tile of track.tiles) {
        if (tile.type === "wideStraight" || isStartFinish(tile.type)) {
          assert.ok(tile.rotation === 0 || tile.rotation === 90, `${where}: ${tile.type}`);
        }
      }
    });
  }
});

test("skinny: the narrow pieces only, at least one in four a curve", () => {
  for (const { road, tracks } of MADE) {
    if (road !== "skinny") continue;
    for (const track of tracks) {
      assert.ok(track.tiles.every((t) => SKINNY.includes(t.type)));
      const curves = track.tiles.filter((t) => t.type === "curve").length;
      assert.ok(curves * 4 >= track.tiles.length);
    }
  }
});

test("wide: the wide pieces only", () => {
  for (const { road, tracks } of MADE) {
    if (road !== "wide") continue;
    for (const track of tracks) assert.ok(track.tiles.every((t) => WIDE.includes(t.type)));
  }
});

test("both: one or two wide stretches making 20% to 60% of the road", () => {
  const counts = new Set();
  for (const { length, road, tracks } of MADE) {
    if (road !== "both") continue;
    tracks.forEach((track, i) => {
      const where = `${length} seed ${i + 1}`;
      const share = wideRoad(track) / roadLength(track);
      assert.ok(share >= 0.2 && share <= 0.6, `${where}: ${share} wide`);
      const list = path(track);
      const wide = list.map((t) => isWide(t.type));
      const stretches = wide.filter((w, j) => w && !wide.at(j - 1)).length;
      assert.ok(stretches === 1 || stretches === 2, `${where}: ${stretches} stretches`);
      counts.add(stretches);
      list.forEach((t, j) => {
        // A stretch runs from one joining piece to the other.
        const edge = wide[j] && (!wide.at(j - 1) || !wide[(j + 1) % list.length]);
        assert.equal(JOINERS.includes(t.type), edge, `${where}: ${t.type}`);
      });
    });
  }
  assert.deepEqual([...counts].sort(), [1, 2]);
});

test("every joining piece appears, flipped and not", () => {
  for (const { length, road, tracks } of MADE) {
    if (road !== "both") continue;
    const seen = new Set(tracks.flatMap((t) => t.tiles.map((x) => `${x.type} ${x.flip === true}`)));
    for (const type of JOINERS) {
      for (const flip of [true, false]) assert.ok(seen.has(`${type} ${flip}`), `${length} ${type}`);
    }
  }
});

test("the start is in the middle of the longest straight run, never a joining piece", () => {
  for (const { length, road, tracks } of MADE) {
    for (const [i, track] of tracks.slice(0, 200).entries()) {
      const where = `${length} ${road} seed ${i + 1}`;
      const list = path(track);
      const kind = (/** @type {typeof list[number]} */ t) =>
        t.type === "straight" || t.type === "startFinish"
          ? "narrow"
          : t.type === "wideStraight" || t.type === "wideStartFinish"
            ? "wide"
            : "";
      // Runs of straights of one width, round the loop from a piece that starts no run.
      const from = list.findIndex((t, j) => !kind(t) || kind(t) !== kind(list.at(j - 1) ?? t));
      /** @type {number[][]} */
      const runs = [];
      let last = "";
      for (let n = 0; n < list.length; n++) {
        const j = (from + n) % list.length;
        const k = kind(list[j]);
        if (k && k === last) runs[runs.length - 1].push(j);
        else if (k) runs.push([j]);
        last = k;
      }
      const longest = Math.max(...runs.map((r) => r.length));
      const mine = /** @type {number[]} */ (runs.find((r) => r.includes(0)));
      assert.ok(mine, `${where}: the start is on a straight run`);
      assert.equal(mine.length, longest, `${where}: on the longest run`);
      const middle = [Math.floor((longest - 1) / 2), Math.floor(longest / 2)];
      assert.ok(middle.includes(mine.indexOf(0)), `${where}: in the middle`);
    }
  }
});

test("left out, the choices are medium and both", () => {
  assert.deepEqual(
    generateLap(5, emptyTrack()),
    generateLap(5, emptyTrack(), { length: "medium", road: "both" }),
  );
});

test("same seed, same choices, same track", () => {
  for (const seed of [1, 42, 99999, 4294967295]) {
    for (const choice of CHOICES) {
      assert.deepEqual(
        generateLap(seed, emptyTrack(), choice),
        generateLap(seed, emptyTrack(), choice),
      );
    }
  }
});

test("variety: of 100 seeds 90 differ on skinny and both, and 20 on wide", () => {
  for (const { length, road, tracks } of MADE) {
    const seen = new Set(tracks.slice(0, 100).map(text)).size;
    assert.ok(seen >= (road === "wide" ? 20 : 90), `${length} ${road}: ${seen} different`);
  }
});

test("a tap never gives back the tiles on the grid", () => {
  for (const choice of CHOICES) {
    const same = generateLap(7, emptyTrack(), choice);
    const again = generateLap(7, same, choice);
    assert.ok(!sameTiles(same, again));
    assert.ok(checkTrack(again, "laps").ok);
    assert.deepEqual(again, generateLap(7, same, choice));
  }
  const onTable = { ...emptyTrack(), tiles: SHORT_LOOP.tiles };
  assert.ok(!sameTiles(generateLap(3, onTable), onTable));
});

test("speed: under 50 ms a track, 9,000 tracks under 20 seconds", () => {
  assert.ok(slowest < 50, `${slowest} ms at worst`);
  assert.ok(MS < 20_000, `${MS} ms`);
});
