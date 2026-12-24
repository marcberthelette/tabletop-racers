import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyTrack, flip, place, toggleWaypoint, turn } from "../../src/game/builder.js";
import { emptyHistory, record, redo, STEPS, undo } from "../../src/game/history.js";

const state = (track, mode = "laps") => ({ mode, track });
const empty = state(emptyTrack());
const one = state(place(emptyTrack(), 1, 1, "straight"));
const two = state(place(one.track, 4, 4, "curve"));

test("nothing to undo or redo at the start", () => {
  assert.equal(undo(emptyHistory(), empty), null);
  assert.equal(redo(emptyHistory(), empty), null);
});

test("undo takes a step back and redo brings it again", () => {
  const history = record(emptyHistory(), empty, one);
  const back = undo(history, one);
  assert.deepEqual(back?.state, empty);
  const again = redo(back.history, back.state);
  assert.deepEqual(again?.state, one);
  assert.equal(redo(again.history, again.state), null);
});

test("turns, flips and waypoints come back exactly", () => {
  let track = place(emptyTrack(), 0, 0, "outerTurn");
  track = place(track, 6, 6, "straight");
  const before = state(track);
  let changed = flip(turn(track, 0, 0), 0, 0);
  const toggled = toggleWaypoint(changed, "laps", 0, 0);
  assert.ok(toggled.ok === false || toggled.track);
  if (toggled.ok) changed = toggled.track;
  const after = state(changed);
  const back = undo(record(emptyHistory(), before, after), after);
  assert.deepEqual(back?.state, before);
  assert.deepEqual(redo(back.history, back.state)?.state, after);
});

test("an action that changes nothing records nothing", () => {
  const history = record(emptyHistory(), one, state({ ...one.track, tiles: [...one.track.tiles] }));
  assert.equal(undo(history, one), null);
});

test("changing the mode is a step", () => {
  const aToB = state(one.track, "aToB");
  assert.deepEqual(undo(record(emptyHistory(), one, aToB), aToB)?.state, one);
});

test("a new edit after undo drops what could be redone", () => {
  const history = record(record(emptyHistory(), empty, one), one, two);
  const back = undo(history, two);
  const other = state(place(back.state.track, 8, 2, "straight"));
  assert.equal(redo(record(back.history, back.state, other), other), null);
});

test("the last 100 steps are kept", () => {
  assert.equal(STEPS, 100);
  let history = emptyHistory();
  const at = (i) => (i % 2 ? one : two);
  for (let i = 0; i < STEPS + 5; i++) history = record(history, at(i), at(i + 1));
  let now = at(STEPS + 5);
  let taken = 0;
  for (let back = undo(history, now); back; back = undo(history, now)) {
    ({ history, state: now } = back);
    taken++;
  }
  assert.equal(taken, STEPS);
});
