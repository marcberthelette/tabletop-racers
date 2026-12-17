// Spec 09-06, part (b): the phone remembers which of its tracks it has published, and which it has
// already asked the player about, so neither is asked or offered twice.
import assert from "node:assert/strict";
import test from "node:test";
import { createPublished } from "../../src/storage.js";

const CODE = "T1lAbcdEF-_9";
const memory = () => {
  const items = new Map();
  return {
    items,
    getItem: (/** @type {string} */ k) => items.get(k) ?? null,
    setItem: (/** @type {string} */ k, /** @type {string} */ v) => void items.set(k, v),
  };
};

test("a track is published or asked about only once the phone has marked it", () => {
  const store = memory();
  const marks = createPublished(() => store);
  assert.equal(marks.published(CODE), false);
  assert.equal(marks.asked(CODE), false);
  marks.markAsked(CODE);
  assert.equal(marks.asked(CODE), true);
  assert.equal(marks.published(CODE), false, "asking is not publishing");
  marks.markPublished(CODE);
  assert.equal(marks.published(CODE), true);
  assert.equal(createPublished(() => store).published(CODE), true, "kept across page loads");
  assert.equal(marks.published("T1other"), false, "per track");
});

test("storage that cannot be used: nothing is marked, nothing throws", () => {
  const broken = createPublished(() => {
    throw new Error("off");
  });
  broken.markPublished(CODE);
  broken.markAsked(CODE);
  assert.equal(broken.published(CODE), false);
  assert.equal(broken.asked(CODE), false);
});
