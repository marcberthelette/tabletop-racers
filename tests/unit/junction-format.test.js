// Spec 32-10: the junction piece, the track check over both its ways and the `T6` code.
import assert from "node:assert/strict";
import test from "node:test";
import { flip, toggleWaypoint, turn } from "../../src/game/builder.js";
import { MAX_CODE, readCode, writeCode } from "../../src/game/code.js";
import { onRoad } from "../../src/game/drive.js";
import { readLayers, readTrackId, writeLayers } from "../../src/game/layers.js";
import { readLink } from "../../src/game/link.js";
import { canFlip, kerbs, lane, ports } from "../../src/game/pieces.js";
import { checkTrack, linksOf, readTrack, waysOf, writeTrack } from "../../src/game/track.js";
import {
  ASTRAY_LAP,
  BACKWARD_LAP,
  BARE_WAY_LAP,
  NESTED_LAP,
  SIDE_JOIN_LAP,
  SPLIT_LAP,
} from "../junctions.js";

/** @param {string} type @param {object} [more] @returns {any} */
const tile = (type, more) => ({ x: 0, y: 0, type, rotation: 0, ...more });
const CODE = String(writeCode(SPLIT_LAP, "laps"));

/** @param {any} track */
const checked = (track) => {
  const found = checkTrack(track, "laps");
  assert.ok(found.ok, JSON.stringify(found));
  return found;
};
/** @param {any[]} list */
const cells = (list) => list.map((t) => `${t.x},${t.y}`);

/** @param {any} track */
const problemsOf = (track) => {
  const found = checkTrack(track, "laps");
  assert.ok(!found.ok);
  return found.problems.map((p) => `${p.cell?.x},${p.cell?.y} ${p.message}`);
};

test("a junction is one cell with a stem, a straight arm and a side arm, and can be flipped", () => {
  assert.deepEqual(
    ports(tile("junction")).map((p) => p.dir),
    [2, 0, 1],
  );
  assert.deepEqual(
    ports(tile("junction", { flip: true })).map((p) => p.dir),
    [2, 0, 3],
  );
  assert.equal(canFlip("junction"), true);
});

test("split and join: valid, the main way takes the straight arm, the side way is held apart", () => {
  const { path, links, sides } = checked(SPLIT_LAP);
  assert.equal(sides.length, 1);
  const [side] = sides;
  assert.deepEqual(cells([path[side.split], path[side.join]]), ["3,4", "6,4"]);
  assert.deepEqual(cells(path.slice(side.split + 1, side.join)), ["4,4", "5,4"]);
  assert.deepEqual(cells(side.path), ["3,5", "4,5", "5,5", "6,5"]);
  assert.equal(links[side.split].out?.dir, 1);
  assert.equal(side.out.dir, 2, "the split's side arm");
  assert.equal(side.in.dir, 2, "the join's side way arrives from the south");
  assert.equal(side.links.length, side.path.length);
  assert.equal(side.links[0].in?.dir, 0);
  assert.deepEqual(linksOf(path, "laps"), links);
  assert.deepEqual(waysOf(checked(SPLIT_LAP)), [path, side.path]);
  assert.equal(path.length + side.path.length, SPLIT_LAP.tiles.length);
});

test("direction: raced the other way round, the other junction splits", () => {
  const { path, sides } = checked(BACKWARD_LAP);
  assert.deepEqual(cells([path[sides[0].split], path[sides[0].join]]), ["6,4", "3,4"]);
  assert.deepEqual(cells(sides[0].path), ["6,5", "5,5", "4,5", "3,5"]);
});

test("never joins, nested, start between and a way with no piece are refused on the piece", () => {
  assert.ok(problemsOf(ASTRAY_LAP).includes("3,4 These two roads do not join again"));
  assert.ok(problemsOf(NESTED_LAP).includes("3,4 A split cannot be inside another split"));
  const between = {
    ...SPLIT_LAP,
    tiles: SPLIT_LAP.tiles.map((t) => {
      if (t.type === "startFinish") return { ...t, type: /** @type {const} */ ("straight") };
      return t.x === 4 && t.y === 4 ? { ...t, type: /** @type {const} */ ("startFinish") } : t;
    }),
  };
  const found = problemsOf(between);
  assert.ok(
    found.some((p) => p.endsWith("The start line cannot be between a split and its join")),
    String(found),
  );
  assert.ok(problemsOf(BARE_WAY_LAP).includes("3,4 Both ways need at least one piece"));
});

test("T6: one code for each track, read back the same, with both kinds of join", () => {
  for (const track of [SPLIT_LAP, BACKWARD_LAP, SIDE_JOIN_LAP]) {
    const code = writeCode(track, "laps");
    assert.ok(code?.startsWith("T6"), String(code));
    assert.ok(code.length <= MAX_CODE);
    assert.equal(code.length, 7 + track.tiles.length - 1);
    const read = readCode(code, { cols: 12, rows: 8, x: 2, y: 2 });
    assert.ok(read.ok, code);
    assert.equal(writeCode(read.track, "laps"), code);
    assert.equal(read.track.tiles.length, track.tiles.length);
    assert.equal(checked(read.track).sides.length, 1);
  }
  // The split, the straight way, the join, then the side way.
  assert.equal(CODE.slice(7).split("L").length - 1, 1, "an unflipped split");
  assert.equal(CODE.slice(7).split("O").length - 1, 1, "a flipped join, by its straight arm");
  assert.match(String(writeCode(BACKWARD_LAP, "laps")).slice(7), /M.*N/);
  assert.match(String(writeCode(SIDE_JOIN_LAP, "laps")).slice(7), /L.*P/);
});

test("T6: an older version refuses it, and a mangled code is a problem, never a throw", () => {
  for (const v of ["2", "4", "5"]) assert.equal(readCode(`T${v}${CODE.slice(2)}`).ok, false);
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  for (let i = 2; i < CODE.length; i++) {
    for (const c of letters) {
      const text = CODE.slice(0, i) + c + CODE.slice(i + 1);
      const read = readCode(text);
      if (read.ok) assert.equal(writeCode(read.track, read.mode), text);
    }
    assert.equal(typeof readCode(CODE.slice(0, i)).ok, "boolean");
  }
});

test("a junction holds no item, is always a waypoint, turns and flips", () => {
  const odd = JSON.parse(writeTrack(SPLIT_LAP));
  const at = odd.tiles.findIndex((/** @type {any} */ t) => t.type === "junction");
  Object.assign(odd.tiles[at], { skip: true, item: "boost" });
  const read = readTrack(JSON.stringify(odd));
  assert.ok(read.ok);
  assert.deepEqual(read.track.tiles[at], SPLIT_LAP.tiles[at]);
  assert.deepEqual(toggleWaypoint(SPLIT_LAP, "laps", 3, 4), { ok: false, reason: "locked" });
  assert.equal(turn(SPLIT_LAP, 3, 4).tiles[at].rotation, 180);
  assert.equal(flip(SPLIT_LAP, 3, 4).tiles[at].flip, true);
});

test("layers: the side way's pieces have places after the main way's", () => {
  const { path, sides } = checked(SPLIT_LAP);
  const marked = {
    ...SPLIT_LAP,
    tiles: SPLIT_LAP.tiles.map((t) => {
      if (t.x === 4 && t.y === 5) return { ...t, skip: true };
      return t.x === 5 && t.y === 5 ? { ...t, item: /** @type {const} */ ("boost") } : t;
    }),
  };
  const text = writeLayers(marked, "laps");
  assert.ok(text);
  const read = readLayers(SPLIT_LAP, "laps", text);
  assert.ok(read.ok, text);
  assert.deepEqual(cells(read.track.tiles.filter((t) => t.skip)), ["4,5"]);
  assert.deepEqual(cells(read.track.tiles.filter((t) => t.item)), ["5,5"]);
  assert.equal(path.length + sides[0].path.length, SPLIT_LAP.tiles.length);
  // Every main-way piece removed but the fixed ones is a lap still; all of them is none.
  const bare = {
    ...SPLIT_LAP,
    tiles: SPLIT_LAP.tiles.map((t) => (t.y === 5 ? { ...t, skip: true } : t)),
  };
  assert.ok(writeLayers(bare, "laps"));
});

test("both roads of a junction are road, and its kerbs are the outline of the two", () => {
  // The split at 3,4: stem west, straight arm east, side arm south.
  for (const [x, y] of [
    [3.05, 4.5],
    [3.95, 4.5],
    [3.5, 4.95],
  ]) {
    assert.ok(onRoad(SPLIT_LAP, x, y), `${x},${y}`);
  }
  assert.ok(!onRoad(SPLIT_LAP, 3.5, 4.05));
  const outline = kerbs(tile("junction"));
  assert.equal(outline.length, 3);
  // Nothing of it lies inside either road.
  for (const p of outline.flat()) {
    const inStraight = p.x > 0.251 && p.x < 0.749;
    const fromCorner = Math.hypot(p.x - 1, p.y - 1);
    assert.ok(!inStraight && !(fromCorner > 0.251 && fromCorner < 0.749), `${p.x},${p.y}`);
  }
  const [stem, straight, side] = ports(tile("junction"));
  const ahead = lane(tile("junction"), stem, straight);
  assert.ok(ahead.every((p) => p.x === 0.5) && ahead[0].y > ahead[ahead.length - 1].y);
  const round = lane(tile("junction"), side, stem);
  assert.ok(Math.abs(round[0].x - 1) < 1e-9 && Math.abs(round[round.length - 1].y - 1) < 1e-9);
});

test("newer: a T7 code or link is of a newer game, and this one reads T6", () => {
  assert.deepEqual(readLink(`#t=T7${CODE.slice(2)}`), { ok: false, reason: "newer" });
  assert.deepEqual(readTrackId(`T7${CODE.slice(2)}`), { ok: false, reason: "newer" });
  assert.ok(readLink(`#t=${CODE}`)?.ok);
});
