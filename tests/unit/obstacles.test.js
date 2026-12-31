// Spec 33-03: obstacles placed on and beside a track.
import assert from "node:assert/strict";
import test from "node:test";
import { emptyTrack } from "../../src/game/builder.js";
import { generateLap } from "../../src/game/generate.js";
import { trackId } from "../../src/game/layers.js";
import { generateSpots } from "../../src/game/obstacles.js";
import { roadLine, roadPoint } from "../../src/game/objects.js";
import { footprint, isStartFinish, jumpParts } from "../../src/game/pieces.js";
import { MAX_SPOTS, SPOT_TYPES } from "../../src/game/spots.js";
import { checkTrack, placesOf } from "../../src/game/track.js";
import { TRACKS } from "../../src/game/tracks.js";

/** @typedef {import("../../src/game/track.js").Track} Track */
const AMOUNTS = /** @type {const} */ (["few", "some", "many"]);
const laps = TRACKS.filter((t) => t.mode === "laps").map((t) => t.track);
const made = Array.from({ length: 200 }, (_, i) =>
  generateLap(i + 1, emptyTrack(), {
    length: /** @type {const} */ (["small", "medium", "long"])[i % 3],
    road: /** @type {const} */ (["skinny", "both", "wide"])[(i >> 2) % 3],
    extras: true,
  }),
);
const ALL = [...laps, ...made];

/** Points along the road as raced, with its half width, and how far each is from the start. */
function road(/** @type {Track} */ track) {
  const check = checkTrack(track, "laps");
  assert.ok(check.ok);
  return placesOf(check).flatMap(([tile, link]) =>
    Array.from({ length: 41 }, (_, i) => {
      const at = roadPoint(tile, link.in, i / 40, 0);
      const side = roadPoint(tile, link.in, i / 40, 0.5);
      return { ...at, half: Math.hypot(side.x - at.x, side.y - at.y), tile };
    }),
  );
}

/** How far a circle is from a cell's square: negative or zero when it reaches into it. */
const fromCell = (/** @type {{ x: number, y: number }} */ c, x, y, r) =>
  Math.hypot(Math.max(c.x - x, 0, x - c.x - 1), Math.max(c.y - y, 0, y - c.y - 1)) - r;

/** Every rule of the spec, on one result. */
function fair(/** @type {Track} */ track, /** @type {string} */ where) {
  const spots = track.spots ?? [];
  assert.ok(spots.length <= MAX_SPOTS, where);
  const points = road(track);
  const start = track.tiles.find((t) => isStartFinish(t.type));
  assert.ok(start);
  const ramps = track.tiles.filter((t) => t.type === "jump").flatMap((t) => jumpParts(t).ramps);
  for (const [i, spot] of spots.entries()) {
    const type = SPOT_TYPES.find((t) => t.type === spot.type);
    assert.ok(type, where);
    const at = `${where}: ${spot.type} at ${spot.x},${spot.y}`;
    assert.ok(Number.isInteger(spot.x * 2) && Number.isInteger(spot.y * 2), at);
    assert.ok(spot.x >= 0 && spot.x <= track.cols && spot.y >= 0 && spot.y <= track.rows, at);
    const near = Math.min(...points.map((p) => Math.hypot(p.x - spot.x, p.y - spot.y)));
    assert.ok(near <= 1.02, `${at}: ${near} from the road`);
    for (const [dx, dy, r] of type.circles) {
      for (const cell of [...footprint(start), ...ramps]) {
        assert.ok(fromCell(cell, spot.x + dx, spot.y + dy, r) > -1e-9, `${at}: on ${cell.x}`);
      }
    }
    if (type.kind === "cup" || type.kind === "cereal") {
      for (const p of points) {
        if (p.half > 0.3 || p.tile.type === "jump") continue;
        assert.ok(Math.hypot(p.x - spot.x, p.y - spot.y) >= 0.24, `${at}: mid road`);
      }
    }
    for (const other of spots.slice(i + 1)) {
      assert.ok(Math.hypot(other.x - spot.x, other.y - spot.y) >= 1.5, `${at}: crowded`);
    }
  }
}

test("fair: every rule holds on built-in tracks and generated ones, and the track stays valid", () => {
  for (const [i, track] of ALL.entries()) {
    for (const [amount, seed] of AMOUNTS.flatMap((a) => [
      [a, i + 1],
      [a, i + 1001],
    ])) {
      const out = generateSpots(/** @type {number} */ (seed), track, /** @type {any} */ (amount));
      fair(out, `track ${i} ${amount}`);
      assert.ok(checkTrack(out, "laps").ok);
      assert.ok(trackId(out, "laps"), `track ${i}: has an id`);
      assert.deepEqual(out.tiles, track.tiles);
      assert.ok((out.spots?.length ?? 0) >= 1, `track ${i} ${amount}: something placed`);
    }
  }
});

test("the start and the two cells after it, and the one before, are clear", () => {
  for (const [i, track] of ALL.entries()) {
    const check = checkTrack(track, "laps");
    assert.ok(check.ok);
    const places = placesOf(check).slice(0, check.path.length);
    /** @param {typeof places} list @param {number} most @param {boolean} back */
    const stretch = (list, most, back) => {
      const points = [];
      let left = most;
      for (const [tile, link] of list) {
        if (tile.type === "jump") break;
        const line = Array.from({ length: 21 }, (_, n) =>
          roadPoint(tile, link.in, (back ? 20 - n : n) / 20, 0),
        );
        for (let n = 0; n < line.length && left > 0; n++) {
          if (n) left -= Math.hypot(line[n].x - line[n - 1].x, line[n].y - line[n - 1].y);
          points.push(line[n]);
        }
      }
      return points;
    };
    const clear = [
      ...stretch(places.slice(1), 1.9, false),
      ...stretch(places.slice(1).reverse(), 0.9, true),
    ];
    for (const spot of generateSpots(i, track, "many").spots ?? []) {
      const type = SPOT_TYPES.find((t) => t.type === spot.type);
      for (const [dx, dy, r] of type?.circles ?? []) {
        for (const p of clear) {
          assert.ok(
            Math.hypot(p.x - spot.x - dx, p.y - spot.y - dy) > r,
            `track ${i} ${spot.type}`,
          );
        }
      }
    }
  }
});

test("more is more, and all four kinds appear", () => {
  const sum = AMOUNTS.map((amount) =>
    ALL.reduce((n, t, i) => n + (generateSpots(i, t, amount).spots?.length ?? 0), 0),
  );
  assert.ok(sum[0] < sum[1] && sum[1] < sum[2], String(sum));
  const kinds = new Set(
    ALL.flatMap((t, i) => generateSpots(i, t, "many").spots ?? []).map(
      (s) => SPOT_TYPES.find((k) => k.type === s.type)?.kind,
    ),
  );
  assert.equal(kinds.size, 4);
});

test("same seed, same spots; the spots there are replaced by a different set", () => {
  const track = { ...laps[1], open: /** @type {const} */ (true) };
  const one = generateSpots(3, track, "some");
  assert.deepEqual(generateSpots(3, track, "some"), one);
  assert.equal(one.open, true);
  const two = generateSpots(3, one, "some");
  assert.notDeepEqual(two.spots, one.spots);
});

test("a road with a loose end comes back unchanged", () => {
  const broken = { ...laps[0], tiles: laps[0].tiles.slice(1) };
  assert.equal(generateSpots(1, broken, "many"), broken);
});

test("speed: under 50 ms for the longest track", () => {
  const long = made[2];
  generateSpots(1, long, "many");
  let best = Infinity;
  for (let n = 0; n < 5; n++) {
    const from = performance.now();
    generateSpots(n, long, "many");
    best = Math.min(best, performance.now() - from);
  }
  assert.ok(best < 50, `${best} ms`);
});

test("a cup is never centred on the road: at its edge or beside it (issue 539)", () => {
  let cups = 0;
  ALL.forEach((track, seed) => {
    const check = checkTrack(track, "laps");
    assert.ok(check.ok);
    for (const s of generateSpots(seed, track, "many").spots ?? []) {
      if (s.type !== "cup") continue;
      cups++;
      for (const [tile, link] of placesOf(check)) {
        if (tile.type === "jump") continue;
        const line = roadLine(tile, link.in);
        for (let i = 0; i <= 16; i++) {
          const here = line(i / 16, 0);
          const side = line(i / 16, 0.5);
          const half = Math.hypot(side.x - here.x, side.y - here.y);
          const off = Math.hypot(s.x - here.x, s.y - here.y);
          assert.ok(off >= half - 1e-9, `seed ${seed}: cup at ${s.x},${s.y}`);
        }
      }
    }
  });
  assert.ok(cups > 0);
});
