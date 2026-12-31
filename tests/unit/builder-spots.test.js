// Editing spots, the two switches and what a track keeps of them in the builder (spec 30-05).
import assert from "node:assert/strict";
import test from "node:test";
import {
  dragSpot,
  emptyTrack,
  flip,
  itemsKey,
  move,
  place,
  remove,
  resurfaced,
  sameEdit,
  sameTiles,
  saveCase,
  setOption,
  tapSpot,
  turn,
  uncover,
} from "../../src/game/builder.js";
import { generateLap } from "../../src/game/generate.js";
import { trackId } from "../../src/game/layers.js";
import { guide, placeStart } from "../../src/game/guide.js";
import { emptyHistory, record, undo } from "../../src/game/history.js";
import { checkTrack } from "../../src/game/track.js";
import { TRACKS } from "../../src/game/tracks.js";
import { SPOT_FORMAT, createTracks, isTrackCode } from "../../src/storage.js";

const LOOP = TRACKS[1].track;
const straight = LOOP.tiles.find((t) => t.type === "straight");
const line = LOOP.tiles.find((t) => t.type === "startFinish");
/** A point off the road of no line piece. */
const FREE = { x: 0.5, y: 0.5 };

/** Tap a point with `kind`, which must be taken. */
function tap(track, kind, { x, y }) {
  const result = tapSpot(track, "laps", kind, x, y);
  assert.equal(result.ok, true);
  return result.track;
}

test("a tap drops the smallest size at the nearest half tile, then goes up, then removes", () => {
  let track = tap(LOOP, "honey", { x: 2.6, y: 3.2 });
  assert.deepEqual(track.spots, [{ type: "honey-s", x: 2.5, y: 3 }]);
  for (const type of ["honey-m", "honey-l"]) {
    track = tap(track, "honey", { x: 2.5, y: 3.1 });
    assert.deepEqual(track.spots, [{ type, x: 2.5, y: 3 }]);
  }
  assert.equal("spots" in tap(track, "honey", { x: 2.5, y: 3 }), false);
  assert.deepEqual(tap(tap(LOOP, "cup", FREE), "cup", FREE), LOOP);
});

test("another kind replaces with its smallest; half a tile away places a new one", () => {
  const honey = tap(tap(LOOP, "honey", FREE), "honey", FREE);
  assert.deepEqual(tap(honey, "milk", FREE).spots, [{ type: "milk-s", ...FREE }]);
  assert.equal(tap(honey, "milk", { x: 1, y: 0.5 }).spots.length, 2);
});

test("the nearest spot changes, then the one on top", () => {
  const two = {
    ...LOOP,
    spots: [
      { type: "honey-s", x: 1, y: 1 },
      { type: "milk-s", x: 1.5, y: 1 },
    ],
  };
  assert.deepEqual(
    tap(two, "milk", { x: 1.3, y: 1 }).spots.map((s) => s.type),
    ["honey-s", "milk-m"],
  );
  // As far from both: the later one in saved order is drawn over the other.
  assert.deepEqual(
    tap(two, "honey", { x: 1.25, y: 1 }).spots.map((s) => s.type),
    ["honey-s", "honey-s"],
  );
});

test("points stay on the table, and 40 spots are the most", () => {
  assert.deepEqual(tap(emptyTrack(), "milk", { x: 12.2, y: -0.2 }).spots[0], {
    type: "milk-s",
    x: 12,
    y: 0,
  });
  const spots = Array.from({ length: 40 }, (_, i) => ({ type: "cup", x: i % 10, y: (i / 10) | 0 }));
  const full = { ...emptyTrack(), spots };
  assert.deepEqual(tapSpot(full, "laps", "honey", 11.5, 7.5), { ok: false, reason: "full" });
});

test("a cup or heap is refused on the start piece and its edge; a spill is not", () => {
  const middle = { x: line.x + 0.5, y: line.y + 0.5 };
  for (const kind of ["cup", "cereal"]) {
    assert.deepEqual(tapSpot(LOOP, "laps", kind, middle.x, middle.y), {
      ok: false,
      reason: "line",
    });
    assert.deepEqual(tapSpot(LOOP, "laps", kind, line.x, line.y), { ok: false, reason: "line" });
  }
  assert.equal(tap(LOOP, "honey", middle).spots.length, 1);
  const honey = tap(LOOP, "honey", middle);
  assert.deepEqual(tapSpot(honey, "laps", "cup", middle.x, middle.y), {
    ok: false,
    reason: "line",
  });
  // One from a link stays hidden, and a tap removes it whatever is picked.
  const linked = { ...LOOP, spots: [{ type: "cup", ...middle }] };
  assert.equal("spots" in tap(linked, "honey", middle), false);
});

test("a pitcher is refused in the middle of the road, and taken beside it (issue 539)", () => {
  // Clear of the start piece, which a pitcher next to it would reach (spec 39-01).
  const far = LOOP.tiles.find(
    (t) => t.type === "straight" && Math.hypot(t.x - line.x, t.y - line.y) > 1,
  );
  const road = { x: far.x + 0.5, y: far.y + 0.5 };
  const refused = { ok: false, reason: "road" };
  assert.deepEqual(tapSpot(LOOP, "laps", "cup", road.x, road.y), refused);
  assert.equal(tap(LOOP, "cereal", road).spots.length, 1);
  const beside = tap(LOOP, "cup", FREE);
  assert.deepEqual(dragSpot(beside, "laps", beside.spots[0], road), refused);
  // One on the road from an older track or a link is there until a tap takes it.
  const linked = { ...LOOP, spots: [{ type: "cup", ...road }] };
  assert.equal("spots" in tap(linked, "cup", road), false);
});

test("a tap on a boost pad's arrows with no spot there removes the pad", () => {
  const padded = {
    ...LOOP,
    tiles: LOOP.tiles.map((t) => (t === straight ? { ...t, item: "boost" } : t)),
  };
  const next = tap(padded, "honey", { x: straight.x + 0.6, y: straight.y + 0.5 });
  assert.equal(
    next.tiles.some((t) => t.item),
    false,
  );
  assert.equal("spots" in next, false);
});

test("a dragged spot moves, replaces one it lands on, and goes when dragged off", () => {
  const two = {
    ...LOOP,
    spots: [
      { type: "honey-s", x: 1, y: 1 },
      { type: "milk-s", x: 3, y: 1 },
    ],
  };
  const moved = dragSpot(two, "laps", two.spots[0], { x: 2.9, y: 1.1 });
  assert.deepEqual(moved.ok && moved.track.spots, [{ type: "honey-s", x: 3, y: 1 }]);
  const off = dragSpot(two, "laps", two.spots[0], null);
  assert.deepEqual(off.ok && off.track.spots, [two.spots[1]]);
  const cup = { ...LOOP, spots: [{ type: "cup", ...FREE }] };
  assert.deepEqual(dragSpot(cup, "laps", cup.spots[0], { x: line.x, y: line.y }), {
    ok: false,
    reason: "line",
  });
});

test("a start piece moved under a cup removes it, and only a newly covered one", () => {
  const start = placeStart(emptyTrack(), 2, 2);
  const track = {
    ...start,
    spots: [
      { type: "cup", x: 2.5, y: 2.5 },
      { type: "cup", x: 6.5, y: 5.5 },
      { type: "honey-s", x: 6.5, y: 5 },
    ],
  };
  const after = move(track, 2, 2, 6, 5);
  const result = uncover(track, after, "laps");
  assert.equal(result.removed, true);
  assert.deepEqual(
    result.track.spots.map((s) => [s.type, s.x]),
    [
      ["cup", 2.5],
      ["honey-s", 6.5],
    ],
  );
  assert.equal(uncover(track, track, "laps").removed, false);
});

test("piece edits keep the switches and spots; step by step does too", () => {
  const extras = { open: true, boosts: true, spots: [{ type: "honey-s", x: 1, y: 1 }] };
  const kept = (track) => ({ open: track.open, boosts: track.boosts, spots: track.spots });
  const track = { ...LOOP, ...extras };
  for (const next of [
    place(track, 0, 0, "straight"),
    remove(track, straight.x, straight.y),
    turn({ ...track, tiles: [straight] }, straight.x, straight.y),
    move(track, straight.x, straight.y, 0, 0),
    flip({ ...track, tiles: [{ x: 0, y: 0, type: "widen", rotation: 0 }] }, 0, 0),
  ]) {
    assert.deepEqual(kept(next), extras);
  }
  const started = placeStart({ ...emptyTrack(), ...extras }, 3, 3);
  assert.deepEqual(kept(started), extras);
  const found = guide(started);
  assert.equal(found.state, "open");
  assert.deepEqual(kept(found.choices[0].track), extras);
});

test("Generate keeps the switches and drops the spots", () => {
  const before = { ...LOOP, open: true, spots: [{ type: "honey-s", x: 1, y: 1 }] };
  const made = generateLap(7, before);
  assert.equal(made.open, true);
  assert.equal(made.boosts, undefined);
  assert.equal(made.spots, undefined);
  assert.equal(checkTrack(made, "laps").ok, true);
});

test("a switch or a spot is an edit: unsaved, a changed track on Save, and undone", () => {
  for (const changed of [
    setOption(LOOP, "open", true),
    setOption(LOOP, "boosts", true),
    tap(LOOP, "honey", FREE),
  ]) {
    assert.equal(sameTiles(LOOP, changed), false);
    assert.equal(sameEdit(LOOP, changed), false);
    assert.notEqual(itemsKey(changed), itemsKey(LOOP));
    assert.equal(
      saveCase({ id: "a", mode: "laps", track: LOOP }, { mode: "laps", track: changed }),
      "changed",
    );
    const history = record(
      emptyHistory(),
      { mode: "laps", track: LOOP },
      { mode: "laps", track: changed },
    );
    assert.equal(undo(history, { mode: "laps", track: changed }).state.track, LOOP);
  }
  assert.deepEqual(setOption(setOption(LOOP, "open", true), "open", false), LOOP);
  assert.equal(itemsKey(LOOP), "");
});

test("a published layout is resurfaced by its surfaces when raceable, else by what lies on it", () => {
  const was = { mode: "laps", track: LOOP };
  assert.equal(resurfaced(was, was), false);
  assert.equal(resurfaced(was, { mode: "laps", track: tap(LOOP, "honey", FREE) }), true);
  // Half done: the same things on it keep the link.
  const half = remove(LOOP, straight.x, straight.y);
  assert.equal(resurfaced(was, { mode: "laps", track: half }), false);
  assert.equal(resurfaced(was, { mode: "laps", track: setOption(half, "open", true) }), true);
});

test("spots and switches are saved in format 6 and read back, finished or not", () => {
  const items = new Map();
  const store = {
    getItem: (/** @type {string} */ k) => items.get(k) ?? null,
    setItem: (/** @type {string} */ k, /** @type {string} */ v) => void items.set(k, v),
    removeItem: (/** @type {string} */ k) => void items.delete(k),
    key: (/** @type {number} */ i) => [...items.keys()][i] ?? null,
    get length() {
      return items.size;
    },
  };
  let ids = 0;
  const tracks = createTracks(
    () => store,
    () => `k${ids++}`,
  );
  const extras = { open: true, boosts: true, spots: [{ type: "honey-s", x: 1, y: 1 }] };
  const whole = { ...LOOP, ...extras };
  const half = { ...remove(LOOP, straight.x, straight.y), ...extras };
  assert.equal(tracks.save({ name: "Sticky Toast", mode: "laps", track: whole }).ok, true);
  assert.equal(tracks.save({ name: "Crunchy Spoon", mode: "laps", track: half }).ok, true);
  assert.deepEqual(
    [...items.values()].map((v) => JSON.parse(v).version),
    [SPOT_FORMAT, SPOT_FORMAT],
  );
  const read = tracks.list().tracks;
  assert.equal(read.length, 2);
  for (const t of read) {
    assert.deepEqual({ open: t.track.open, boosts: t.track.boosts, spots: t.track.spots }, extras);
  }
  assert.equal(isTrackCode(/** @type {string} */ (trackId(whole, "laps"))), true);
});
