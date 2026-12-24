// Placing items in the builder: the rules (spec 27-06).
import assert from "node:assert/strict";
import test from "node:test";
import {
  flip,
  itemsKey,
  move,
  remove,
  sameEdit,
  sameTiles,
  saveCase,
  setItem,
  turn,
} from "../../src/game/builder.js";
import { emptyHistory, record, undo } from "../../src/game/history.js";
import { TRACKS } from "../../src/game/tracks.js";

const LOOP = TRACKS[1].track;
const straight = LOOP.tiles.find((t) => t.type === "straight");
const line = LOOP.tiles.find((t) => t.type === "startFinish");
const at = (track, tile) => track.tiles.find((t) => t.x === tile.x && t.y === tile.y);

/** Tap `tile` with `pick`, which must be taken. */
function tap(track, tile, pick) {
  const result = setItem(track, tile.x, tile.y, pick);
  assert.equal(result.ok, true);
  return result.track;
}

test("an item goes on a piece, and the same again takes it off", () => {
  const honey = tap(LOOP, straight, "honey");
  assert.equal(at(honey, straight).item, "honey");
  assert.equal("item" in at(tap(honey, straight, "honey"), straight), false);
});

test("a different item replaces the one there", () => {
  const milk = tap(tap(LOOP, straight, "honey"), straight, "milk");
  assert.equal(at(milk, straight).item, "milk");
});

test("the cup goes left, right, then off, and replaces another item", () => {
  let track = tap(LOOP, straight, "cup");
  assert.equal(at(track, straight).item, "cupLeft");
  track = tap(track, straight, "cup");
  assert.equal(at(track, straight).item, "cupRight");
  track = tap(track, straight, "cup");
  assert.equal("item" in at(track, straight), false);
  assert.equal(at(tap(tap(LOOP, straight, "crumbs"), straight, "cup"), straight).item, "cupLeft");
});

test("the line pieces and empty cells take none", () => {
  assert.deepEqual(setItem(LOOP, line.x, line.y, "honey"), { ok: false, reason: "line" });
  assert.deepEqual(setItem({ ...LOOP, tiles: [] }, 0, 0, "honey"), { ok: false, reason: "empty" });
});

test("an item change is an edit: unsaved, a changed track on Save, and undone", () => {
  const honey = tap(LOOP, straight, "honey");
  assert.equal(sameTiles(LOOP, honey), false);
  assert.equal(sameEdit(LOOP, honey), false);
  assert.equal(
    saveCase({ id: "a", mode: "laps", track: LOOP }, { mode: "laps", track: honey }),
    "changed",
  );
  const before = { mode: "laps", track: LOOP };
  const history = record(emptyHistory(), before, { mode: "laps", track: honey });
  assert.equal(undo(history, { mode: "laps", track: honey }).state.track, LOOP);
});

test("removing a piece removes its item; moving, turning and flipping keep it", () => {
  const honey = tap(LOOP, straight, "honey");
  assert.equal(itemsKey(remove(honey, straight.x, straight.y)), "");
  assert.notEqual(itemsKey(honey), "");
  const alone = { ...LOOP, tiles: [{ ...straight, item: "honey" }] };
  assert.equal(move(alone, straight.x, straight.y, 0, 0).tiles[0].item, "honey");
  assert.equal(turn(alone, straight.x, straight.y).tiles[0].item, "honey");
  const bend = { ...LOOP, tiles: [{ x: 0, y: 0, type: "widen", rotation: 0, item: "milk" }] };
  assert.equal(flip(bend, 0, 0).tiles[0].item, "milk");
});
