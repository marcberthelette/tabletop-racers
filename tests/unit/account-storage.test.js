import assert from "node:assert/strict";
import test from "node:test";
import { boxOf, writeCode } from "../../src/game/code.js";
import { writeGhost } from "../../src/game/ghost.js";
import { SHORT_LOOP } from "../../src/game/tracks.js";
import { readName } from "../../src/game/names.js";
import {
  bestKey,
  createAccount,
  createBests,
  createGhosts,
  ghostKey,
  isGuest,
  isSyncing,
  isTrackCode,
} from "../../src/storage.js";

const KEY = "tabletop-racers:account";
const CODE = "T1lAbcdEF-_9";

/** A stand-in for localStorage with keys. */
const memory = (/** @type {Record<string, string>} */ start = {}) => {
  const items = new Map(Object.entries(start));
  return {
    items,
    getItem: (/** @type {string} */ k) => items.get(k) ?? null,
    setItem: (/** @type {string} */ k, /** @type {string} */ v) => void items.set(k, v),
    removeItem: (/** @type {string} */ k) => void items.delete(k),
    key: (/** @type {number} */ i) => [...items.keys()][i] ?? null,
    get length() {
      return items.size;
    },
  };
};
const broken = () => {
  throw new Error("storage is off");
};
let ids = 0;
const make = (store = memory()) =>
  createAccount(() => store, {
    newId: () => `id-${++ids}`,
    newName: () => "Goofy Taco",
    isName,
    // These runs are made up: what passes a gate is tested in sent-runs.test.js.
    passes: () => true,
  });
/** A ghost's samples of a car that stands, as long as its time needs. */
const standing = (/** @type {number} */ time) => new Int16Array((Math.floor(time / 2) + 1) * 4);
/** @param {string} name */
const isName = (name) => readName(name) !== null;

test("the first time: a random ID and name, Sync off (Pause), no token, kept at once", () => {
  const store = memory();
  const account = make(store);
  const first = account.get();
  assert.deepEqual(
    { ...first, id: "x" },
    {
      id: "x",
      name: "Goofy Taco",
      token: null,
      choice: "pause",
      races: 0,
      panel: false,
      pending: [],
      owed: {},
      batch: null,
      lookOwed: false,
    },
  );
  assert.equal(account.get().id, first.id, "the same ID next time");
  assert.equal(JSON.parse(store.items.get(KEY) ?? "").v, 1);
});

test("a change is kept and another tab's other values stay", () => {
  const store = memory();
  const a = make(store);
  const b = make(store);
  a.set({ choice: "sync" });
  b.set({ races: 3 });
  assert.deepEqual([a.get().choice, a.get().races], ["sync", 3]);
});

test("a broken entry or a value that is not known falls back; storage that fails still answers", () => {
  const store = memory({ [KEY]: "{" });
  assert.equal(make(store).get().choice, "pause");
  store.items.set(KEY, JSON.stringify({ v: 1, id: "a", name: "Rude Name", choice: "x" }));
  const read = make(store).get();
  assert.equal(read.id, "a");
  assert.equal(read.name, "Goofy Taco", "a name not from the lists is replaced");
  assert.equal(read.choice, "pause");
  const off = createAccount(broken, {
    newId: () => "n",
    newName: () => "Funky Pickle",
    isName,
  });
  assert.equal(off.get().name, "Funky Pickle");
  off.set({ choice: "sync" });
  off.markSent([{ key: "k", time: 1 }]);
  off.clearMarks();
  assert.deepEqual(off.unsent(), []);
});

test("track codes are told apart from the old built-in and saved ids", () => {
  assert.ok(isTrackCode(CODE));
  for (const id of ["short-loop", "saved-abc", "T", "T1", "t1abc", "T1ab:c"]) {
    assert.ok(!isTrackCode(id), id);
  }
});

test("unsent bests: only those keyed by a track code whose time is not marked sent", () => {
  const store = memory({
    [bestKey(CODE, "laps", 3)]: "5",
    [ghostKey(CODE, "laps", 3)]: writeGhost({ time: 5, samples: standing(5) }, 1),
    [bestKey(CODE, "aToB", 1)]: "9",
    [ghostKey(CODE, "aToB", 1)]: writeGhost({ time: 11, samples: standing(11) }, 1),
    [bestKey("short-loop", "laps", 3)]: "4",
    "tabletop-racers:settings": "{}",
  });
  const account = make(store);
  const runs = account.unsent();
  assert.deepEqual(
    runs.map(({ ghost, ...r }) => ({ ...r, ghost: ghost === null ? null : "text" })),
    [
      {
        key: `${CODE}:aToB:1`,
        code: CODE,
        mode: "aToB",
        laps: 1,
        time: 11,
        ghost: "text",
        at: null,
        table: null,
      },
      {
        key: `${CODE}:laps:3`,
        code: CODE,
        mode: "laps",
        laps: 3,
        time: 5,
        ghost: "text",
        at: null,
        table: null,
      },
    ],
    "with no ghost of the best, the ghost's own slower run goes",
  );
  account.markSent([{ key: `${CODE}:laps:3`, time: 5 }]);
  assert.deepEqual(
    account.unsent().map((r) => r.key),
    [`${CODE}:aToB:1`],
  );
  store.items.set(bestKey(CODE, "laps", 3), "4");
  store.items.set(ghostKey(CODE, "laps", 3), writeGhost({ time: 4, samples: standing(4) }, 1));
  assert.equal(account.unsent().length, 2, "a new best is unsent again");
  account.clearMarks();
  assert.equal(account.unsent().length, 2);
  account.markSent(account.unsent());
  account.clearMarks();
  assert.equal(account.unsent().length, 2, "clearing the marks sends everything again");
});

test("unsent bests carry the layout's place from the ghost of the same time", () => {
  const store = memory({
    [bestKey(CODE, "laps", 3)]: "5",
    [ghostKey(CODE, "laps", 3)]: writeGhost({ time: 5, samples: standing(5) }, 1, { x: 3, y: 4 }),
    [bestKey(CODE, "aToB", 1)]: "9",
    [ghostKey(CODE, "aToB", 1)]: writeGhost({ time: 9, samples: standing(9) }, 1, { x: 1, y: 1 }),
  });
  const at = make(store)
    .unsent()
    .map((r) => [r.key, r.at]);
  assert.deepEqual(at, [
    [`${CODE}:aToB:1`, [1, 1]],
    [`${CODE}:laps:3`, [3, 4]],
  ]);
});

test("unsent bests carry the table of the saved track they were raced on (spec 09-06)", () => {
  const code = String(writeCode(SHORT_LOOP, "laps"));
  const store = memory({
    [bestKey(code, "laps", 3)]: "5",
    [ghostKey(code, "laps", 3)]: writeGhost({ time: 5, samples: standing(5) }, 1, { x: 1, y: 1 }),
    [bestKey(CODE, "laps", 3)]: "6",
    [ghostKey(CODE, "laps", 3)]: writeGhost({ time: 6, samples: standing(6) }, 1),
    "tabletop-racers:track:mine": JSON.stringify({
      version: 2,
      name: "Mine",
      mode: "laps",
      code,
      cols: SHORT_LOOP.cols,
      rows: SHORT_LOOP.rows,
      x: boxOf(SHORT_LOOP).x,
      y: boxOf(SHORT_LOOP).y,
    }),
  });
  const tables = make(store)
    .unsent()
    .map((r) => [r.code === code, r.table]);
  assert.deepEqual(tables, [
    [true, [SHORT_LOOP.cols, SHORT_LOOP.rows]],
    [false, null],
  ]);
});

test("a guest has no token; a player who is logged in has one (spec 07-07)", () => {
  const guest = make().get();
  assert.equal(isGuest(guest), true);
  assert.equal(isSyncing({ ...guest, choice: "sync" }), false, "Sync saved, but no claimed name");
  const member = { ...guest, token: "tok", choice: /** @type {const} */ ("sync") };
  assert.equal(isGuest(member), false);
  assert.equal(isSyncing(member), true);
  assert.equal(isSyncing({ ...member, choice: "pause" }), false);
});

test("nothing was lost: a phone logged in before the update is still logged in, with its Sync choice and races", () => {
  const before = JSON.stringify({
    v: 1,
    id: "id-old",
    name: "Goofy Taco",
    token: "tok-old",
    choice: "sync",
    races: 12,
    panel: true,
    pending: [],
    owed: { "T1lAbcdEF-_9:laps:3": 2 },
    batch: null,
  });
  const account = make(memory({ [KEY]: before })).get();
  assert.equal(isGuest(account), false);
  assert.deepEqual(
    [account.id, account.name, account.token, account.choice, account.races, account.panel],
    ["id-old", "Goofy Taco", "tok-old", "sync", 12, true],
  );
});

test("a phone with Sync or Opt out saved but no name claimed is a guest, and keeps its saved choice", () => {
  for (const choice of ["sync", "optout"]) {
    const store = memory({
      [KEY]: JSON.stringify({ v: 1, id: "id-x", name: "Goofy Taco", token: null, choice }),
    });
    const account = make(store).get();
    assert.equal(isGuest(account), true);
    assert.equal(account.choice, choice);
    assert.equal(isSyncing(account), false);
  }
});

test("a slower time is not a best: another player's slower race records and sends nothing; a faster one is the new best", () => {
  const store = memory();
  const account = make(store);
  const bests = createBests(() => store);
  const key = bestKey(CODE, "laps", 3);
  const ghosts = createGhosts(() => store);
  const run = (/** @type {number} */ time) =>
    ghosts.finish(ghostKey(CODE, "laps", 3), time, new Int16Array((time / 2 + 1) * 4));
  bests.finish(key, 2400);
  run(2400);
  account.markSent([{ key: `${CODE}:laps:3`, time: 2400 }]);
  assert.deepEqual(bests.finish(key, 2600), { best: 2400, isNew: false });
  assert.deepEqual(account.unsent(), [], "nothing new to send");
  assert.deepEqual(bests.finish(key, 2300), { best: 2300, isNew: true });
  run(2300);
  assert.deepEqual(
    account.unsent().map((r) => r.time),
    [2300],
    "the faster time goes up under whoever is logged in",
  );
});

test("a look owed to the account is kept; an entry from before has none owed", () => {
  const store = memory();
  const account = make(store);
  assert.equal(account.get().lookOwed, false);
  account.set({ lookOwed: true });
  assert.equal(make(store).get().lookOwed, true);
  const old = memory({ [KEY]: JSON.stringify({ v: 1, id: "x", name: "Goofy Taco", token: null }) });
  assert.equal(make(old).get().lookOwed, false);
  const odd = memory({ [KEY]: JSON.stringify({ v: 1, id: "x", lookOwed: "yes" }) });
  assert.equal(make(odd).get().lookOwed, false);
});
