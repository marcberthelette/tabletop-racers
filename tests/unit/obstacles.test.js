// Spec 33-03: obstacles placed on and beside a track.
import assert from "node:assert/strict";
import test from "node:test";
import { emptyTrack } from "../../src/game/builder.js";
import { TOY_CAR } from "../../src/game/cars.js";
import { generateLap } from "../../src/game/generate.js";
import { trackId } from "../../src/game/layers.js";
import { generateSpots } from "../../src/game/obstacles.js";
import { LOOP_RADIUS, createObjects, roadLine, roadPoint } from "../../src/game/objects.js";
import { createOpponents } from "../../src/game/opponents.js";
import { footprint, isStartFinish, jumpParts } from "../../src/game/pieces.js";
import { spotBar } from "../../src/game/placing.js";
import { between, shapeOf, toShape } from "../../src/game/shapes.js";
import { MAX_SPOTS, SPOT_TYPES, isObjectKind, spillOf } from "../../src/game/spots.js";
import { checkTrack, placesOf } from "../../src/game/track.js";
import { TRACKS } from "../old-tracks.js";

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

/** The pitcher and the objects of spec 39-01. */
const solid = (/** @type {{ type: string }} */ spot) => {
  const kind = SPOT_TYPES.find((t) => t.type === spot.type)?.kind;
  return kind === "cup" || isObjectKind(kind);
};

/** Whether one computer car on Hard finishes a lap, the things of the track against it. */
function finishes(/** @type {Track} */ track) {
  const o = createOpponents({
    track,
    mode: "laps",
    laps: 1,
    car: TOY_CAR,
    count: 1,
    level: "hard",
  });
  const objects = createObjects(track, "laps", TOY_CAR);
  const cars = [{ state: o.states[0].car, push: (/** @type {any} */ by) => o.push(0, by) }];
  for (let i = 0; i < 60 * 180 && o.states[0].phase !== "finished"; i++) {
    o.step();
    if (o.states[0].phase === "racing") objects.step(cars);
  }
  return o.states[0].phase === "finished";
}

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
    assert.ok(near <= (solid(spot) ? 1.52 : 1.02), `${at}: ${near} from the road`);
    if (solid(spot)) {
      assert.equal(spotBar(track, "laps", spot), null, at);
      const shape = shapeOf(spot.type);
      for (const c of [...footprint(start), ...ramps]) {
        const square = { x: c.x + 0.5, y: c.y + 0.5 };
        const room = between(shape, spot, { hx: 0.5, hy: 0.5 }, square);
        assert.ok(room > -1e-9, `${at}: on ${c.x},${c.y}`);
      }
    }
    for (const [dx, dy, r] of type.circles ?? []) {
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
      const pair = `${at} and ${other.type} at ${other.x},${other.y}`;
      if (solid(spot) && solid(other)) {
        const room = between(shapeOf(spot.type), spot, shapeOf(other.type), other);
        assert.ok(room >= 0.5 - 1e-9, `${pair}: ${room} between`);
      } else if (solid(spot) || solid(other)) {
        const [o, flat] = solid(spot) ? [spot, other] : [other, spot];
        for (const [dx, dy, r] of SPOT_TYPES.find((t) => t.type === flat.type)?.circles ?? []) {
          const room = toShape(shapeOf(o.type), flat.x + dx - o.x, flat.y + dy - o.y).far;
          assert.ok(room >= r - 1e-9, `${pair}: overlapping`);
        }
      } else {
        assert.ok(Math.hypot(other.x - spot.x, other.y - spot.y) >= 1.5, `${pair}: crowded`);
      }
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

test("more is more, and all nine kinds appear", () => {
  const sum = AMOUNTS.map((amount) =>
    ALL.reduce((n, t, i) => n + (generateSpots(i, t, amount).spots?.length ?? 0), 0),
  );
  assert.ok(sum[0] < sum[1] && sum[1] < sum[2], String(sum));
  const kinds = new Set(
    ALL.flatMap((t, i) => generateSpots(i, t, "many").spots ?? []).map(
      (s) => SPOT_TYPES.find((k) => k.type === s.type)?.kind,
    ),
  );
  assert.equal(kinds.size, 9);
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

test("solids: 2, 4 and 6 of them where there is room, mostly off the road", () => {
  for (const [amount, most] of /** @type {const} */ ([
    ["few", 2],
    ["some", 4],
    ["many", 6],
  ])) {
    const out = generateSpots(1, laps[1], amount).spots ?? [];
    assert.equal(out.filter(solid).length, most, amount);
  }
  let all = 0;
  let off = 0;
  made.forEach((track, seed) => {
    const points = road(track);
    for (const spot of (generateSpots(seed, track, "many").spots ?? []).filter(solid)) {
      const shape = shapeOf(spot.type);
      all += 1;
      if (points.every((p) => toShape(shape, p.x - spot.x, p.y - spot.y).far >= p.half)) off += 1;
    }
  });
  assert.ok(off > all / 2, `${off} of ${all}`);
});

test("computer: every built-in loop with generated layouts is finished on Hard", () => {
  for (const [name, track] of TRACKS.filter((t) => t.mode === "laps").map(
    (t) => /** @type {const} */ ([t.name, t.track]),
  )) {
    for (let seed = 0; seed < 25; seed++) {
      const out = generateSpots(seed, track, "many");
      assert.ok(finishes(out), `${name} seed ${seed}: ${JSON.stringify(out.spots)}`);
    }
  }
});

// Spec 39-09: the flat cereal box and its spill.
test("flat box: laid on some layouts, at most one, with its whole spill clear", () => {
  let laid = 0;
  made.forEach((track, seed) => {
    const spots = generateSpots(seed, track, "many").spots ?? [];
    const boxes = spots.filter((s) => s.type.startsWith("flatbox"));
    assert.ok(boxes.length <= 1, `seed ${seed}`);
    if (!boxes.length) return;
    laid += 1;
    const [box] = boxes;
    const at = `seed ${seed}: ${box.type} at ${box.x},${box.y}`;
    assert.equal(spotBar(track, "laps", box), null, at);
    const check = checkTrack(track, "laps");
    assert.ok(check.ok);
    for (const loop of spillOf(box)) {
      assert.ok(loop.x > 0 && loop.x < track.cols && loop.y > 0 && loop.y < track.rows, at);
      for (const c of footprint(check.path[0])) {
        assert.ok(fromCell(c, loop.x, loop.y, LOOP_RADIUS) > 0, `${at}: a loop on the start`);
      }
      for (const other of spots.filter((s) => s !== box)) {
        const type = SPOT_TYPES.find((t) => t.type === other.type);
        if (solid(other)) {
          const { far } = toShape(shapeOf(other.type), loop.x - other.x, loop.y - other.y);
          assert.ok(far >= LOOP_RADIUS - 1e-9, `${at}: ${other.type} on the spill`);
        }
        for (const [dx, dy, r] of solid(other) ? [] : (type?.circles ?? [])) {
          const apart = Math.hypot(loop.x - other.x - dx, loop.y - other.y - dy);
          assert.ok(apart >= r + LOOP_RADIUS - 1e-9, `${at}: ${other.type} in the spill`);
        }
      }
    }
  });
  assert.ok(laid > 20, `${laid} of ${made.length}`);
});
