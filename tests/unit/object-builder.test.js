// Spec 39-03: placing the objects on the Obstacles screen, and their pictures.
import assert from "node:assert/strict";
import test from "node:test";
import { dragSpot, spotAt, tapSpot, uncover } from "../../src/game/builder.js";
import { TRACKS } from "../old-tracks.js";
import { BREAKFAST } from "../../src/game/worlds.js";
import { thingFile } from "../../src/render/items.js";
import { itemIconSvg, trackSvg } from "../../src/render/tiles.js";
import { loadTestArt } from "../art.js";

await loadTestArt("worlds/breakfast");

/** @typedef {import("../../src/game/track.js").Track} Track */

const LOOP = TRACKS[1].track;
/** A point far from every road and line of the loop. */
const FREE = { x: 0.5, y: 0.5 };

const tap = (
  /** @type {Track} */ track,
  /** @type {import("../../src/game/spots.js").SpotKind} */ kind,
  /** @type {{ x: number, y: number }} */ { x, y } = FREE,
) => {
  const result = tapSpot(track, "laps", kind, x, y);
  assert.ok(result.ok);
  return result.track;
};
const types = (/** @type {Track} */ track) => (track.spots ?? []).map((s) => s.type);

test("place: a tap puts a mug, bowl or plate, and a second takes it", () => {
  for (const kind of /** @type {const} */ (["mug", "bowl", "plate"])) {
    const placed = tap(LOOP, kind);
    assert.deepEqual(types(placed), [kind]);
    assert.deepEqual(types(tap(placed, kind)), []);
  }
});

test("turn: a box goes across, then down, then away", () => {
  const across = tap(LOOP, "box");
  assert.deepEqual(types(across), ["box-across"]);
  const down = tap(across, "box");
  assert.deepEqual(types(down), ["box-down"]);
  assert.deepEqual(types(tap(down, "box")), []);
});

/** A start piece with a straight run east of it, the road's middle at y 3.5. */
const RUN = /** @type {Track} */ ({
  cols: 8,
  rows: 6,
  tiles: Array.from({ length: 8 }, (_, x) => ({
    x,
    y: 3,
    type: x === 0 ? "start" : x === 7 ? "finish" : "straight",
    rotation: 90,
  })),
});

test("a box that cannot be turned is removed instead", () => {
  const across = tap(RUN, "box", { x: 3, y: 3 });
  assert.deepEqual(types(across), ["box-across"]);
  assert.deepEqual(types(tap(across, "box", { x: 3, y: 3 })), []);
});

test("a tap or drag anywhere inside an object takes it", () => {
  const track = tap(LOOP, "plate", { x: 1, y: 1 });
  assert.equal(spotAt(track, 1.8, 1.2)?.type, "plate");
  assert.equal(spotAt(track, 2.1, 1), undefined);
  assert.deepEqual(types(tap(track, "plate", { x: 1.8, y: 1.2 })), []);
});

test("refused: the road and the start say why", () => {
  assert.deepEqual(tapSpot(RUN, "aToB", "plate", 3.5, 3.5), { ok: false, reason: "road" });
  assert.deepEqual(tapSpot(RUN, "aToB", "mug", 0.5, 3.5), { ok: false, reason: "line" });
  const beside = tap(LOOP, "mug");
  const moved = dragSpot(beside, "laps", /** @type {any} */ (beside.spots)[0], {
    x: LOOP.tiles[0].x + 0.5,
    y: LOOP.tiles[0].y + 0.5,
  });
  assert.equal(moved.ok, false);
});

test("a piece edit that puts road under an object removes it", () => {
  const before = { ...RUN, tiles: RUN.tiles.slice(0, 3) };
  const spot = /** @type {const} */ ({ type: "bowl", x: 5.5, y: 3.5 });
  const got = uncover({ ...before, spots: [spot] }, { ...RUN, spots: [spot] }, "aToB");
  assert.equal(got.removed, true);
  assert.equal("spots" in got.track, false);
});

test("pictures: each object is drawn from its file, the crop widened to its shape", () => {
  assert.equal(thingFile({ kind: "box", type: "box-down", x: 0, y: 0 }), "object-box-down");
  const far = { ...LOOP, spots: [{ type: /** @type {const} */ ("plate"), ...FREE }] };
  const svg = trackSvg(far, BREAKFAST);
  assert.ok(svg.includes('class="item-plate"'));
  const [x, y] = /viewBox="([^"]+)"/.exec(svg)?.[1].split(" ").map(Number) ?? [];
  assert.deepEqual([x, y], [0, 0]);
});

test("a button's picture is the object's drawing cropped to its shape", () => {
  for (const [kind, view] of /** @type {const} */ ([
    ["mug", "-0.3 -0.3 0.6 0.6"],
    ["plate", "-0.95 -0.95 1.9 1.9"],
    ["box", "-0.725 -0.225 1.45 0.45"],
  ])) {
    assert.ok(itemIconSvg(kind, BREAKFAST).includes(`viewBox="${view}"`), kind);
  }
});

// Spec 39-08: the flat cereal box and its spill.
test("flat box: a tap places it open upwards, taps turn it, and after left it goes", () => {
  let track = tap(LOOP, "flatbox", { x: 2.5, y: 2.5 });
  const seen = [...types(track)];
  assert.deepEqual(seen, ["flatbox-up"]);
  for (let i = 0; i < 3; i++) {
    track = tap(track, "flatbox", { x: 2.5, y: 2.5 });
    seen.push(...types(track));
  }
  assert.equal(new Set(seen).size, seen.length);
  assert.deepEqual(types(tap(track, "flatbox", { x: 2.5, y: 2.5 })), []);
});

test("flat box: the sides that may not lie are passed over", () => {
  // A start piece just where the spill of a box open to the left would fall.
  const track = { ...RUN, tiles: [{ ...RUN.tiles[0], y: 1 }] };
  const at = { x: 2, y: 1.5 };
  let next = tap(track, "flatbox", at);
  const seen = [];
  while (types(next).length && seen.length < 5) {
    seen.push(...types(next));
    next = tap(next, "flatbox", at);
  }
  assert.deepEqual(seen, ["flatbox-up", "flatbox-right", "flatbox-down"]);
  // With up refused, the first tap takes the next side that may lie there.
  assert.deepEqual(types(tap(track, "flatbox", { x: 0.5, y: 3.5 })), ["flatbox-right"]);
});

test("flat box: on the road it is refused with the reason for open upwards", () => {
  assert.deepEqual(tapSpot(RUN, "aToB", "flatbox", 3.5, 3.5), { ok: false, reason: "road" });
});

test("flat box: a piece edit that puts a start under its spill removes it", () => {
  const spot = /** @type {const} */ ({ type: "flatbox-left", x: 2.5, y: 3 });
  const before = { ...RUN, tiles: [] };
  const got = uncover({ ...before, spots: [spot] }, { ...RUN, spots: [spot] }, "aToB");
  assert.equal(got.removed, true);
});

test("flat box: pictures take in the spill, and the button shows the box alone", () => {
  assert.equal(thingFile({ kind: "flatbox", type: "flatbox-up", x: 0, y: 0 }), "object-flatbox-up");
  const spot = /** @type {const} */ ({ type: "flatbox-up", x: 2, y: 3 });
  const alone = { cols: 12, rows: 12, tiles: [{ ...RUN.tiles[1], x: 2, y: 7 }], spots: [spot] };
  const svg = trackSvg(alone, BREAKFAST);
  assert.ok(svg.includes('class="item-flatbox"') && svg.includes('class="item-cereal"'));
  const top = Number(/viewBox="([^"]+)"/.exec(svg)?.[1].split(" ")[1]);
  assert.ok(top <= 3 - 1.67 + 1e-9, String(top));
  const icon = itemIconSvg("flatbox", BREAKFAST);
  assert.ok(icon.includes('viewBox="-0.725 -1 1.45 2"'), icon.slice(0, 200));
  assert.ok(!icon.includes('class="item-cereal"'));
});
