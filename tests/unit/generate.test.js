import assert from "node:assert/strict";
import test from "node:test";
import { emptyTrack, sameTiles } from "../../src/game/builder.js";
import { generateLap } from "../../src/game/generate.js";
import { MAX_COLS, MAX_ROWS, checkTrack } from "../../src/game/track.js";
import { SHORT_LOOP } from "../../src/game/tracks.js";

const SEEDS = Array.from({ length: 1000 }, (_, i) => i + 1);

test("always valid: seeds 1 to 1,000 give laps tracks of the right pieces, size and shape", () => {
  for (const seed of SEEDS) {
    const track = generateLap(seed, emptyTrack());
    const where = `seed ${seed}`;
    assert.equal(track.cols, MAX_COLS, where);
    assert.equal(track.rows, MAX_ROWS, where);
    const check = checkTrack(track, "laps");
    assert.ok(check.ok, where);
    assert.equal(check.path.length, track.tiles.length, `${where}: every tile is on the loop`);
    const n = track.tiles.length;
    assert.ok(n >= 16 && n <= 40, `${where}: ${n} tiles`);
    const types = track.tiles.map((t) => t.type);
    assert.ok(
      types.every((t) => ["straight", "curve", "startFinish"].includes(t)),
      where,
    );
    assert.equal(types.filter((t) => t === "startFinish").length, 1, where);
    assert.ok(types.filter((t) => t === "curve").length * 4 >= n, `${where}: a quarter curves`);
    const xs = track.tiles.map((t) => t.x);
    const ys = track.tiles.map((t) => t.y);
    assert.ok(Math.max(...xs) - Math.min(...xs) >= 5, `${where}: 6 columns wide`);
    assert.ok(Math.max(...ys) - Math.min(...ys) >= 3, `${where}: 4 rows tall`);
    assert.ok(Math.min(...xs) >= 0 && Math.max(...xs) < MAX_COLS, where);
    assert.ok(Math.min(...ys) >= 0 && Math.max(...ys) < MAX_ROWS, where);
  }
});

test("the start/finish is the middle of the longest straight run", () => {
  for (const seed of SEEDS.slice(0, 100)) {
    const check = checkTrack(generateLap(seed, emptyTrack()), "laps");
    assert.ok(check.ok);
    const path = check.path;
    const straight = path.map((t) => t.type !== "curve");
    // Runs of straights (the start/finish is one) round the loop, longest first.
    const runs = [];
    const first = straight.indexOf(false);
    for (let i = 0, run = []; i < path.length; i++) {
      const j = (first + 1 + i) % path.length;
      if (straight[j]) run.push(j);
      else {
        if (run.length) runs.push(run);
        run = [];
      }
      if (i === path.length - 1 && run.length) runs.push(run);
    }
    const longest = Math.max(...runs.map((r) => r.length));
    const mine = runs.find((r) => r.includes(0));
    assert.ok(mine, `seed ${seed}: the start is on a straight run`);
    assert.equal(mine.length, longest, `seed ${seed}: on the longest run`);
    // An even run has two middle tiles.
    const middle = [Math.floor((longest - 1) / 2), Math.floor(longest / 2)];
    assert.ok(middle.includes(mine.indexOf(0)), `seed ${seed}: in the middle`);
  }
});

test("same seed, same track", () => {
  for (const seed of [1, 42, 99999, 4294967295]) {
    assert.deepEqual(generateLap(seed, emptyTrack()), generateLap(seed, emptyTrack()));
  }
});

test("different seeds give different tracks: at least 90 of 100", () => {
  const seen = new Set();
  for (let seed = 1; seed <= 100; seed++) {
    const t = generateLap(seed, emptyTrack());
    seen.add(JSON.stringify([...t.tiles].sort((a, b) => a.y - b.y || a.x - b.x)));
  }
  assert.ok(seen.size >= 90, `${seen.size} different`);
});

test("a tap never gives back the tiles on the grid", () => {
  const same = generateLap(7, emptyTrack());
  const again = generateLap(7, same);
  assert.ok(!sameTiles(same, again));
  assert.ok(checkTrack(again, "laps").ok);
  assert.deepEqual(again, generateLap(7, same), "the same seed and grid give the same track");
  assert.ok(!sameTiles(generateLap(3, SHORT_LOOP), SHORT_LOOP));
});

test("generating 1,000 seeds takes under 2 seconds", () => {
  const start = process.hrtime.bigint();
  for (const seed of SEEDS) generateLap(seed, emptyTrack());
  const ms = Number(process.hrtime.bigint() - start) / 1e6;
  assert.ok(ms < 2000, `${ms} ms`);
});
