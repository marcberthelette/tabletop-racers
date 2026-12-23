// Choosing waypoints in the builder (spec 21-08).
import assert from "node:assert/strict";
import test from "node:test";
import { sameEdit, sameTiles, toggleWaypoint, turn, move } from "../../src/game/builder.js";
import { writeLayers } from "../../src/game/layers.js";
import { checkTrack } from "../../src/game/track.js";
import { A_TO_B, SHORT_LOOP } from "../../src/game/tracks.js";

const path = (/** @type {typeof SHORT_LOOP} */ track, /** @type {"laps" | "aToB"} */ mode) => {
  const checked = checkTrack(track, mode);
  assert.ok(checked.ok);
  return checked.path;
};
const toggle = (
  /** @type {typeof SHORT_LOOP} */ track,
  /** @type {{ x: number, y: number }} */ at,
  /** @type {"laps" | "aToB"} */ mode = "laps",
) => toggleWaypoint(track, mode, at.x, at.y);

test("a tap removes a waypoint and a second brings it back", () => {
  const tile = path(SHORT_LOOP, "laps")[3];
  const off = toggle(SHORT_LOOP, tile);
  assert.ok(off.ok);
  assert.notEqual(writeLayers(off.track, "laps"), "");
  const on = toggle(off.track, tile);
  assert.ok(on.ok);
  assert.equal(writeLayers(on.track, "laps"), "");
});

test("start, finish and the line are locked, a lap keeps one more, and an empty cell is nothing", () => {
  assert.deepEqual(toggle(SHORT_LOOP, path(SHORT_LOOP, "laps")[0]), {
    ok: false,
    reason: "locked",
  });
  const run = path(A_TO_B, "aToB");
  for (const tile of [run[0], run[run.length - 1]]) {
    assert.deepEqual(toggle(A_TO_B, tile, "aToB"), { ok: false, reason: "locked" });
  }
  assert.deepEqual(toggle(SHORT_LOOP, { x: 11, y: 7 }), { ok: false, reason: "empty" });
  let track = SHORT_LOOP;
  const loop = path(SHORT_LOOP, "laps");
  for (const tile of loop.slice(1, -1)) {
    const done = toggle(track, tile);
    assert.ok(done.ok);
    track = done.track;
  }
  const last = loop[loop.length - 1];
  assert.deepEqual(toggle(track, last), { ok: false, reason: "last" });
});

test("a turned or moved tile keeps its choice, and a change of it is a change", () => {
  const tile = path(SHORT_LOOP, "laps")[3];
  const off = toggle(SHORT_LOOP, tile);
  assert.ok(off.ok);
  assert.ok(sameTiles(SHORT_LOOP, off.track));
  assert.ok(!sameEdit(SHORT_LOOP, off.track));
  assert.ok(sameEdit(off.track, off.track));
  assert.equal(turn(off.track, tile.x, tile.y).tiles.filter((t) => t.skip).length, 1);
  assert.equal(move(off.track, tile.x, tile.y, 11, 7).tiles.filter((t) => t.skip).length, 1);
});
