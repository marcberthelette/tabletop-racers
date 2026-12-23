// Spec 17-01: the list of published tracks, most tried first, and their authors' names.
import assert from "node:assert/strict";
import test from "node:test";
import { BUILT_IN } from "../../server/boards.js";
import { fingerprintOf, start } from "./helpers.js";

const OPEN = { limits: { ipCalls: 100_000, ipNew: 1000, newPerDay: 1000 } };

/** @typedef {{ id: string, token: string, name: string }} Who */

/**
 * A server with one logged-in player ("me"), and ways to put tracks and results straight into its
 * database. @param {import("node:test").TestContext} t @param {Record<string, unknown>} [options]
 */
async function setup(t, options = OPEN) {
  const s = await start(t, options);
  const me = await s.claim("Goofy Taco");
  let seed = 0;
  /** A track, published by default. @param {{ author?: Who | null, mode?: string, published?: number | null }} [how] */
  function track({ author = me, mode = "laps", published = ++seed } = {}) {
    const fingerprint = fingerprintOf(`track ${++seed}`);
    const code = `code-${seed}`;
    const { lastInsertRowid } = s.db
      .prepare(
        `INSERT INTO tracks (fingerprint, code, mode, published, author, seen)
          VALUES (?, ?, ?, ?, ?, 0)`,
      )
      .run(fingerprint, code, mode, published, author?.id ?? null);
    return { id: Number(lastInsertRowid), code, fingerprint };
  }
  /** @param {{ id: number }} on @param {{ who?: Who, laps?: number, tries?: number | null, time?: number | null }} [how] */
  function result(on, { who = me, laps = 3, tries = 1, time = null } = {}) {
    s.db
      .prepare(
        `INSERT INTO results (player, track, layer, laps, tries, time, saved, entry)
          VALUES (?, ?, 0, ?, ?, ?, ?, lower(hex(randomblob(16))))`,
      )
      .run(who.id, on.id, laps, tries, time, time === null ? null : 1);
  }
  /** @param {string} [query] @param {Who} [who] */
  const list = (query = "", who = me) =>
    s.call("GET", `/tracks${query}`, { id: who.id, token: who.token });
  /** @param {Who} [who] */
  const authors = (who = me) => s.call("GET", "/tracks/authors", { id: who.id, token: who.token });
  const codes = async (/** @type {string} */ query = "") =>
    (await list(query)).body.tracks.map((/** @type {any} */ r) => r.code);
  return { ...s, me, track, result, list, authors, codes };
}

test("accounts only: no token, a wrong one or no ID is 401, an unknown player 404", async (t) => {
  const s = await setup(t);
  s.result(s.track());
  const other = await s.claim("Silly Walrus");
  for (const path of ["/tracks", "/tracks/authors"]) {
    for (const how of [
      { id: s.me.id },
      { id: s.me.id, token: other.token },
      { token: s.me.token },
    ]) {
      const answer = await s.call("GET", path, how);
      assert.deepEqual([answer.status, answer.body], [401, { error: "unauthorised" }], path);
    }
    const unknown = await s.call("GET", path, { id: crypto.randomUUID(), token: s.me.token });
    assert.deepEqual([unknown.status, unknown.body], [404, { error: "no player" }]);
  }
});

test("the answer: a row's fields, private and never stored, and a POST is 405", async (t) => {
  const s = await setup(t);
  const a = s.track();
  s.result(a, { tries: 4 });
  const answer = await s.list();
  assert.equal(answer.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(answer.body, {
    tracks: [
      {
        code: a.code,
        mode: "laps",
        laps: 3,
        author: "Goofy Taco",
        builtIn: false,
        name: null,
        layers: "",
        tries: 4,
        mine: false,
      },
    ],
    page: 1,
    more: false,
  });
  assert.equal((await s.authors()).headers.get("cache-control"), "private, no-store");
  const post = await s.call("POST", "/tracks", { id: s.me.id, token: s.me.token, body: {} });
  assert.equal(post.status, 405);
});

test("only published tracks", async (t) => {
  const s = await setup(t);
  const shown = s.track();
  const hidden = s.track({ published: null });
  s.result(shown);
  s.result(hidden);
  assert.deepEqual(await s.codes(), [shown.code]);
});

test("most tried first, tries summed over players; a time with no tries count makes a row", async (t) => {
  const s = await setup(t);
  const other = await s.claim("Silly Walrus");
  const [five, nine, two, none, bare] = [s.track(), s.track(), s.track(), s.track(), s.track()];
  s.result(five, { tries: 5 });
  s.result(nine, { tries: 4 });
  s.result(nine, { tries: 5, who: other });
  s.result(two, { tries: 2 });
  s.result(none, { tries: null, time: 100 });
  assert.deepEqual(await s.codes(), [nine.code, five.code, two.code, none.code]);
  assert.ok(!(await s.codes()).includes(bare.code), "no result, no row");
});

test("ties are stable: 25 tracks give pages of 20 and 5, none repeated or missed", async (t) => {
  const s = await setup(t);
  const made = Array.from({ length: 25 }, () => s.track());
  for (const one of made) s.result(one);
  const first = (await s.list("?page=1")).body;
  const second = (await s.list("?page=2")).body;
  assert.deepEqual(
    [first.tracks.length, first.more, second.tracks.length, second.more],
    [20, true, 5, false],
  );
  assert.deepEqual(
    [...first.tracks, ...second.tracks].map((r) => r.code),
    made.map((m) => m.code),
  );
  assert.deepEqual((await s.list("?page=3")).body, { tracks: [], page: 3, more: false });
});

test("laps and mode filters, one row per track and laps", async (t) => {
  const s = await setup(t);
  const a = s.track();
  const b = s.track({ mode: "aToB" });
  s.result(a, { laps: 1, tries: 2 });
  s.result(a, { laps: 3, tries: 3 });
  s.result(a, { laps: 9, tries: 50 });
  s.result(b, { laps: 1, tries: 1 });
  const rows = async (/** @type {string} */ q) =>
    (await s.list(q)).body.tracks.map((/** @type {any} */ r) => [r.code, r.laps]);
  assert.deepEqual(await rows(""), [
    [a.code, 3],
    [a.code, 1],
    [b.code, 1],
  ]);
  assert.deepEqual(await rows("?laps=3"), [[a.code, 3]]);
  assert.deepEqual(await rows("?mode=aToB"), [[b.code, 1]]);
  assert.deepEqual(await rows("?mode=laps&laps=1"), [[a.code, 1]]);
});

test("author filter: the whole name, case ignored; no one matches nothing", async (t) => {
  const s = await setup(t);
  const taco = await s.claim("Zany Taco");
  const yeti = await s.claim("Zany Yeti");
  const a = s.track({ author: taco });
  const b = s.track({ author: yeti });
  const c = s.track({ author: null });
  for (const one of [a, b, c]) s.result(one);
  assert.deepEqual(await s.codes("?author=zany%20taco"), [a.code]);
  assert.deepEqual(await s.codes("?author=Zany"), []);
});

test("author names: each once, in order, only of tracks in the list", async (t) => {
  const s = await setup(t);
  const yeti = await s.claim("Zany Yeti");
  const taco = await s.claim("Zany Taco");
  const unraced = await s.claim("Silly Walrus");
  for (const one of [
    s.track({ author: yeti }),
    s.track({ author: taco }),
    s.track({ author: taco }),
  ]) {
    s.result(one);
  }
  s.track({ author: unraced });
  s.result(s.track({ author: null }));
  assert.deepEqual((await s.authors()).body, { authors: ["Zany Taco", "Zany Yeti"] });
});

test("mine: true only where the asking player has a time at those laps", async (t) => {
  const s = await setup(t);
  const other = await s.claim("Silly Walrus");
  const a = s.track();
  const b = s.track();
  s.result(a, { time: 100, tries: 3 });
  s.result(b, { tries: 2 });
  s.result(b, { who: other, time: 90, tries: null });
  const mine = async (/** @type {Who} */ who) =>
    (await s.list("", who)).body.tracks.map((/** @type {any} */ r) => r.mine);
  assert.deepEqual(await mine(s.me), [true, false]);
  assert.deepEqual(await mine(other), [false, true]);
});

test("built-in: listed once it has a result, with no author", async (t) => {
  const s = await setup(t);
  const [raced] = BUILT_IN;
  const id = Number(
    s.db.prepare("SELECT id FROM tracks WHERE fingerprint = ?").get(raced.fingerprint)?.id,
  );
  s.result({ id });
  const { tracks } = (await s.list()).body;
  assert.equal(tracks.length, 1);
  assert.deepEqual([tracks[0].code, tracks[0].builtIn, tracks[0].author], [raced.code, true, null]);
});

test("former racer: an author who opted out leaves a row with no author and not built-in", async (t) => {
  const s = await setup(t);
  const gone = await s.claim("Zany Yeti");
  const a = s.track({ author: gone });
  s.result(a, { who: gone });
  s.result(a);
  await s.list();
  await s.call("DELETE", `/players/${gone.id}`, { token: gone.token });
  const { tracks } = (await s.list()).body;
  assert.deepEqual([tracks[0].author, tracks[0].builtIn], [null, false], "the cache is cleared");
  assert.deepEqual((await s.authors()).body, { authors: [] });
});

test("the list is held 10 seconds; mine is always fresh", async (t) => {
  const s = await setup(t);
  const a = s.track();
  s.result(a, { tries: 1 });
  await s.list();
  s.db.prepare("UPDATE results SET tries = 7, time = 100, saved = 1").run();
  let [row] = (await s.list()).body.tracks;
  assert.deepEqual([row.tries, row.mine], [1, true]);
  s.wait(10_000);
  [row] = (await s.list()).body.tracks;
  assert.equal(row.tries, 7);
});

test("bad queries are 400 bad_query", async (t) => {
  const s = await setup(t);
  const bad = [
    "laps=9",
    "laps=0",
    "laps=",
    "laps=3&laps=3",
    "mode=sideways",
    "page=0",
    "page=x",
    "page=99999999999999999999",
    "author=",
    `author=${"a".repeat(23)}`,
    "sort=tries",
  ];
  for (const query of bad) {
    const answer = await s.list(`?${query}`);
    assert.deepEqual([answer.status, answer.body], [400, { error: "bad_query" }], query);
  }
});

test("speed: the first page of 10,000 published tracks answers within 200 ms", async (t) => {
  const s = await setup(t);
  s.db.exec("BEGIN");
  for (let i = 0; i < 10_000; i++) {
    const one = s.track();
    for (const laps of [1, 3, 5]) s.result(one, { laps, tries: i % 100 });
  }
  s.db.exec("COMMIT");
  // Cold each time (the list is held 10 s); the best of three, as other tests share the CPU.
  const took = [];
  for (let i = 0; i < 3; i++) {
    s.wait(10_000);
    const before = performance.now();
    const answer = await s.list();
    took.push(performance.now() - before);
    assert.equal(answer.body.tracks.length, 20);
  }
  assert.ok(Math.min(...took) < 200, `${took.map(Math.round)} ms`);
});
