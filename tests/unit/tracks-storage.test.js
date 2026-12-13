import assert from "node:assert/strict";
import test from "node:test";
import { place, remove } from "../../src/game/builder.js";
import { VERSION } from "../../src/game/track.js";
import { A_TO_B, SHORT_LOOP, TRACKS } from "../../src/game/tracks.js";
import { MAX_TRACKS, bestKey, createBests, createTracks, savedTrackId } from "../../src/storage.js";

/** A stand-in for the browser's localStorage, shared by every "tab" made from it. */
const memory = () => {
  /** @type {Map<string, string>} */
  const items = new Map();
  return {
    items,
    get length() {
      return items.size;
    },
    key: (/** @type {number} */ i) => [...items.keys()][i] ?? null,
    getItem: (/** @type {string} */ key) => items.get(key) ?? null,
    setItem: (/** @type {string} */ key, /** @type {string} */ value) => void items.set(key, value),
    removeItem: (/** @type {string} */ key) => void items.delete(key),
  };
};
let counter = 0;
/** A tab: its own view of the shared storage, with ids that never clash. */
const tab = (/** @type {ReturnType<typeof memory>} */ store) =>
  createTracks(
    () => store,
    () => `t${++counter}`,
  );
const kitchen = { name: "Kitchen", mode: /** @type {const} */ ("laps"), track: SHORT_LOOP };
/** @param {{ ok: boolean }} result */
const id = (result) => {
  assert.ok(result.ok, JSON.stringify(result));
  return /** @type {{ id: string }} */ (/** @type {unknown} */ (result)).id;
};

test("save and reopen: a saved track comes back with the same name, mode and tiles", () => {
  const store = memory();
  const saved = id(tab(store).save(kitchen));
  const { tracks, broken, newer } = tab(store).list();
  assert.equal(tracks.length, 1);
  assert.deepEqual(
    { ...tracks[0], track: { ...tracks[0].track } },
    { id: saved, name: "Kitchen", mode: "laps", track: SHORT_LOOP },
  );
  assert.deepEqual([broken, newer], [[], 0]);
  assert.ok([...store.items.keys()].every((k) => k.startsWith("tabletop-racers:")));
});

test("an unfinished track is saved too, so no work is lost", () => {
  const store = memory();
  const half = remove(SHORT_LOOP, 5, 0);
  id(tab(store).save({ name: "Half", mode: "laps", track: half }));
  assert.equal(tab(store).list().tracks[0].track.tiles.length, half.tiles.length);
});

test("name taken: another track saved as ' kitchen ' is refused and nothing is saved", () => {
  const store = memory();
  const tracks = tab(store);
  id(tracks.save(kitchen));
  const before = new Map(store.items);
  assert.deepEqual(tracks.save({ ...kitchen, name: " kitchen " }), { ok: false, reason: "taken" });
  assert.deepEqual(tracks.save({ ...kitchen, name: "short LOOP" }), { ok: false, reason: "taken" });
  assert.deepEqual(tracks.save({ ...kitchen, name: "  " }), { ok: false, reason: "name" });
  assert.deepEqual(store.items, before);
});

test("best times: renaming keeps them; saving changed tiles clears them, after a warning", () => {
  const store = memory();
  const tracks = tab(store);
  const saved = id(tracks.save(kitchen));
  const key = bestKey(savedTrackId(saved), "laps", 3);
  createBests(() => store).finish(key, 1200);
  const other = bestKey("short-loop", "laps", 3);
  createBests(() => store).finish(other, 900);

  assert.equal(tracks.clearsBests(saved, SHORT_LOOP), false);
  assert.deepEqual(tracks.save({ ...kitchen, id: saved, name: "Big kitchen" }), {
    ok: true,
    id: saved,
    cleared: false,
  });
  assert.equal(store.items.get(key), "1200");

  const changed = place(SHORT_LOOP, 3, 2, "straight");
  assert.equal(tracks.clearsBests(saved, changed), true, "warn before saving");
  assert.deepEqual(tracks.save({ ...kitchen, id: saved, track: changed }), {
    ok: true,
    id: saved,
    cleared: true,
  });
  assert.equal(store.items.has(key), false);
  assert.equal(store.items.get(other), "900", "other tracks keep theirs");
  assert.equal(tracks.clearsBests(saved, SHORT_LOOP), false, "no best time left to lose");
});

test("two tabs: the same track saved from both holds the last save, with no refusal", () => {
  const store = memory();
  const saved = id(tab(store).save(kitchen));
  const one = tab(store);
  const two = tab(store);
  id(one.save({ ...kitchen, id: saved, track: place(SHORT_LOOP, 3, 2, "curve") }));
  id(two.save({ ...kitchen, id: saved, track: place(SHORT_LOOP, 3, 2, "straight") }));
  const { tracks } = tab(store).list();
  assert.equal(tracks.length, 1);
  assert.equal(tracks[0].track.tiles.find((t) => t.x === 3 && t.y === 2)?.type, "straight");
});

test("save fails: storage that refuses writes or is off says so and changes nothing", () => {
  const store = memory();
  const refusing = {
    ...store,
    length: 0,
    setItem: () => {
      throw new Error("full");
    },
  };
  assert.deepEqual(
    createTracks(
      () => refusing,
      () => "x",
    ).save(kitchen),
    { ok: false, reason: "failed" },
  );
  const off = createTracks(
    () => {
      throw new Error("off");
    },
    () => "x",
  );
  assert.deepEqual(off.save(kitchen), { ok: false, reason: "failed" });
  assert.deepEqual(off.list(), { tracks: [], broken: [], newer: 0 });
  assert.equal(off.remove("x"), false);
  assert.equal(off.clearsBests("x", SHORT_LOOP), false);
  assert.equal(store.items.size, 0);
});

test("older tab: saving over a track a newer version rewrote is refused and storage is unchanged", () => {
  const store = memory();
  const tracks = tab(store);
  const saved = id(tracks.save(kitchen));
  const key = `tabletop-racers:track:${saved}`;
  store.items.set(key, JSON.stringify({ version: VERSION + 1, name: "Kitchen", shape: "new" }));
  const before = new Map(store.items);
  assert.deepEqual(tracks.save({ ...kitchen, id: saved, track: A_TO_B }), {
    ok: false,
    reason: "newer",
  });
  assert.deepEqual(store.items, before);
});

test("full: past 50 saved tracks, saving says the list is full and nothing is lost", () => {
  const store = memory();
  const tracks = tab(store);
  for (let i = 0; i < MAX_TRACKS; i++) id(tracks.save({ ...kitchen, name: `Track ${i}` }));
  const before = new Map(store.items);
  assert.deepEqual(tracks.save({ ...kitchen, name: "One more" }), { ok: false, reason: "full" });
  assert.deepEqual(store.items, before);
  const first = tracks.list().tracks[0];
  id(tracks.save({ ...first, name: "Still fine" }));
});

test("copy built-in: a new editable track with the same tiles; the built-in is unchanged", () => {
  const store = memory();
  const tracks = tab(store);
  const before = JSON.stringify(TRACKS);
  const builtIn = TRACKS[0];
  const copied = id(tracks.copy(builtIn));
  const again = id(tracks.copy(builtIn));
  const list = tracks.list().tracks;
  assert.deepEqual(
    list.map((t) => [t.id, t.name, t.mode]),
    [
      [copied, "Short loop copy", "laps"],
      [again, "Short loop copy 2", "laps"],
    ],
  );
  assert.deepEqual(list[0].track.tiles, builtIn.track.tiles);
  assert.equal(JSON.stringify(TRACKS), before);
});

test("delete: a deleted track and its best times are gone", () => {
  const store = memory();
  const tracks = tab(store);
  const saved = id(tracks.save(kitchen));
  createBests(() => store).finish(bestKey(savedTrackId(saved), "laps", 1), 600);
  assert.equal(tracks.remove(saved), true);
  assert.equal(store.items.size, 0);
});

test("broken save: skipped, kept, not counted, and gone once deleted", () => {
  const store = memory();
  const tracks = tab(store);
  id(tracks.save(kitchen));
  for (const [key, text] of [
    ["tabletop-racers:track:bad1", "{not json"],
    ["tabletop-racers:track:bad2", JSON.stringify({ version: VERSION, name: "", tiles: [] })],
    [
      "tabletop-racers:track:bad3",
      JSON.stringify({ ...JSON.parse(store.items.values().next().value ?? "{}"), mode: "drift" }),
    ],
  ]) {
    store.items.set(key, text);
  }
  const { tracks: list, broken } = tracks.list();
  assert.deepEqual(
    list.map((t) => t.name),
    ["Kitchen"],
  );
  assert.equal(broken.length, 3);
  assert.equal(store.items.size, 4, "kept in storage");
  assert.equal(tracks.removeBroken(), true);
  assert.deepEqual(tracks.list().broken, []);
  assert.equal(store.items.size, 1);
});

test("newer save: skipped and kept, reported apart from broken ones, and not counted", () => {
  const store = memory();
  const tracks = tab(store);
  store.items.set(
    "tabletop-racers:track:future",
    JSON.stringify({ version: VERSION + 1, name: "From the future" }),
  );
  id(tracks.save(kitchen));
  const { tracks: list, broken, newer } = tracks.list();
  assert.deepEqual([list.length, broken.length, newer], [1, 0, 1]);
  tracks.removeBroken();
  assert.ok(store.items.has("tabletop-racers:track:future"), "never deleted");
});
