// Spec 34-03: random laps and Step by step keep to the pieces that are on, on every table.
import assert from "node:assert/strict";
import test from "node:test";
import { emptyTrack } from "../../src/game/builder.js";
import { generateLap, lengthsFor } from "../../src/game/generate.js";
import { guide } from "../../src/game/guide.js";
import { OPTIONAL_PIECES, footprint, isWide } from "../../src/game/pieces.js";
import { TABLE_SIZES, checkTrack } from "../../src/game/track.js";

const EXTRAS = { road: /** @type {const} */ ("both"), extras: true };

/** A lap that passes the Laps check, holds no piece that is off and fits its table. */
const sound = (track, off, size, where) => {
  assert.ok(checkTrack(track, "laps").ok, where);
  assert.equal(track.tiles.filter((t) => off.has(t.type)).length, 0, where);
  const bare = emptyTrack(size);
  assert.deepEqual([track.cols, track.rows], [bare.cols, bare.rows], where);
  for (const c of track.tiles.flatMap(footprint)) {
    assert.ok(c.x >= 0 && c.y >= 0 && c.x < track.cols && c.y < track.rows, where);
  }
};

test("jump off: no lap of 200 seeds holds a jump", () => {
  const off = new Set(["jump"]);
  for (let seed = 1; seed <= 200; seed++) {
    const track = generateLap(seed, emptyTrack(), { ...EXTRAS, off });
    sound(track, off, "medium", `seed ${seed}`);
  }
});

test("only skinny: with every wide piece off every lap is skinny", () => {
  const off = new Set([
    "wideStraight",
    "wideCurve",
    "wideStartFinish",
    "widen",
    "outerTurn",
    "innerTurn",
  ]);
  for (let seed = 1; seed <= 100; seed++) {
    const track = generateLap(seed, emptyTrack(), { ...EXTRAS, off });
    assert.equal(
      track.tiles.some((t) => isWide(t.type)),
      false,
      `seed ${seed}`,
    );
    sound(track, off, "medium", `seed ${seed}`);
  }
});

test("small table: every offered length gives a lap inside 8 by 6", () => {
  assert.deepEqual(lengthsFor("small"), ["small", "medium"]);
  assert.deepEqual(lengthsFor("large"), ["small", "medium", "long"]);
  for (const length of lengthsFor("small")) {
    for (let seed = 1; seed <= 50; seed++) {
      const track = generateLap(seed, emptyTrack("small"), { ...EXTRAS, length });
      sound(track, new Set(), "small", `${length} seed ${seed}`);
    }
  }
});

test("a length the table does not offer becomes the longest it does", () => {
  const long = generateLap(3, emptyTrack("small"), { ...EXTRAS, length: "long" });
  assert.deepEqual(long, generateLap(3, emptyTrack("small"), { ...EXTRAS, length: "medium" }));
});

test("a built-in track's smaller grid counts as Medium", () => {
  const made = generateLap(1, { cols: 9, rows: 7, tiles: [] });
  assert.deepEqual([made.cols, made.rows], [12, 8]);
});

test("every table, offered length and set of pieces gives a lap, fast", () => {
  let total = 0;
  let count = 0;
  let slowest = 0;
  for (let set = 0; set < 1 << OPTIONAL_PIECES.length; set++) {
    const off = new Set(OPTIONAL_PIECES.filter((_, i) => set & (1 << i)));
    for (const size of TABLE_SIZES) {
      for (const length of lengthsFor(size)) {
        const before = performance.now();
        const track = generateLap(set + 1, emptyTrack(size), { ...EXTRAS, length, off });
        const ms = performance.now() - before;
        sound(track, off, size, `${[...off]} ${size} ${length}`);
        total += ms;
        count++;
        slowest = Math.max(slowest, ms);
      }
    }
  }
  console.log(
    `${count} laps: ${(total / count).toFixed(1)} ms on average, ${slowest.toFixed(0)} worst`,
  );
  assert.ok(total / count < 100, `${total / count} ms on average`);
  assert.ok(slowest < 1000, `${slowest} ms at worst`);
});

test("step by step: with Cross off, no cross is offered after a bend", () => {
  const track = {
    ...emptyTrack(),
    tiles: /** @type {import("../../src/game/track.js").Tile[]} */ ([
      { x: 4, y: 3, type: "startFinish", rotation: 90 },
    ]),
  };
  const types = (off) => {
    const found = guide(track, off);
    assert.equal(found.state, "open");
    return new Set(found.choices.map((c) => c.tile.type));
  };
  assert.ok(types(new Set()).has("cross"));
  const without = types(new Set(["cross", "widen"]));
  assert.equal(without.has("cross"), false);
  assert.equal(without.has("widen"), false);
  assert.ok(without.has("curve"));
});
