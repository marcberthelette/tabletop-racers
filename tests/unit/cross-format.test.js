// Spec 32-06: the cross piece, the track check that passes it twice and the `T5` code.
import assert from "node:assert/strict";
import test from "node:test";
import { place, toggleWaypoint, turn } from "../../src/game/builder.js";
import { MAX_CODE, readCode, writeCode } from "../../src/game/code.js";
import { onRoad } from "../../src/game/drive.js";
import { MAX_LAYERS, readLayers, readTrackId, writeLayers } from "../../src/game/layers.js";
import { readLink } from "../../src/game/link.js";
import { createPickups } from "../../src/game/pickups.js";
import { borders, canFlip, centre, footprint, kerbs, lane, ports } from "../../src/game/pieces.js";
import { checkTrack, linksOf, readTrack, writeTrack } from "../../src/game/track.js";
import { EIGHT, eightFrom } from "../crosses.js";

/** @param {string} type @param {object} [more] @returns {any} */
const tile = (type, more) => ({ x: 0, y: 0, type, rotation: 0, ...more });
const CODE = String(writeCode(EIGHT, "laps"));

/** @param {any} track */
const checked = (track) => {
  const found = checkTrack(track, "laps");
  assert.ok(found.ok, JSON.stringify(found));
  return found;
};

/** The index of each pass of the cross in the path. @param {any[]} path */
const passes = (path) => path.flatMap((t, i) => (t.type === "cross" ? [i] : []));

test("a cross is one cell with four ports, opposite ones paired, and no flip", () => {
  assert.deepEqual(footprint(tile("cross")), [{ x: 0, y: 0 }]);
  assert.deepEqual(
    ports(tile("cross")).map((p) => [p.dir, p.width]),
    [
      [2, 1],
      [0, 1],
      [3, 1],
      [1, 1],
    ],
  );
  assert.equal(canFlip("cross"), false);
});

test("figure of eight: valid, the cross twice in the path, each pass straight across", () => {
  const { path, links } = checked(EIGHT);
  assert.equal(path.length, EIGHT.tiles.length + 1);
  const at = passes(path);
  assert.equal(at.length, 2);
  assert.equal(path[at[0]], path[at[1]]);
  for (const i of at) assert.equal(links[i].out?.dir, ((links[i].in?.dir ?? 0) + 2) % 4);
  assert.deepEqual(at.map((i) => links[i].out?.dir).sort(), [0, 3]);
  assert.deepEqual(linksOf(path, "laps"), links);
});

test("open arm: a cross with one arm joining nothing leads nowhere", () => {
  const open = { ...EIGHT, tiles: EIGHT.tiles.filter((t) => !(t.x === 2 && t.y === 3)) };
  const found = checkTrack(open, "laps");
  assert.ok(!found.ok);
  assert.ok(found.problems.some((p) => p.message === "This piece has an end that leads nowhere"));
});

test("T5: one character for the first pass, read back the same from any start", () => {
  assert.ok(CODE.startsWith("T5"), CODE);
  assert.ok(CODE.length <= MAX_CODE);
  // Header of 7, then every piece after the start once.
  assert.equal(CODE.length, 7 + EIGHT.tiles.length - 1);
  assert.equal(CODE.slice(7).split("K").length - 1, 1);
  for (const [x, y] of [
    [4, 1],
    [3, 2],
    [3, 4],
    [4, 3],
  ]) {
    const track = eightFrom(x, y);
    const rotation = x === 3 ? 0 : 90;
    const start = track.tiles.find((t) => t.type === "startFinish");
    assert.ok(start);
    start.rotation = rotation;
    const code = writeCode(track, "laps");
    assert.ok(code, `${x},${y}`);
    const read = readCode(code, { cols: 12, rows: 8, x: 1, y: 1 });
    assert.ok(read.ok, `${x},${y} ${code}`);
    assert.equal(writeCode(read.track, "laps"), code);
    assert.equal(read.track.tiles.length, EIGHT.tiles.length);
  }
});

test("T5: an older version refuses K, and a mangled code is a problem, never a throw", () => {
  assert.equal(readCode(`T4${CODE.slice(2)}`).ok, false);
  assert.equal(readCode(`T2${CODE.slice(2)}`).ok, false);
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  for (let i = 2; i < CODE.length; i++) {
    for (const c of letters) {
      const read = readCode(CODE.slice(0, i) + c + CODE.slice(i + 1));
      if (read.ok)
        assert.equal(writeCode(read.track, read.mode), CODE.slice(0, i) + c + CODE.slice(i + 1));
    }
    assert.equal(typeof readCode(CODE.slice(0, i)).ok, "boolean");
  }
});

test("a cross is kept unturned, holds no item and is always a waypoint", () => {
  const odd = JSON.parse(writeTrack(EIGHT));
  Object.assign(odd.tiles[5], { rotation: 270, skip: true, item: "boost" });
  const read = readTrack(JSON.stringify(odd));
  assert.ok(read.ok);
  assert.deepEqual(read.track.tiles[5], { x: 3, y: 3, type: "cross", rotation: 0 });
  assert.deepEqual(toggleWaypoint(EIGHT, "laps", 3, 3), { ok: false, reason: "locked" });
  assert.equal(turn(EIGHT, 3, 3), EIGHT);
  assert.equal(place(EIGHT, 8, 3, "cross").tiles.at(-1)?.type, "cross");
});

test("layers: each pass is a place of its own, and neither takes a mark", () => {
  const { path } = checked(EIGHT);
  const B = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  for (const i of passes(path)) {
    const bits = Array(path.length - 1).fill(0);
    bits[i - 1] = 1;
    let body = "";
    for (let k = 0; k <= i - 1; k += 6) {
      body += B[[0, 1, 2, 3, 4, 5].reduce((n, j) => n | (bits[k + j] ? 32 >> j : 0), 0)];
    }
    assert.deepEqual(readLayers(EIGHT, "laps", `W1${body}`), { ok: false, reason: "bad" });
    assert.deepEqual(readLayers(EIGHT, "laps", `S1${"A".repeat(i - 1)}I`), {
      ok: false,
      reason: "bad",
    });
  }
  // The place after the second pass is its own, counted past both.
  const last = passes(path)[1] + 1;
  const skipped = { ...EIGHT, tiles: EIGHT.tiles.map((t) => ({ ...t })) };
  const after = skipped.tiles.find((t) => t.x === path[last].x && t.y === path[last].y);
  assert.ok(after);
  after.skip = true;
  const text = writeLayers(skipped, "laps");
  assert.ok(text);
  const read = readLayers(EIGHT, "laps", text);
  assert.ok(read.ok);
  assert.deepEqual(
    read.track.tiles.filter((t) => t.skip).map((t) => [t.x, t.y]),
    [[after.x, after.y]],
  );
});

test("the longest layers string holds a place for every pass", () => {
  assert.equal(MAX_LAYERS, 313);
});

test("no random boost lies on a cross", () => {
  const track = { ...EIGHT, boosts: true };
  const pickups = createPickups(track, "laps", "id", { length: 0.4, width: 0.2 });
  for (let step = 0; step < 200_000; step += 600) {
    const boost = pickups.current(step);
    if (boost) assert.ok(!(Math.floor(boost.x) === 3 && Math.floor(boost.y) === 3));
  }
});

test("both lanes of a cross are road, its corners kerbs, and its middle follows the way in", () => {
  for (const [x, y] of [
    [3.5, 3.05],
    [3.5, 3.95],
    [3.05, 3.5],
    [3.95, 3.5],
  ]) {
    assert.ok(onRoad(EIGHT, x, y), `${x},${y}`);
  }
  assert.ok(!onRoad(EIGHT, 3.05, 3.05));
  const corners = kerbs(tile("cross"));
  assert.equal(corners.length, 4);
  for (const line of corners) {
    assert.ok(line.every((p) => p.x <= 0.25 || p.x >= 0.75 || p.y <= 0.25 || p.y >= 0.75));
  }
  assert.equal(kerbs(tile("straight")).length, 2);
  assert.deepEqual(kerbs(tile("straight")), borders(tile("straight")));
  const across = { dir: 3, cells: [{ x: 0, y: 0 }], width: /** @type {const} */ (1) };
  const down = centre(tile("cross"));
  assert.ok(down.every((p) => p.x === 0.5));
  const east = lane(tile("cross"), across);
  assert.ok(east.every((p) => p.y === 0.5));
  assert.ok(east[0].x < east[east.length - 1].x, "from the west end");
});

test("newer: a T7 code or link is of a newer game, and this one reads T6", () => {
  assert.deepEqual(readLink(`#t=T7${CODE.slice(2)}`), { ok: false, reason: "newer" });
  assert.deepEqual(readTrackId(`T7${CODE.slice(2)}`), { ok: false, reason: "newer" });
  const link = readLink(`#t=${CODE}`);
  assert.ok(link?.ok);
});
