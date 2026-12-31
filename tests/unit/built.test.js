// The track the builder opens on (spec 19-04).
import assert from "node:assert/strict";
import { test } from "node:test";
import { findBuilt, readBuilt } from "../../src/game/builder.js";
import { RETIRED_CODES } from "../../src/game/tracks.js";
import { createSettings } from "../../src/storage.js";

test("the builder's track: a saved id or a built-in code, anything else is none", () => {
  assert.deepEqual(readBuilt({ id: "abc" }), { id: "abc" });
  assert.deepEqual(readBuilt({ code: "T1abc" }), { code: "T1abc" });
  for (const bad of [null, undefined, "abc", {}, { id: "" }, { id: 3 }, { code: "" }]) {
    assert.equal(readBuilt(bad), null, JSON.stringify(bad));
  }
});

test("the builder's track is looked up among the saved and built-in ones", () => {
  const saved = [{ id: "a", name: "Sticky Toast" }];
  const builtIn = [{ code: "T1abc", name: "Short loop" }];
  assert.deepEqual(findBuilt({ id: "a" }, saved, builtIn), { saved: saved[0] });
  assert.deepEqual(findBuilt({ code: "T1abc" }, saved, builtIn), { builtIn: builtIn[0] });
  assert.equal(findBuilt({ id: "gone" }, saved, builtIn), null);
  assert.equal(findBuilt({ code: "gone" }, saved, builtIn), null);
  assert.equal(findBuilt(null, saved, builtIn), null);
});

test("the settings entry keeps the builder's track, and can forget it", () => {
  /** @type {Map<string, string>} */
  const map = new Map();
  const store = /** @type {Storage} */ (
    /** @type {unknown} */ ({
      getItem: (/** @type {string} */ k) => map.get(k) ?? null,
      setItem: (/** @type {string} */ k, /** @type {string} */ v) => map.set(k, v),
    })
  );
  const settings = createSettings(() => store);
  assert.equal(settings.get().built, undefined);
  settings.set({ built: { id: "a" } });
  settings.set({ ghost: false });
  assert.deepEqual(settings.get().built, { id: "a" });
  settings.set({ built: { code: "T1abc" } });
  assert.deepEqual(settings.get().built, { code: "T1abc" });
  settings.set({ built: undefined });
  assert.equal(settings.get().built, undefined);
});

test("findBuilt: a redrawn built-in's old code points to the new one of its name (spec 40-02)", () => {
  const list = [{ id: "short-loop", code: "T1new" }];
  assert.deepEqual(findBuilt({ code: RETIRED_CODES[0] }, [], list), { builtIn: list[0] });
});
