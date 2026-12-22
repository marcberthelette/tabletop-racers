// The Race screen's rules (spec 19-02).
import assert from "node:assert/strict";
import { test } from "node:test";
import { readLast, recordText, stepLaps } from "../../src/game/race-screen.js";
import { createSettings } from "../../src/storage.js";

const last = { code: "T1abc", mode: "laps", laps: 2, name: "Short loop", kept: false };

test("the last track raced: read back only when every part is right", () => {
  assert.deepEqual(readLast(last), last);
  assert.deepEqual(readLast({ ...last, kept: undefined }), last);
  for (const bad of [
    null,
    "T1abc",
    { ...last, code: "" },
    { ...last, code: 3 },
    { ...last, mode: "drag" },
    { ...last, laps: 0 },
    { ...last, laps: 6 },
    { ...last, name: "  " },
  ]) {
    assert.equal(readLast(bad), null, JSON.stringify(bad));
  }
});

test("the settings entry keeps the last track beside the settings", () => {
  /** @type {Map<string, string>} */
  const map = new Map();
  const store = /** @type {Storage} */ (
    /** @type {unknown} */ ({
      getItem: (/** @type {string} */ k) => map.get(k) ?? null,
      setItem: (/** @type {string} */ k, /** @type {string} */ v) => map.set(k, v),
    })
  );
  const settings = createSettings(() => store);
  assert.equal(settings.get().last, undefined);
  settings.set({ last: /** @type {any} */ (last) });
  settings.set({ ghost: false });
  assert.deepEqual(settings.get().last, last);
  settings.set({ last: { .../** @type {any} */ (last), laps: 5 } });
  assert.equal(settings.get().last?.laps, 5);
});

test("laps step between 1 and 5", () => {
  assert.equal(stepLaps(3, 1), 4);
  assert.equal(stepLaps(5, 1), 5);
  assert.equal(stepLaps(1, -1), 1);
});

test("the record: the board's first row, or a dash and why", () => {
  const top = [{ name: "Fizzy Waffle", time: 3846 }];
  assert.deepEqual(recordText({ ok: true, top }), { time: "1:04.10", holder: "Fizzy Waffle" });
  assert.deepEqual(recordText({ ok: true, top: [] }), { time: "–", holder: "No times yet" });
  assert.deepEqual(recordText({ ok: false, reason: "none" }), {
    time: "–",
    holder: "Not published",
  });
  assert.deepEqual(recordText({ ok: false, reason: "unavailable" }), {
    time: "–",
    holder: "Not available right now",
  });
});
