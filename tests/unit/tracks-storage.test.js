import assert from "node:assert/strict";
import test from "node:test";
import { emptyTrack, place, remove, sameTiles } from "../../src/game/builder.js";
import { writeCode } from "../../src/game/code.js";
import { generateLap } from "../../src/game/generate.js";
import { A_TO_B, TRACKS } from "../old-tracks.js";
import { mulberry32 } from "../../src/game/rng.js";
import { BREAKFAST_NAMES, readTrackName } from "../../src/game/track-names.js";
import {
  FORMAT,
  MAX_TRACKS,
  TABLE_FORMAT,
  bestKey,
  createBests,
  createTracks,
} from "../../src/storage.js";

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
    { builtIns: TRACKS },
  );
/** A valid loop no built-in track has. */
const KITCHEN = generateLap(1, emptyTrack(), { road: "skinny" });
const kitchen = { name: "Sticky Toast", mode: /** @type {const} */ ("laps"), track: KITCHEN };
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
    [saved, "Sticky Toast", "laps", writeCode(KITCHEN, "laps")],
  );
  assert.ok(sameTiles(tracks[0].track, KITCHEN));
  assert.deepEqual([broken, newer], [[], 0]);
  assert.ok([...store.items.keys()].every((k) => k.startsWith("tabletop-racers:")));
});

test("an unfinished track is saved too, so no work is lost", () => {
  const store = memory();
  id(tab(store).save({ name: "Soggy Spoon", mode: "laps", track: half }));
  const [saved] = tab(store).list().tracks;
  assert.ok(sameTiles(saved.track, half));
  assert.equal(saved.code, null);
});

test("name taken: another track saved as ' Sticky Toast ' is refused and nothing is saved", () => {
  const store = memory();
  const tracks = tab(store);
  id(tracks.save(kitchen));
  const before = new Map(store.items);
  // Other tiles, so the name is what is refused (the same tiles would already exist).
  const other = { ...kitchen, track: half };
  assert.deepEqual(tracks.save({ ...other, name: " Sticky Toast " }), {
    ok: false,
    reason: "taken",
  });
  // Other casing is not a name from the lists at all.
  assert.deepEqual(tracks.save({ ...other, name: "Sticky TOAST" }), { ok: false, reason: "name" });
  assert.deepEqual(tracks.save({ ...other, name: "  " }), { ok: false, reason: "name" });
  assert.deepEqual(store.items, before);
});

test("best times: renaming keeps them, and saving changed tiles keeps them with the old tiles", () => {
  const store = memory();
  const tracks = tab(store);
  const saved = id(tracks.save(kitchen));
  const key = bestKey(/** @type {string} */ (writeCode(KITCHEN, "laps")), "laps", 3);
  createBests(() => store).finish(key, 1200);
  assert.deepEqual(tracks.save({ ...kitchen, id: saved, name: "Big Jam" }), {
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
  store.items.set(
    key,
    JSON.stringify({ version: TABLE_FORMAT + 1, name: "Sticky Toast", shape: "new" }),
  );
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
    id(tracks.save({ ...kitchen, track: half, name: `${BREAKFAST_NAMES.prefixes[i]} Bowl` }));
  const before = new Map(store.items);
  assert.deepEqual(tracks.save({ ...kitchen, name: "Zippy Egg" }), { ok: false, reason: "full" });
  assert.deepEqual(store.items, before);
  const first = tracks.list().tracks[0];
  id(tracks.save({ ...first, name: "Fluffy Pan" }));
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
    ["Sticky Toast"],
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
    JSON.stringify({ version: TABLE_FORMAT + 1, name: "From the future" }),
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
  const saved = id(tracks.save({ ...kitchen, name: "Lucky Cup", from: "link" }));
  const listed = tracks.list().tracks.find((t) => t.id === saved);
  assert.equal(listed?.from, "link");
  assert.equal(tab(store).list().tracks[0].from, "link", "kept in storage");
  const own = id(tracks.save({ name: "Crispy Bagel", mode: "laps", track: half }));
  assert.equal(tracks.list().tracks.find((t) => t.id === own)?.from, undefined);
  assert.equal(JSON.parse(String(store.getItem(`tabletop-racers:track:${saved}`))).version, FORMAT);
});

test("the mark stays while the track's code is the same, and goes with an edit to a new one", () => {
  const store = memory();
  const tracks = tab(store);
  const saved = id(tracks.save({ ...kitchen, name: "Lucky Cup", from: "link" }));
  // Saved again unchanged, or renamed: still the linked track.
  id(tracks.save({ ...kitchen, id: saved, name: "Sticky Toast" }));
  assert.equal(tracks.list().tracks[0].from, "link");
  // Edited to another layout: the friend's own track.
  const other = generateLap(2, emptyTrack(), { road: "skinny" });
  id(tracks.save({ id: saved, name: "Sticky Toast", mode: "laps", track: other }));
  assert.equal(tracks.list().tracks[0].from, undefined);
});

test("Add tapped twice saves one track: the second save says it exists", () => {
  const store = memory();
  const tracks = tab(store);
  id(tracks.save({ ...kitchen, name: "Lucky Cup", from: "link" }));
  const again = tracks.save({ ...kitchen, name: "Wobbly Jar", from: "link" });
  assert.deepEqual(again, { ok: false, reason: "exists", name: "Lucky Cup" });
  assert.equal(tracks.list().tracks.length, 1);
});

/** Write a typed name into a saved entry, as an older version left it. */
const typed = (
  /** @type {ReturnType<typeof memory>} */ store,
  /** @type {string} */ trackId,
  /** @type {string} */ name,
) => {
  const key = `tabletop-racers:track:${trackId}`;
  store.items.set(key, JSON.stringify({ ...JSON.parse(String(store.items.get(key))), name }));
};

test("a name not made from the lists is refused, whatever the case or spaces", () => {
  const store = memory();
  const tracks = tab(store);
  for (const name of ["Kitchen", "Short loop", "Toast Sticky", "", "  ", "Sticky  Toast"]) {
    assert.deepEqual(tracks.save({ ...kitchen, name }), { ok: false, reason: "name" }, name);
  }
  assert.equal(store.items.size, 0);
  id(tracks.save({ ...kitchen, name: "  Sticky Toast Run " }));
  assert.equal(tracks.list().tracks[0].name, "Sticky Toast Run", "outer spaces are dropped");
});

test("a typed name an older version saved still reads, even at 31 characters", () => {
  const store = memory();
  const tracks = tab(store);
  const saved = id(tracks.save(kitchen));
  typed(store, saved, "x".repeat(31));
  assert.equal(tracks.list().tracks[0].name, "x".repeat(31));
  assert.deepEqual(tracks.list().broken, []);
  typed(store, saved, "   ");
  assert.deepEqual(tracks.list().broken, [`tabletop-racers:track:${saved}`]);
});

test("a free name is not a built-in or saved name, and nothing is saved by asking", () => {
  const store = memory();
  const tracks = tab(store);
  id(tracks.save({ ...kitchen, name: "Big Jam" }));
  const noon = () => 0; // always the first words: "Sticky Bowl ..." style, which the first draw takes
  const first = tracks.freeName(noon);
  assert.notEqual(readTrackName(first), null);
  assert.notEqual(first.toLowerCase(), "big jam");
  assert.equal(tracks.list().tracks.length, 1);
  for (let i = 0; i < 30; i++) {
    const name = tracks.freeName(mulberry32(i));
    assert.notEqual(name.toLowerCase(), "big jam");
  }
});

test("saving over a track another tab deleted makes a new track and says so", () => {
  const store = memory();
  const saved = id(tab(store).save(kitchen));
  tab(store).remove(saved);
  const result = tab(store).save({ ...kitchen, id: saved, name: "Big Jam" });
  assert.ok(result.ok);
  assert.equal(/** @type {{ gone?: boolean }} */ (result).gone, true);
  assert.notEqual(/** @type {{ id: string }} */ (result).id, saved);
  assert.equal(tab(store).list().tracks.length, 1);
});

test("old names are renamed once: ids, codes, times and ghosts stay, and the notice has every pair", () => {
  const store = memory();
  const tracks = tab(store);
  const a = id(tracks.save({ ...kitchen, name: "Crispy Bagel" }));
  const b = id(
    tracks.save({
      name: "Wobbly Jar",
      mode: "laps",
      track: generateLap(2, emptyTrack(), { road: "skinny" }),
    }),
  );
  const c = id(tracks.save({ name: "Soggy Spoon", mode: "laps", track: half }));
  typed(store, a, "Mine");
  typed(store, b, "Zoom 2");
  typed(store, c, "Test");
  const key = bestKey(/** @type {string} */ (writeCode(KITCHEN, "laps")), "laps", 3);
  createBests(() => store).finish(key, 1200);
  store.items.set("tabletop-racers:ghost:keep", "ghost");
  const before = tracks.list().tracks.map(({ id, code }) => ({ id, code }));

  const changed = tab(store).renameOld(mulberry32(1));
  assert.deepEqual(changed.map((c) => c.old).sort(), ["Mine", "Test", "Zoom 2"]);
  const after = tab(store).list().tracks;
  assert.deepEqual(
    after.map(({ id, code }) => ({ id, code })).sort((x, y) => x.id.localeCompare(y.id)),
    before.sort((x, y) => x.id.localeCompare(y.id)),
  );
  for (const t of after) assert.notEqual(readTrackName(t.name), null, t.name);
  assert.equal(new Set(after.map((t) => t.name.toLowerCase())).size, 3, "no two share a name");
  assert.deepEqual(changed.map((c) => c.name).sort(), after.map((t) => t.name).sort());
  assert.equal(store.items.get(key), "1200");
  assert.equal(store.items.get("tabletop-racers:ghost:keep"), "ghost");
  assert.equal(after.find((t) => t.id === c)?.code, null, "unfinished stays unfinished");

  // A second load changes nothing and lists nothing.
  const written = new Map(store.items);
  assert.deepEqual(tab(store).renameOld(mulberry32(2)), []);
  assert.deepEqual(store.items, written);
});

test("a name that already reads is left alone, and a removed word renames its tracks", () => {
  const store = memory();
  const tracks = tab(store);
  id(tracks.save({ ...kitchen, name: "Sticky Toast Run" }));
  assert.deepEqual(tracks.renameOld(mulberry32(1)), []);
  const lists = {
    ...BREAKFAST_NAMES,
    nouns: BREAKFAST_NAMES.nouns.filter((w) => w !== "Toast"),
  };
  const changed = tracks.renameOld(mulberry32(1), lists);
  assert.deepEqual(
    changed.map((c) => c.old),
    ["Sticky Toast Run"],
  );
  assert.notEqual(readTrackName(changed[0].name, lists), null);
});

test("a rename never takes a built-in name or another track's, and keeps the link mark", () => {
  const store = memory();
  const tracks = tab(store);
  const linked = id(tracks.save({ ...kitchen, from: "link" }));
  typed(store, linked, "Mine");
  const other = id(
    tracks.save({
      name: "Big Jam",
      mode: "laps",
      track: generateLap(2, emptyTrack(), { road: "skinny" }),
    }),
  );
  const [change] = tracks.renameOld(() => 0.5);
  assert.equal(change.old, "Mine");
  assert.notEqual(change.name.toLowerCase(), "big jam");
  const listed = tracks.list().tracks;
  assert.equal(listed.find((t) => t.id === linked)?.from, "link");
  assert.equal(listed.find((t) => t.id === other)?.name, "Big Jam");
});

test("a failed write loses nothing: the old names stay and the next load renames", () => {
  const store = memory();
  const saved = id(tab(store).save(kitchen));
  typed(store, saved, "Mine");
  let failing = true;
  const flaky = {
    ...store,
    get length() {
      return store.length;
    },
    key: store.key,
    getItem: store.getItem,
    removeItem: store.removeItem,
    setItem(/** @type {string} */ key, /** @type {string} */ value) {
      if (failing) throw new Error("full");
      store.setItem(key, value);
    },
  };
  const before = new Map(store.items);
  assert.deepEqual(createTracks(() => flaky).renameOld(mulberry32(1)), []);
  assert.deepEqual(store.items, before);
  failing = false;
  assert.equal(createTracks(() => flaky).renameOld(mulberry32(1)).length, 1);
});

test("two tabs loading at once rename a track once: the second finds it already renamed", () => {
  const store = memory();
  const saved = id(tab(store).save(kitchen));
  typed(store, saved, "Mine");
  const one = tab(store);
  const two = tab(store);
  const first = one.renameOld(mulberry32(1));
  const second = two.renameOld(mulberry32(9));
  assert.equal(first.length, 1);
  assert.deepEqual(second, []);
  assert.equal(tab(store).list().tracks[0].name, first[0].name);
});

test("a track a newer version wrote, or one that cannot be read, is not renamed", () => {
  const store = memory();
  store.items.set(
    "tabletop-racers:track:n",
    JSON.stringify({ version: TABLE_FORMAT + 1, name: "Mine" }),
  );
  store.items.set("tabletop-racers:track:b", "{ nope");
  const before = new Map(store.items);
  assert.deepEqual(tab(store).renameOld(mulberry32(1)), []);
  assert.deepEqual(store.items, before);
  const off = createTracks(() => {
    throw new Error("off");
  });
  assert.deepEqual(off.renameOld(mulberry32(1)), []);
  assert.equal(off.freeName(mulberry32(1)).length > 0, true);
});
