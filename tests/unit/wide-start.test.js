// The wide start/finish piece: its shape, the track check and the `T3` code (spec 25-01).
import { test } from "node:test";
import assert from "node:assert/strict";
import { toggleWaypoint } from "../../src/game/builder.js";
import { readCode, writeCode } from "../../src/game/code.js";
import { isWaypoint } from "../../src/game/layers.js";
import { readLink } from "../../src/game/link.js";
import { borders, canFlip, footprint, isStartFinish, ports } from "../../src/game/pieces.js";
import { checkTrack, readTrack, writeTrack } from "../../src/game/track.js";
import { TRACKS } from "../../src/game/tracks.js";

/** @typedef {import("../../src/game/track.js").Tile} Tile */

/** @param {number} x @param {number} y @param {Tile["type"]} type @param {Tile["rotation"]} [rotation] */
const at = (x, y, type, rotation = 0) => ({ x, y, type, rotation });

/** A 5 by 5 loop of wide road, the start/finish on the side that makes the race run that way. */
function loop(/** @type {Tile["rotation"]} */ run) {
  const sides = [
    at(0, 2, "wideStraight"), // left
    at(2, 0, "wideStraight", 90), // top
    at(3, 2, "wideStraight"), // right
    at(2, 3, "wideStraight", 90), // bottom
  ];
  const side = run / 90;
  sides[side] = { ...sides[side], type: "wideStartFinish", rotation: run };
  const corners = [
    at(0, 0, "wideCurve"),
    at(3, 0, "wideCurve", 90),
    at(3, 3, "wideCurve", 180),
    at(0, 3, "wideCurve", 270),
  ];
  return { cols: 5, rows: 5, tiles: [...corners, ...sides] };
}

/** @param {ReturnType<typeof loop>} track */
const laid = (track) =>
  [...track.tiles].map((t) => `${t.x},${t.y},${t.type},${t.rotation % 360}`).sort();

/** @param {string} code */
const problem = (code) => {
  const read = readCode(code);
  assert.equal(read.ok, false, code);
  return read.ok ? "" : read.problems[0].message;
};

test("wide start: 2 by 1, the north port first, the road 1.5 wide, never flipped", () => {
  const tile = at(0, 0, "wideStartFinish");
  assert.equal(footprint(tile).length, 2);
  assert.deepEqual(
    ports(tile).map((p) => [p.dir, p.width]),
    [
      [0, 2],
      [2, 2],
    ],
  );
  const [left, right] = borders(tile);
  assert.deepEqual(left[0], { x: 0.25, y: 1 });
  assert.deepEqual(right.at(-1), { x: 1.75, y: 0 });
  assert.equal(canFlip("wideStartFinish"), false);
  assert.ok(isStartFinish("startFinish"));
  assert.ok(isStartFinish("wideStartFinish"));
  assert.ok(!isStartFinish("wideStraight"));
});

test("wide start: the track check reads the race direction from each rotation", () => {
  for (const run of /** @type {const} */ ([0, 90, 180, 270])) {
    const check = checkTrack(loop(run), "laps");
    assert.ok(check.ok, `run ${run}`);
    assert.equal(check.path[0].type, "wideStartFinish");
    assert.equal(check.links[0].out?.dir, run / 90);
  }
});

test("wide start: round trip at every rotation, as a T3 code", () => {
  for (const run of /** @type {const} */ ([0, 90, 180, 270])) {
    const track = loop(run);
    const code = writeCode(track, "laps");
    assert.ok(code?.startsWith("T3"), `run ${run}: ${code}`);
    const read = readCode(code ?? "", { cols: 5, rows: 5, x: 0, y: 0 });
    assert.ok(read.ok, `run ${run}`);
    assert.deepEqual(laid(read.track), laid(track));
    assert.equal(writeCode(read.track, "laps"), code);
  }
  const json = readTrack(writeTrack(loop(180)));
  assert.ok(json.ok);
  assert.deepEqual(laid(json.track), laid(loop(180)));
});

test("wide start: the built-in codes and a T2 code are unchanged", () => {
  for (const { track, mode } of TRACKS) assert.ok(writeCode(track, mode)?.startsWith("T1"));
  const narrowStart = {
    cols: 5,
    rows: 5,
    tiles: loop(0).tiles.map((t) =>
      t.type === "wideStartFinish" ? { ...t, type: /** @type {const} */ ("wideStraight") } : t,
    ),
  };
  // A wide lap has no narrow start: it is refused, not written as T2.
  assert.equal(writeCode(narrowStart, "laps"), null);
});

test("wide start: one start/finish of either kind, and none A to B", () => {
  const track = loop(0);
  const two = {
    ...track,
    tiles: track.tiles.map((t) =>
      t.x === 3 && t.y === 2 ? { ...t, type: /** @type {const} */ ("wideStartFinish") } : t,
    ),
  };
  const check = checkTrack(two, "laps");
  assert.ok(!check.ok);
  assert.ok(check.problems.some((p) => p.message.includes("exactly one start/finish")));
  const narrowToo = { ...track, cols: 6, tiles: [...track.tiles, at(5, 0, "startFinish")] };
  const both = checkTrack(narrowToo, "laps");
  assert.ok(!both.ok);
  assert.ok(both.problems.some((p) => p.message.includes("exactly one start/finish")));
  const aToB = checkTrack(track, "aToB");
  assert.ok(!aToB.ok);
  assert.ok(aToB.problems.some((p) => p.cell?.x === 0 && p.cell.y === 2));
});

test("wide start: a narrow piece against it is refused at that cell", () => {
  const track = loop(0);
  const tiles = track.tiles.filter((t) => !(t.x === 0 && t.y === 0));
  tiles.push(at(0, 1, "straight"));
  const check = checkTrack({ ...track, tiles }, "laps");
  assert.ok(!check.ok);
  assert.ok(check.problems.some((p) => p.cell?.x === 0 && p.cell.y === 1));
});

test("wide start: it is always a waypoint", () => {
  const track = loop(0);
  assert.deepEqual(toggleWaypoint(track, "laps", 1, 2), { ok: false, reason: "locked" });
  assert.ok(isWaypoint({ ...at(0, 2, "wideStartFinish"), skip: true }));
});

test("wide start: a bad T3 code is a problem, and a T4 link is a newer one", () => {
  const code = writeCode(loop(0), "laps") ?? "";
  // Kind 4 is A to B.
  assert.equal(problem("T3E" + code.slice(3)), "This is not a track code");
  assert.equal(problem(code.slice(0, -1)), "This lap track does not close");
  assert.equal(problem(code + "A".repeat(100)), "This is not a track code");
  assert.equal(readLink(`#t=${code}`)?.ok, true);
  assert.deepEqual(readLink(`#t=T3${"A".repeat(8)}`), { ok: false, reason: "bad" });
  assert.deepEqual(readLink(`#t=T4${code.slice(2)}`), { ok: false, reason: "newer" });
});
