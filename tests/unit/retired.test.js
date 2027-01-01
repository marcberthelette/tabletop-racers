// Saved tracks with the old spills and objects (spec 30-08): kept, marked, repaired on Save.
import { writeGhost } from "../../src/game/ghost.js";
import assert from "node:assert/strict";
import test from "node:test";
import { boxOf, writeCode } from "../../src/game/code.js";
import { isRetiredId, trackId } from "../../src/game/layers.js";
import { makeLink, readLink } from "../../src/game/link.js";
import { SHORT_LOOP, TRACKS } from "../old-tracks.js";
import {
  MAX_TRACKS,
  createAccount,
  createGhosts,
  createTracks,
  ghostKey,
} from "../../src/storage.js";

const LOOP = TRACKS[1].track;
const CODE = String(writeCode(LOOP, "laps"));
/** Honey and a boost pad, as an older game wrote them on the first two pieces after the start. */
const HONEY = `${CODE}.S1BI`;
const NAME = "Sticky Toast";
const at = boxOf(LOOP);
const ENTRY = `tabletop-racers:track:old`;

const memory = (/** @type {Record<string, string>} */ start = {}) => {
  const items = new Map(Object.entries(start));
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
const old = (/** @type {Record<string, unknown>} */ extra = {}) =>
  JSON.stringify({
    version: 5,
    name: NAME,
    mode: "laps",
    code: CODE,
    cols: LOOP.cols,
    rows: LOOP.rows,
    x: at.x,
    y: at.y,
    layers: "S1BI",
    ...extra,
  });
let ids = 0;
const tab = (/** @type {ReturnType<typeof memory>} */ store) =>
  createTracks(
    () => store,
    () => `r${++ids}`,
    { builtIns: TRACKS },
  );

test("an old track is listed as retired, without its old items and with its boost pad", () => {
  const store = memory({ [ENTRY]: old() });
  const { tracks, broken, newer } = tab(store).list();
  assert.deepEqual([broken.length, newer], [0, 0]);
  const [t] = tracks;
  assert.equal(t.retired, true);
  assert.equal(t.code, null);
  assert.deepEqual(
    t.track.tiles.filter((x) => x.item).map((x) => x.item),
    ["boost"],
  );
  assert.equal(isRetiredId(HONEY), true);
  assert.equal(isRetiredId(CODE), false);
});

test("an unfinished track with old items is retired too", () => {
  const tiles = LOOP.tiles.slice(1).map((t, i) => (i === 3 ? { ...t, item: "cupLeft" } : t));
  const store = memory({
    [ENTRY]: JSON.stringify({ version: 5, name: NAME, mode: "laps", tiles, cols: 12, rows: 8 }),
  });
  assert.equal(tab(store).list().tracks[0].retired, true);
});

test("nothing but Save or Delete rewrites it: not loading, renaming or a server answer", () => {
  const store = memory({ [ENTRY]: old({ name: "typed by hand", pub: HONEY }) });
  const tracks = tab(store);
  const before = store.getItem(ENTRY);
  tracks.move();
  tracks.renameOld(() => 0.5);
  tracks.unlink("old");
  tracks.adopt(HONEY, "Crunchy Spoon", "old");
  assert.equal(tracks.update("old", CODE).ok, false);
  tracks.removeBroken();
  assert.equal(store.getItem(ENTRY), before);
  // Its name stays taken, though a published layout may claim another.
  assert.equal(tracks.claimName("typed by hand", undefined).free, false);
  assert.equal(store.getItem(ENTRY), before);
});

test("Save replaces it with the fixed track, unpublished, keeping the from-a-link mark", () => {
  const store = memory({ [ENTRY]: old({ pub: HONEY, from: "link" }) });
  const tracks = tab(store);
  const [t] = tracks.list().tracks;
  const result = tracks.save({ id: t.id, name: NAME, mode: t.mode, track: t.track });
  assert.ok(result.ok && result.id === "old");
  const [now, ...others] = tracks.list().tracks;
  assert.equal(others.length, 0);
  assert.equal(now.retired, undefined);
  assert.equal(now.from, "link");
  assert.equal(now.pub, undefined);
  assert.equal(now.code, trackId(t.track, "laps"));
});

test("a fixed track that equals another is refused, and the old one stays", () => {
  const store = memory({ [ENTRY]: old({ layers: "S1B" }) });
  const tracks = tab(store);
  const [t] = tracks.list().tracks;
  const result = tracks.save({ id: t.id, name: NAME, mode: t.mode, track: t.track });
  assert.deepEqual(result, { ok: false, reason: "exists", name: TRACKS[1].name });
  assert.equal(tracks.list().tracks[0].retired, true);
});

test("it counts toward the 50, and Delete takes the times and ghosts under its old id", () => {
  const ghost = ghostKey(HONEY, "laps", 3);
  const best = `tabletop-racers:best:${HONEY}:laps:3`;
  const store = memory({ [ENTRY]: old(), [ghost]: "g", [best]: "900" });
  const tracks = tab(store);
  assert.equal(MAX_TRACKS, 50);
  assert.equal(tracks.list().tracks.length, 1);
  assert.equal(tracks.remove("old"), true);
  assert.deepEqual([...store.items.keys()], []);
});

test("owed tries, a frozen batch and unsent times for retired ids are dropped", () => {
  const store = memory({
    "tabletop-racers:account": JSON.stringify({
      v: 1,
      id: "x",
      owed: { [`${HONEY}:laps:3`]: 2, [`${CODE}:laps:3`]: 1 },
      batch: {
        send: "s",
        tries: [
          { key: `${HONEY}:laps:3`, count: 1 },
          { key: `${CODE}:laps:3`, count: 4 },
        ],
      },
    }),
    [`tabletop-racers:best:${HONEY}:laps:3`]: "900",
    [`tabletop-racers:best:${CODE}:laps:3`]: "800",
    [`tabletop-racers:ghost:${CODE}:laps:3`]: writeGhost(
      { time: 800, samples: new Int16Array(1604) },
      1,
    ),
  });
  const account = createAccount(() => store, {
    newId: () => "x",
    newName: () => "Goofy Taco",
    isName: () => true,
    passes: () => true,
    builtIns: TRACKS,
  });
  assert.deepEqual(account.get().owed, { [`${CODE}:laps:3`]: 1 });
  assert.deepEqual(account.get().batch, {
    send: "s",
    tries: [{ key: `${CODE}:laps:3`, count: 4 }],
  });
  assert.deepEqual(
    account.unsent().map((r) => r.code),
    [CODE],
  );
});

test("when storage is full, the ghosts of retired ids go first", () => {
  const store = memory();
  const kept = createGhosts(() => store, 1500);
  const samples = new Int16Array(204);
  const plain = ghostKey(String(writeCode(SHORT_LOOP, "laps")), "laps", 3);
  assert.equal(kept.finish(plain, 100, samples), true);
  assert.equal(kept.finish(ghostKey(HONEY, "laps", 3), 100, samples), true);
  assert.equal(kept.finish(ghostKey(CODE, "laps", 3), 100, samples), true);
  assert.notEqual(store.getItem(plain), null);
  assert.equal(store.getItem(ghostKey(HONEY, "laps", 3)), null);
});

test("a link with a cup is retired", () => {
  const read = readLink(makeLink("", CODE, "S1G").slice(1));
  assert.deepEqual(read, {
    ok: false,
    reason: "retired",
    track: read && "track" in read && read.track,
  });
});
