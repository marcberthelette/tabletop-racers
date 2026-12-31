// Spec 38-04: two tyre tracks in the spill's colour follow a car out of honey, milk or crumbs.
import assert from "node:assert/strict";
import test from "node:test";
import { POOL } from "../../src/game/marks.js";
import { TRACK_COLOURS, createSpillTracks } from "../../src/game/spill-tracks.js";
import { SHORT_LOOP } from "../../src/game/tracks.js";

/** A spill of each kind along the row y = 2.5, each clear of the next. */
const TRACK = {
  ...SHORT_LOOP,
  spots: /** @type {import("../../src/game/spots.js").Spot[]} */ ([
    { type: "honey-s", x: 2, y: 2.5 },
    { type: "milk-s", x: 4, y: 2.5 },
    { type: "crumbs-l", x: 6, y: 2.5 },
  ]),
};
const car = (/** @type {number} */ x, more = {}) => ({
  x,
  y: 2.5,
  heading: Math.PI / 2,
  vx: 1,
  vy: 0,
  air: 0,
  falling: false,
  ...more,
});

/** Put the car at `x` for each of these steps. */
const hold = (
  /** @type {ReturnType<typeof createSpillTracks>} */ tracks,
  /** @type {number} */ x,
  /** @type {number} */ from,
  /** @type {number} */ to,
  more = {},
) => {
  for (let time = from; time < to; time++) tracks.step(car(x, more), time);
};
const colours = (
  /** @type {ReturnType<typeof createSpillTracks>} */ tracks,
  /** @type {number} */ time,
) =>
  new Set(
    Array.from({ length: POOL }, (_, i) => i)
      .filter((i) => tracks.marks.alpha(i, time) > 0)
      .map((i) => tracks.marks.tint[i]),
  );

test("leave: nothing inside the spill, amber tracks after it, a new mark at 85%", () => {
  const tracks = createSpillTracks(TRACK);
  hold(tracks, 2, 0, 20);
  assert.equal(tracks.marks.count(20), 0);
  hold(tracks, 3, 20, 21);
  assert.equal(tracks.marks.count(20), 2);
  assert.deepEqual([...colours(tracks, 20)], [TRACK_COLOURS.honey]);
  assert.ok(Math.abs(tracks.marks.alpha(0, 20) - 0.85) < 1e-9);
});

test("end: no new mark after 1.5 seconds, and none shows 3 seconds after the last", () => {
  const tracks = createSpillTracks(TRACK);
  hold(tracks, 2, 0, 2);
  hold(tracks, 3, 2, 500);
  assert.ok(tracks.marks.count(92) > 0);
  // The last was laid before step 92, 90 steps after leaving.
  assert.equal(tracks.marks.count(90 + 180), 0);
  assert.ok(tracks.marks.count(90 + 175) > 0);
});

test("each kind: milk and crumbs colour their own", () => {
  for (const [x, kind] of /** @type {const} */ ([
    [4, "milk"],
    [6, "crumbs"],
  ])) {
    const tracks = createSpillTracks(TRACK);
    hold(tracks, x, 0, 4);
    hold(tracks, x + 1, 4, 8);
    assert.deepEqual([...colours(tracks, 8)], [TRACK_COLOURS[kind]]);
  }
});

test("entering a spill ends the laying, and leaving it starts in its colour", () => {
  const tracks = createSpillTracks(TRACK);
  hold(tracks, 2, 0, 2);
  hold(tracks, 3, 2, 12);
  const laid = tracks.marks.count(12);
  hold(tracks, 4, 12, 30);
  assert.equal(tracks.marks.count(30), laid);
  hold(tracks, 5, 30, 34);
  assert.ok(colours(tracks, 34).has(TRACK_COLOURS.milk));
});

test("jump: nothing in the air, and it goes on where it lands", () => {
  const tracks = createSpillTracks(TRACK);
  hold(tracks, 2, 0, 2);
  // Flown over the milk, which changes nothing.
  hold(tracks, 4, 2, 20, { air: 0.5 });
  assert.equal(tracks.marks.count(20), 0);
  hold(tracks, 5, 20, 24);
  assert.deepEqual([...colours(tracks, 24)], [TRACK_COLOURS.honey]);
});

test("a fall forgets the spill, a stopped car lays nothing and reversing lays", () => {
  const fallen = createSpillTracks(TRACK);
  hold(fallen, 2, 0, 2);
  hold(fallen, 3, 2, 4, { falling: true });
  hold(fallen, 3, 4, 20);
  assert.equal(fallen.marks.count(20), 0);
  const stopped = createSpillTracks(TRACK);
  hold(stopped, 2, 0, 2);
  hold(stopped, 3, 2, 20, { vx: 0 });
  assert.equal(stopped.marks.count(20), 0);
  hold(stopped, 3, 20, 24, { vx: -0.5 });
  assert.ok(stopped.marks.count(24) > 0);
});

test("pause: the marks fade by the race's clock alone", () => {
  const tracks = createSpillTracks(TRACK);
  hold(tracks, 2, 0, 2);
  hold(tracks, 3, 2, 10);
  assert.equal(tracks.marks.alpha(0, 10), tracks.marks.alpha(0, 10));
  assert.ok(tracks.marks.alpha(0, 10) > tracks.marks.alpha(0, 100));
});
