// The stops of the menu's one Track name slider (spec 07-07, owner answers #59, #66 and #72):
// loops only, built-in first, then saved loops, then unfinished ones last; never A to B, never Random.
import assert from "node:assert/strict";
import test from "node:test";
import { menuStops } from "../../src/game/stops.js";
import { TRACKS } from "../../src/game/tracks.js";

/** @param {string} key @param {"laps" | "aToB"} mode @param {boolean} valid */
const entry = (key, mode, valid = true) => ({ key, mode, valid });

const builtIn = TRACKS.map((t) => entry(t.id, t.mode));

test("the built-in loops come first, Short loop at the front, and no stop is A to B", () => {
  const keys = menuStops(builtIn).map((c) => c.key);
  assert.equal(keys[0], "short-loop");
  assert.ok(!keys.includes("a-to-b"));
  assert.equal(keys.length, TRACKS.filter((t) => t.mode === "laps").length);
});

test("saved loops follow in list order; unfinished ones go last; a saved A to B track is skipped", () => {
  const list = [
    ...builtIn,
    entry("saved:b", "laps"),
    entry("saved:draft", "laps", false),
    entry("saved:route", "aToB"),
    entry("saved:a", "laps"),
    entry("saved:half-route", "aToB", false),
  ];
  const keys = menuStops(list).map((c) => c.key);
  assert.deepEqual(keys.slice(-3), ["saved:b", "saved:a", "saved:draft"]);
  assert.ok(!keys.includes("saved:route") && !keys.includes("saved:half-route"));
});

test("no stop is Random, and nothing is dropped from storage by being hidden", () => {
  const list = [...builtIn, entry("saved:route", "aToB")];
  const before = structuredClone(list);
  assert.ok(menuStops(list).every((c) => c.key !== "random"));
  assert.deepEqual(list, before, "the list given is left as it was");
});
