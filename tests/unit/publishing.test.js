// What More offers a saved track (spec 20-04) and which copies the server's list matches (20-06).
import assert from "node:assert/strict";
import test from "node:test";
import { matchMine, publishActions } from "../../src/game/publishing.js";

const base = {
  pub: "P",
  code: "P",
  yours: /** @type {boolean | null} */ (true),
  raceable: true,
  best: true,
  fromLink: false,
  published: false,
};
const none = { publish: null, publishAs: false, rename: false };
const first = { publish: "first", publishAs: false, rename: false };
const rename = { publish: null, publishAs: false, rename: true };

test("a track never published offers Publish with a best time, not from a link", () => {
  const t = { ...base, pub: null, code: "C", yours: null };
  assert.deepEqual(publishActions(t), first);
  assert.deepEqual(publishActions({ ...t, best: false }), none);
  assert.deepEqual(publishActions({ ...t, fromLink: true }), none);
  assert.deepEqual(publishActions({ ...t, published: true }), none);
  assert.deepEqual(publishActions({ ...t, raceable: false, code: null }), none);
});

test("yours and unchanged offers Rename; changed offers all three", () => {
  assert.deepEqual(publishActions(base), rename);
  const changed = { ...base, code: "C" };
  assert.deepEqual(publishActions(changed), {
    publish: "version",
    publishAs: true,
    rename: true,
  });
  assert.deepEqual(publishActions({ ...changed, best: false }), {
    publish: "version",
    publishAs: false,
    rename: true,
  });
  assert.deepEqual(publishActions({ ...changed, raceable: false }), rename);
  assert.deepEqual(publishActions({ ...changed, code: null }), rename);
});

test("not yours: nothing while unchanged, Publish as today once changed", () => {
  assert.deepEqual(publishActions({ ...base, yours: false }), none);
  assert.deepEqual(publishActions({ ...base, yours: false, code: "C" }), first);
});

test("while the phone does not know: Rename, and Publish when changed", () => {
  assert.deepEqual(publishActions({ ...base, yours: null }), rename);
  assert.deepEqual(publishActions({ ...base, yours: null, code: "C" }), {
    publish: "version",
    publishAs: false,
    rename: true,
  });
});

test("a listed track matches the copies whose layout is one of its versions", () => {
  const mine = [{ versions: ["a", "b"] }, { versions: ["c"] }];
  const { missing, copies } = matchMine(mine, [
    { id: "1", prints: ["a"] },
    { id: "2", prints: ["x", "b"] },
    { id: "3", prints: ["y"] },
  ]);
  assert.deepEqual(missing, [mine[1]]);
  assert.deepEqual([...copies.keys()], ["1", "2"]);
});
