import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyTrack, resize, sameTiles } from "../../src/game/builder.js";
import { readCode, writeCode } from "../../src/game/code.js";
import { offTable } from "../../src/game/drive.js";
import { readLayers, readTrackId, trackId, writeLayers } from "../../src/game/layers.js";
import { readLink } from "../../src/game/link.js";
import { TABLES, tableSize } from "../../src/game/track.js";
import { TRACKS } from "../../src/game/tracks.js";
import { createTracks } from "../../src/storage.js";
import { loop, memoryStore } from "../tables.js";

const BUILT_IN_CODES = TRACKS.map((t) => writeCode(t.track, t.mode));

test("the three tables, Medium being today's", () => {
  assert.deepEqual(TABLES, { small: [8, 6], medium: [12, 8], large: [16, 10] });
  assert.equal(tableSize(emptyTrack()), "medium");
  assert.equal(tableSize({ cols: 9, rows: 8 }), undefined);
});

test("unchanged: built-in codes and ids read and write as before", () => {
  for (const [i, built] of TRACKS.entries()) {
    const read = readCode(BUILT_IN_CODES[i]);
    assert.equal(read.ok && tableSize(read.track), "medium");
    assert.equal(trackId(built.track, built.mode), BUILT_IN_CODES[i]);
  }
});

test("a saved track from before reads with the same id", () => {
  const store = memoryStore();
  const tracks = createTracks(() => store);
  const saved = tracks.save({ name: tracks.freeName(() => 0.1), mode: "laps", track: loop(6, 4) });
  assert.equal(saved.ok, true);
  const [key] = [...store.keys()];
  assert.equal(JSON.parse(store.getItem(key)).version, 2);
  assert.equal(tracks.list().tracks[0].code, writeCode(loop(6, 4), "laps"));
});

test("small round trip: the size and the spots relative to the start stay", () => {
  const track = resize({ ...loop(6, 4), spots: [{ type: "cup", x: 6, y: 4 }] }, "small");
  const id = trackId(track, "laps");
  assert.match(id, /\.O1E\.P1/);
  const read = readTrackId(id);
  assert.equal(read.ok, true);
  assert.deepEqual([read.track.cols, read.track.rows], TABLES.small);
  assert.equal(writeLayers(read.track, "laps"), writeLayers(track, "laps"));
  assert.equal(trackId(read.track, "laps"), id);
  const link = readLink(`#t=${id}`);
  assert.equal(link.ok && link.track.cols, 8);
});

test("the same pieces on two tables are two tracks", () => {
  const ids = Object.keys(TABLES).map((size) => trackId(resize(loop(6, 4), size), "laps"));
  assert.equal(new Set(ids).size, 3);
  assert.equal(ids[1], writeCode(loop(6, 4), "laps"));
});

test("large code: a box 14 wide is T7 and reads back", () => {
  const track = resize(loop(14, 4), "large");
  const code = writeCode(track, "laps");
  assert.match(code, /^T7/);
  assert.equal(readCode(code).ok, true);
  const id = trackId(track, "laps");
  assert.equal(id, `${code}.O1I`);
  const read = readTrackId(id);
  assert.equal(read.ok, true);
  assert.deepEqual(read.track.cols, 16);
  assert.equal(trackId(read.track, "laps"), id);
  // A bare T7, or one said to be on a smaller table, is no track.
  assert.equal(readTrackId(code).reason, "bad");
  assert.equal(readTrackId(`${code}.O1E`).reason, "bad");
  assert.equal(readLink(`#t=${code}`).reason, "bad");
});

test("too big: a box 9 wide does not fit Small", () => {
  assert.equal(resize(loop(9, 4), "small"), null);
});

test("resizing moves pieces and spots together and drops the ones left off", () => {
  const track = {
    ...loop(6, 4),
    spots: [
      { type: "cup", x: 0, y: 0 },
      { type: "cup", x: 6, y: 4 },
    ],
  };
  const small = resize(track, "small");
  // The box of 6 by 4 sat at (0, 0); on 8 by 6 it sits at (1, 1).
  assert.deepEqual([small.tiles[0].x, small.tiles[0].y], [1, 1]);
  assert.deepEqual(small.spots, [
    { type: "cup", x: 1, y: 1 },
    { type: "cup", x: 7, y: 5 },
  ]);
  assert.equal(sameTiles(resize(track, "medium"), track), true);
  const empty = resize({ ...emptyTrack(), spots: [{ type: "cup", x: 10, y: 1 }] }, "small");
  assert.deepEqual([empty.cols, empty.rows, empty.spots], [8, 6, undefined]);
});

test("size bits: both at once is bad, beyond them is newer", () => {
  const track = loop(6, 4);
  assert.equal(readLayers(track, "laps", "O1M").reason, "bad");
  assert.equal(readLayers(track, "laps", "O1Q").reason, "newer");
  // Waypoints alone never change a track's size.
  assert.equal(readLayers(resize(track, "small"), "laps", "").track.cols, 8);
});

test("edge: a car past the edge of the Small table falls", () => {
  const track = resize(loop(6, 4), "small");
  assert.equal(offTable(track, 8.5, 3), true);
  assert.equal(offTable(track, 7.5, 3), false);
});

test("a saved entry of a track that is not Medium is version 10", () => {
  const store = memoryStore();
  const tracks = createTracks(() => store);
  tracks.save({
    name: tracks.freeName(() => 0.1),
    mode: "laps",
    track: resize(loop(6, 4), "small"),
  });
  tracks.save({
    name: tracks.freeName(() => 0.5),
    mode: "laps",
    track: resize(loop(14, 4), "large"),
  });
  const open = { ...emptyTrack(), tiles: loop(6, 4).tiles.slice(0, 3) };
  tracks.save({ name: tracks.freeName(() => 0.9), mode: "laps", track: resize(open, "large") });
  const entries = [...store.keys()].map((k) => JSON.parse(store.getItem(k)));
  assert.deepEqual(
    entries.map((e) => e.version),
    [10, 10, 10],
  );
  const listed = tracks.list();
  assert.equal(listed.tracks.length, 3);
  assert.equal(listed.broken.length + listed.newer, 0);

  // Broken: the grid is not a table, or disagrees with its size bits.
  const [key] = [...store.keys()];
  const entry = JSON.parse(store.getItem(key));
  for (const wrong of [{ cols: 12, rows: 8 }, { cols: 9 }]) {
    store.setItem(key, JSON.stringify({ ...entry, ...wrong }));
    assert.equal(tracks.list().broken.length, 1, JSON.stringify(wrong));
  }
});
