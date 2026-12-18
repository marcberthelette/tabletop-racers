import assert from "node:assert/strict";
import test from "node:test";
import { emptyTrack, place, remove, sameTiles } from "../../src/game/builder.js";
import { writeCode } from "../../src/game/code.js";
import { generateLap } from "../../src/game/generate.js";
import { A_TO_B } from "../../src/game/tracks.js";
import { FORMAT, MAX_TRACKS, bestKey, createBests, createTracks } from "../../src/storage.js";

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
/** A valid loop no built-in track has. */
const KITCHEN = generateLap(1, emptyTrack());
const kitchen = { name: "Kitchen", mode: /** @type {const} */ ("laps"), track: KITCHEN };
/** Unfinished tracks: they have no code, so any number of them can be saved. */
const half = remove(KITCHEN, KITCHEN.tiles[0].x, KITCHEN.tiles[0].y);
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
    [tracks[0].id, tracks[0].name, tracks[0].mode, tracks[0].code],
    [saved, "Kitchen", "laps", writeCode(KITCHEN, "laps")],
  );
  assert.ok(sameTiles(tracks[0].track, KITCHEN));
  assert.deepEqual([broken, newer], [[], 0]);
  assert.ok([...store.items.keys()].every((k) => k.startsWith("tabletop-racers:")));
});

test("an unfinished track is saved too, so no work is lost", () => {
  const store = memory();
  id(tab(store).save({ name: "Half", mode: "laps", track: half }));
  const [saved] = tab(store).list().tracks;
  assert.ok(sameTiles(saved.track, half));
  assert.equal(saved.code, null);
});

test("name taken: another track saved as ' kitchen ' is refused and nothing is saved", () => {
  const store = memory();
  const tracks = tab(store);
  id(tracks.save(kitchen));
  const before = new Map(store.items);
  // Other tiles, so the name is what is refused (the same tiles would already exist).
  const other = { ...kitchen, track: half };
  assert.deepEqual(tracks.save({ ...other, name: " kitchen " }), { ok: false, reason: "taken" });
  assert.deepEqual(tracks.save({ ...other, name: "short LOOP" }), { ok: false, reason: "taken" });
  assert.deepEqual(tracks.save({ ...other, name: "  " }), { ok: false, reason: "name" });
  assert.deepEqual(store.items, before);
});

test("best times: renaming keeps them, and saving changed tiles keeps them with the old tiles", () => {
  const store = memory();
  const tracks = tab(store);
  const saved = id(tracks.save(kitchen));
  const key = bestKey(/** @type {string} */ (writeCode(KITCHEN, "laps")), "laps", 3);
  createBests(() => store).finish(key, 1200);
  assert.deepEqual(tracks.save({ ...kitchen, id: saved, name: "Big kitchen" }), {
    ok: true,
    id: saved,
    code: writeCode(KITCHEN, "laps"),
    same: true,
  });
  assert.equal(store.items.get(key), "1200");
  const changed = place(KITCHEN, 0, 0, "straight");
  id(tracks.save({ ...kitchen, id: saved, track: changed }));
  assert.equal(store.items.get(key), "1200", "kept with the old tiles");
});

test("two tabs: the same track saved from both holds the last save, with no refusal", () => {
  const store = memory();
  const saved = id(tab(store).save(kitchen));
  const one = tab(store);
  const two = tab(store);
  id(one.save({ ...kitchen, id: saved, track: place(KITCHEN, 11, 7, "curve") }));
  id(two.save({ ...kitchen, id: saved, track: place(KITCHEN, 11, 7, "straight") }));
  const { tracks } = tab(store).list();
  assert.equal(tracks.length, 1);
  assert.equal(tracks[0].track.tiles.find((t) => t.x === 11 && t.y === 7)?.type, "straight");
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
  assert.equal(off.existing(undefined, "laps", KITCHEN), null);
  assert.deepEqual(off.move(), []);
  assert.equal(store.items.size, 0);
});

test("older tab: saving over a track a newer version rewrote is refused and storage is unchanged", () => {
  const store = memory();
  const tracks = tab(store);
  const saved = id(tracks.save(kitchen));
  const key = `tabletop-racers:track:${saved}`;
  store.items.set(key, JSON.stringify({ version: FORMAT + 1, name: "Kitchen", shape: "new" }));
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
  for (let i = 0; i < MAX_TRACKS; i++)
    id(tracks.save({ ...kitchen, track: half, name: `Track ${i}` }));
  const before = new Map(store.items);
  assert.deepEqual(tracks.save({ ...kitchen, name: "One more" }), { ok: false, reason: "full" });
  assert.deepEqual(store.items, before);
  const first = tracks.list().tracks[0];
  id(tracks.save({ ...first, name: "Still fine" }));
});

test("copy: the next free name is offered, and nothing is saved until Save", () => {
  const store = memory();
  const tracks = tab(store);
  assert.equal(tracks.copyName("Short loop"), "Short loop copy");
  id(tracks.save({ ...kitchen, track: half, name: "Short loop copy" }));
  assert.equal(tracks.copyName("Short loop"), "Short loop copy 2");
  assert.equal(tracks.list().tracks.length, 1);
});

test("delete: a deleted track and its best times are gone", () => {
  const store = memory();
  const tracks = tab(store);
  const saved = id(tracks.save(kitchen));
  createBests(() => store).finish(
    bestKey(/** @type {string} */ (writeCode(KITCHEN, "laps")), "laps", 1),
    600,
  );
  assert.equal(tracks.remove(saved), true);
  assert.equal(store.items.size, 0);
});

test("broken save: skipped, kept, not counted, and gone once deleted", () => {
  const store = memory();
  const tracks = tab(store);
  id(tracks.save(kitchen));
  for (const [key, text] of [
    ["tabletop-racers:track:bad1", "{not json"],
    ["tabletop-racers:track:bad2", JSON.stringify({ version: FORMAT, name: "", tiles: [] })],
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
    JSON.stringify({ version: FORMAT + 1, name: "From the future" }),
  );
  id(tracks.save(kitchen));
  const { tracks: list, broken, newer } = tracks.list();
  assert.deepEqual([list.length, broken.length, newer], [1, 0, 1]);
  tracks.removeBroken();
  assert.ok(store.items.has("tabletop-racers:track:future"), "never deleted");
});

test("a track opened from a link is saved with its mark, and the mark comes back in the list", () => {
  const store = memory();
  const tracks = tab(store);
  const saved = id(tracks.save({ ...kitchen, name: "Shared track", from: "link" }));
  const listed = tracks.list().tracks.find((t) => t.id === saved);
  assert.equal(listed?.from, "link");
  assert.equal(tab(store).list().tracks[0].from, "link", "kept in storage");
  const own = id(tracks.save({ name: "Mine", mode: "laps", track: half }));
  assert.equal(tracks.list().tracks.find((t) => t.id === own)?.from, undefined);
  assert.equal(JSON.parse(String(store.getItem(`tabletop-racers:track:${saved}`))).version, FORMAT);
});

test("the mark stays while the track's code is the same, and goes with an edit to a new one", () => {
  const store = memory();
  const tracks = tab(store);
  const saved = id(tracks.save({ ...kitchen, name: "Shared track", from: "link" }));
  // Saved again unchanged, or renamed: still the linked track.
  id(tracks.save({ ...kitchen, id: saved, name: "Kitchen" }));
  assert.equal(tracks.list().tracks[0].from, "link");
  // Edited to another layout: the friend's own track.
  const other = generateLap(2, emptyTrack());
  id(tracks.save({ id: saved, name: "Kitchen", mode: "laps", track: other }));
  assert.equal(tracks.list().tracks[0].from, undefined);
});

test("the next name for a shared track is Shared track, then Shared track 2, and so on", () => {
  const store = memory();
  const tracks = tab(store);
  assert.equal(tracks.sharedName(), "Shared track");
  id(tracks.save({ ...kitchen, name: "Shared track", from: "link" }));
  assert.equal(tracks.sharedName(), "Shared track 2");
  id(tracks.save({ name: "Shared track 2", mode: "laps", track: generateLap(2, emptyTrack()) }));
  assert.equal(tracks.sharedName(), "Shared track 3");
});

test("Add tapped twice saves one track: the second save says it exists", () => {
  const store = memory();
  const tracks = tab(store);
  id(tracks.save({ ...kitchen, name: "Shared track", from: "link" }));
  const again = tracks.save({ ...kitchen, name: "Shared track 2", from: "link" });
  assert.deepEqual(again, { ok: false, reason: "exists", name: "Shared track" });
  assert.equal(tracks.list().tracks.length, 1);
});
