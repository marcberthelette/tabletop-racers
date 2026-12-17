// The finish celebration's rules (spec 07-09): how many pieces fall, for how long, and where each
// piece is at any moment. Pure: the seed and the colours come in as arguments.
import assert from "node:assert/strict";
import test from "node:test";
import { LARGE, SECOND_WAVE_AT, SMALL, makeBurst, piecePose } from "../../src/game/confetti.js";

const COLOURS = [0xd62828, 0x269655, 0xffffff];

test("an ordinary finish is a small burst, a new best a large one", () => {
  const small = makeBurst(false, 1, COLOURS);
  const large = makeBurst(true, 1, COLOURS);
  assert.deepEqual([small.pieces.length, small.seconds], [SMALL.pieces, SMALL.seconds]);
  assert.deepEqual([large.pieces.length, large.seconds], [LARGE.pieces, LARGE.seconds]);
  assert.deepEqual([SMALL.pieces, SMALL.seconds, LARGE.pieces, LARGE.seconds], [40, 1.5, 150, 3]);
});

test("the same seed makes the same burst, another seed another", () => {
  assert.deepEqual(makeBurst(true, 7, COLOURS), makeBurst(true, 7, COLOURS));
  assert.notDeepEqual(makeBurst(true, 7, COLOURS), makeBurst(true, 8, COLOURS));
});

test("every piece starts across the screen, is a small rectangle, and uses the world's colours", () => {
  for (const burst of [makeBurst(false, 3, COLOURS), makeBurst(true, 3, COLOURS)]) {
    for (const p of burst.pieces) {
      assert.ok(p.x >= 0 && p.x <= 1, "across the width");
      assert.ok(p.w >= 6 && p.w <= 12 && p.h >= 10 && p.h <= 18, "a small rectangle");
      assert.ok(COLOURS.includes(p.colour));
    }
  }
});

test("a world with no colours gets white pieces", () => {
  const burst = makeBurst(false, 1, []);
  assert.ok(burst.pieces.every((p) => p.colour === 0xffffff));
});

test("a new best has a second wave a quarter second later; an ordinary finish has none", () => {
  const large = makeBurst(true, 5, COLOURS);
  const late = large.pieces.filter((p) => p.delay >= SECOND_WAVE_AT);
  assert.equal(SECOND_WAVE_AT, 0.25);
  assert.ok(late.length > 0 && late.length < large.pieces.length / 2, "a small second wave");
  assert.ok(
    large.pieces.some((p) => p.delay < SECOND_WAVE_AT),
    "and a first one",
  );
  assert.ok(makeBurst(false, 5, COLOURS).pieces.every((p) => p.delay < SECOND_WAVE_AT));
});

test("a piece is off the screen before its turn and after it has fallen, never later than the burst", () => {
  for (const burst of [makeBurst(false, 9, COLOURS), makeBurst(true, 9, COLOURS)]) {
    for (const p of burst.pieces) {
      if (p.delay > 0) assert.equal(piecePose(p, p.delay - 0.01), null, "not yet");
      const mid = piecePose(p, p.delay + p.fall / 2);
      assert.ok(mid && mid.y > 0 && mid.y < 1, "falling through the screen");
      assert.equal(piecePose(p, p.delay + p.fall + 0.01), null, "gone");
      assert.ok(p.delay + p.fall <= burst.seconds + 1e-9, "done by the end of the burst");
    }
  }
});

test("a piece falls: it is lower later, and fades out at the end", () => {
  const [p] = makeBurst(true, 2, COLOURS).pieces;
  const early = piecePose(p, p.delay + p.fall * 0.2);
  const later = piecePose(p, p.delay + p.fall * 0.6);
  const last = piecePose(p, p.delay + p.fall * 0.97);
  assert.ok(early && later && last);
  assert.ok(later.y > early.y);
  assert.equal(early.alpha, 1);
  assert.ok(last.alpha < 1);
});
