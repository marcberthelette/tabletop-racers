import assert from "node:assert/strict";
import test from "node:test";
import { LIFE, MARK_ALPHA, POOL, createMarks } from "../../src/game/marks.js";

const car = (/** @type {number} */ x) => ({ x, y: 2, heading: 0 });

test("marks: a sliding car leaves two dashes every second step, none on the other steps", () => {
  const marks = createMarks();
  marks.add(car(1), 0);
  assert.equal(marks.count(0), 2);
  marks.add(car(1.1), 1);
  assert.equal(marks.count(1), 2, "odd steps leave nothing");
  marks.add(car(1.2), 2);
  assert.equal(marks.count(2), 4);
});

test("marks: the dashes sit under the rear wheels, behind the middle of the car", () => {
  const marks = createMarks();
  marks.add({ x: 5, y: 5, heading: 0 }, 0);
  const [a, b] = [0, 1].map((i) => ({ x: marks.x[i], y: marks.y[i] }));
  assert.ok(a.y > 5 && b.y > 5, "behind a car facing north");
  assert.ok(Math.abs(a.x - 5) > 0.05 && Math.abs(b.x - 5) > 0.05 && a.x !== b.x);
});

test("marks: each fades from 25% to nothing over about 2 seconds", () => {
  const marks = createMarks();
  marks.add(car(1), 0);
  assert.equal(marks.alpha(0, 0), MARK_ALPHA);
  assert.ok(Math.abs(marks.alpha(0, LIFE / 2) - MARK_ALPHA / 2) < 1e-9);
  assert.equal(marks.alpha(0, LIFE), 0);
  assert.equal(marks.count(LIFE), 0, "gone about 2 seconds later");
  assert.equal(LIFE, 120);
});

test("marks: a pool of 200 is reused, oldest first, so nothing grows", () => {
  const marks = createMarks();
  const before = marks.x.length;
  for (let step = 0; step < 2000; step += 2) marks.add(car(step / 100), step);
  assert.equal(marks.x.length, before);
  assert.equal(POOL, 200);
  assert.ok(marks.count(1998) <= POOL);
  // The two newest are still there, the oldest ones were taken over.
  assert.ok(marks.count(1998) > 0);
});

test("marks: pausing freezes them, and a new set starts empty", () => {
  const marks = createMarks();
  marks.add(car(1), 10);
  assert.equal(marks.count(10), 2);
  assert.equal(marks.count(10), 2, "the same step, the same marks");
  assert.equal(createMarks().count(10), 0);
  assert.equal(marks.fading(10), true);
  assert.equal(marks.fading(10 + LIFE), false);
});
