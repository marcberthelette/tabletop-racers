import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyTrack, place } from "../../src/game/builder.js";
import { guide, placeStart, turnStart } from "../../src/game/guide.js";
import { footprint, ports } from "../../src/game/pieces.js";
import { mulberry32 } from "../../src/game/rng.js";
import { checkTrack } from "../../src/game/track.js";
import { SHORT_LOOP } from "../../src/game/tracks.js";

/** @typedef {import("../../src/game/track.js").Track} Track */

/** An open guide, or a failed test. @param {Track} track */
const open = (track) => {
  const found = guide(track);
  assert.equal(found.state, "open");
  return /** @type {Extract<ReturnType<typeof guide>, { state: "open" }>} */ (found);
};
/** @param {Track | null} track */
const some = (track) => {
  assert.ok(track);
  return track;
};
const start = (x, y) => some(placeStart(emptyTrack(), x, y));
/** "curve right" and the like: how a choice leaves the road, seen from the driver. */
const said = (from, choice) => {
  const after = guide(choice.track);
  const dir = after.state === "open" ? after.end.dir : from.end.dir;
  const way = ["ahead", "right", "back", "left"][(dir - from.end.dir + 4) % 4];
  return `${choice.tile.type} ${way}`;
};

test("place the start: it faces east on a middle cell", () => {
  assert.deepEqual(start(5, 4).tiles, [{ x: 5, y: 4, type: "startFinish", rotation: 90 }]);
});

test("no room: a corner cell, a cell off the grid or a grid with pieces take no start", () => {
  assert.equal(placeStart(emptyTrack(), 0, 0), null);
  assert.equal(placeStart(emptyTrack(), 11, 7), null);
  assert.equal(placeStart(emptyTrack(), 12, 3), null);
  assert.equal(placeStart(start(5, 4), 2, 2), null);
});

test("the start faces the first way with room", () => {
  assert.equal(start(0, 3).tiles[0].rotation, 180);
  assert.equal(start(3, 0).tiles[0].rotation, 90);
});

test("turn it: the next way with room, the input left alone", () => {
  const east = start(5, 4);
  const before = structuredClone(east);
  const south = turnStart(east);
  assert.equal(south.tiles[0].rotation, 180);
  assert.equal(turnStart(south).tiles[0].rotation, 270);
  assert.deepEqual(east, before);
  // On the edge only two ways have room.
  const edge = start(0, 3);
  assert.equal(turnStart(edge).tiles[0].rotation, 0);
});

test("a wide start/finish turns too, moved only as far as the grid asks", () => {
  const wide = place(emptyTrack(), 5, 7, "wideStartFinish");
  const turned = turnStart(wide);
  assert.equal(turned.tiles[0].rotation, 90);
  assert.ok(footprint(turned.tiles[0]).every((c) => c.y < 8));
});

test("only a lone start/finish turns", () => {
  const two = open(start(5, 4)).choices[0].track;
  assert.equal(turnStart(two), two);
});

test("choices: a narrow end in open space gets the straight and both ways of every turner", () => {
  const found = open(start(5, 3));
  assert.deepEqual(found.end, { dir: 1, cells: [{ x: 5, y: 3 }], width: 1 });
  assert.deepEqual(found.next, [{ x: 6, y: 3 }]);
  assert.equal(found.choices.length, 11);
  const types = found.choices.map((c) => c.tile.type).sort();
  assert.deepEqual(types, [
    "cross",
    "curve",
    "curve",
    "innerTurn",
    "innerTurn",
    "jump",
    "outerTurn",
    "outerTurn",
    "straight",
    "widen",
    "widen",
  ]);
  const ways = found.choices.map((c) => said(found, c));
  assert.ok(ways.includes("curve left") && ways.includes("curve right"));
  assert.equal(new Set(found.choices.map((c) => JSON.stringify(c.tile))).size, 11);
});

test("wide end: wide pieces and narrowing pieces are offered", () => {
  const wide = open(place(emptyTrack(), 5, 3, "wideStartFinish"));
  const types = new Set(wide.choices.map((c) => c.tile.type));
  assert.deepEqual(
    [...types].sort(),
    ["innerTurn", "outerTurn", "widen", "wideCurve", "wideStraight"].sort(),
  );
  for (const { tile } of wide.choices) {
    assert.ok(!("skip" in tile));
    assert.ok(tile.flip === undefined || tile.flip === true);
    if (tile.type === "wideStraight") assert.ok(tile.rotation === 0 || tile.rotation === 90);
  }
});

test("edge: no piece leads off the grid", () => {
  // The start on column 10 faces east: its next cell is the last one.
  const found = open(start(10, 3));
  assert.ok(found.choices.length > 0);
  for (const { tile, track } of found.choices) {
    assert.ok(footprint(tile).every((c) => c.x >= 0 && c.x < 12 && c.y >= 0 && c.y < 8));
    const after = open(track);
    assert.ok(after.next.every((c) => c.x >= 0 && c.x < 12 && c.y >= 0 && c.y < 8));
  }
  assert.ok(!found.choices.some((c) => c.tile.type === "straight"));
});

test("no trap: a piece that cuts the road end off from the start is not offered", () => {
  // A grid 6 wide and 2 high, the start facing east: a straight loop back needs both rows.
  const narrow = some(placeStart({ cols: 6, rows: 2, tiles: [] }, 2, 0));
  const found = open(narrow);
  assert.ok(found.choices.length > 0);
  // A widening fills both rows ahead, so nothing could come back.
  assert.ok(!found.choices.some((c) => ["widen", "outerTurn", "innerTurn"].includes(c.tile.type)));
});

test("a grid too small for any loop has no choices", () => {
  const line = some(placeStart({ cols: 5, rows: 1, tiles: [] }, 2, 0));
  assert.deepEqual(open(line).choices, []);
});

test("any route closes: random picks always have a next piece, and the loop passes", () => {
  let closed = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const rng = mulberry32(seed);
    const at = (n) => Math.floor(rng() * n);
    let track = null;
    while (!track) track = placeStart(emptyTrack(), at(12), at(8));
    for (let turns = at(4); turns > 0; turns--) track = turnStart(track);
    let found = guide(track);
    // A start against a wall may have no loop at all; from the first piece on there is always one.
    if (found.state === "open" && found.choices.length === 0) continue;
    for (let pieces = 0; found.state === "open"; pieces++) {
      assert.ok(found.choices.length > 0, `seed ${seed} is trapped after ${pieces} pieces`);
      assert.ok(pieces < 96, `seed ${seed} never closes`);
      track = found.choices[at(found.choices.length)].track;
      found = guide(track);
    }
    assert.equal(found.state, "closed", `seed ${seed}`);
    assert.ok(checkTrack(track, "laps").ok, `seed ${seed}`);
    closed++;
  }
  assert.ok(closed >= 50, `only ${closed} loops`);
});

test("reading a grid: empty, closed, or something else", () => {
  assert.deepEqual(guide(emptyTrack()), { state: "empty" });
  assert.deepEqual(guide(SHORT_LOOP), { state: "closed" });
  const stray = place(start(5, 4), 0, 0, "straight");
  assert.deepEqual(guide(stray), { state: "other" });
  assert.deepEqual(guide(place(emptyTrack(), 3, 3, "straight")), { state: "other" });
  assert.deepEqual(guide(place(start(5, 4), 1, 1, "startFinish")), { state: "other" });
  // A piece behind the start is not reached by going forward.
  assert.deepEqual(guide(place(start(5, 4), 1, 4, "start")), { state: "other" });
});

test("the input track is never changed", () => {
  const track = start(5, 4);
  const before = structuredClone(track);
  open(track);
  assert.deepEqual(track, before);
});

test("end and next are given when the next cells are taken or off the grid", () => {
  const off = { cols: 12, rows: 8, tiles: [{ x: 11, y: 3, type: "startFinish", rotation: 90 }] };
  const found = open(/** @type {Track} */ (off));
  assert.deepEqual(found.next, [{ x: 12, y: 3 }]);
  assert.deepEqual(found.choices, []);
  assert.equal(found.end.dir, ports(off.tiles[0])[0].dir);
});

test("guide answers within 100 ms, also on the worst grids", () => {
  const worst = [start(1, 1), start(5, 3), place(emptyTrack(), 5, 3, "wideStartFinish")];
  // Stray walls that leave the start reachable only in theory, so the search has to give up.
  for (const [x, y] of [
    [5, 3],
    [2, 2],
    [9, 5],
  ]) {
    let walled = start(x, y);
    for (let seed = 1; seed <= 6; seed++) {
      const rng = mulberry32(seed);
      let found = guide(walled);
      for (let i = 0; i < 30 && found.state === "open" && found.choices.length > 0; i++) {
        walled = found.choices[Math.floor(rng() * found.choices.length)].track;
        worst.push(walled);
        found = guide(walled);
      }
      walled = start(x, y);
    }
  }
  let slowest = 0;
  for (const track of worst) {
    const before = performance.now();
    guide(track);
    slowest = Math.max(slowest, performance.now() - before);
  }
  assert.ok(slowest < 100, `${slowest.toFixed(0)} ms`);
});
