// The game's sync against the real server: what is sent, when, and what the phone keeps.
import assert from "node:assert/strict";
import test from "node:test";
import { writeGhost } from "../../src/game/ghost.js";
import { readCode, writeCode } from "../../src/game/code.js";
import { withGates } from "../../src/game/gates.js";
import { writeLayers } from "../../src/game/layers.js";
import { checkTrack } from "../../src/game/track.js";
import { SHORT_LOOP } from "../../src/game/tracks.js";

/** Short loop raced the other way round: a track no built-in track has. */
const OWN_CODE = String(
  writeCode(
    {
      ...SHORT_LOOP,
      tiles: SHORT_LOOP.tiles.map((t) => (t.type === "startFinish" ? { ...t, rotation: 90 } : t)),
    },
    "laps",
  ),
);
import { readName } from "../../src/game/names.js";
import { bestKey, createAccount, ghostKey } from "../../src/storage.js";
import { createSync, fingerprint, newPlayerId } from "../../src/sync.js";
import { PIN, start } from "./helpers.js";

const CODE = "T1lAbcdEF-_9";

/** A stand-in for localStorage. */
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

/**
 * A phone: its storage, its account and its sync, talking to the test server through a fetch
 * that records each call and can be switched off.
 * @param {Awaited<ReturnType<typeof start>>} server
 */
function phone(server, name = "Goofy Taco", store = memory(), rules = null, extra = {}) {
  const base = server.base;
  /** @type {{ method: string, path: string, body: any, headers: any }[]} */
  const calls = [];
  let up = true;
  /** @type {typeof fetch} */
  const net = async (url, init) => {
    calls.push({
      method: init?.method ?? "GET",
      path: String(url).slice(base.length),
      body: init?.body ? JSON.parse(String(init.body)) : null,
      headers: init?.headers ?? {},
    });
    if (!up) throw new TypeError("offline");
    // A server on other rules, for the out-of-step tests: the real one still answers the rest.
    if (rules !== null && String(url).endsWith("/version")) return Response.json({ rules });
    return fetch(url, init);
  };
  const account = createAccount(() => store, {
    newId: () => crypto.randomUUID(),
    newName: () => name,
    isName: (n) => readName(n) !== null,
    // These runs are made up: the gates are tested in the storage tests.
    passes: () => true,
  });
  const sync = createSync({ account, fetch: net, base, ...extra });
  return {
    store,
    account,
    sync,
    calls,
    /** @param {boolean} on */
    online: (on) => void (up = on),
    /** A best time finished on this phone, with its ghost. */
    best(code = CODE, time = 5, laps = 3, at = undefined) {
      store.setItem(bestKey(code, "laps", laps), String(time));
      const samples = new Int16Array((Math.floor(time / 2) + 1) * 4);
      store.setItem(ghostKey(code, "laps", laps), writeGhost({ time, samples }, 1, at));
    },
  };
}

/** @param {Awaited<ReturnType<typeof start>>} server @param {string} id */
const entries = (server, id) =>
  server.db
    .prepare(
      "SELECT t.fingerprint AS track, r.time FROM results r JOIN tracks t ON t.id = r.track WHERE r.player = ? AND r.time IS NOT NULL",
    )
    .all(id);

test("nothing is sent while Sync is off, whatever is raced", async (t) => {
  const server = await start(t);
  const me = phone(server);
  me.best();
  await me.sync.pump();
  assert.deepEqual(me.calls, []);
  assert.equal(me.account.get().token, null);
});

test("turning Sync on claims the name, then sends the unsent bests in one call", async (t) => {
  const server = await start(t);
  const me = phone(server);
  me.best(CODE, 5, 3);
  me.best(CODE, 7, 1);
  await me.sync.choose("sync", PIN);
  const { id, token, name } = me.account.get();
  assert.ok(token);
  assert.equal(name, "Goofy Taco");
  assert.deepEqual(
    me.calls.map((c) => `${c.method} ${c.path}`),
    [`PUT /players/${id}`, "GET /version", "POST /runs"],
  );
  assert.equal(entries(server, id).length, 2);
  await me.sync.pump();
  assert.equal(me.calls.length, 3, "nothing more once the server has them");
});

test("only what is listed crosses: ID, fingerprint, mode, laps, time and ghost, never the code", async (t) => {
  const server = await start(t);
  const me = phone(server);
  me.best();
  await me.sync.choose("sync", PIN);
  const post = me.calls.find((c) => c.path === "/runs");
  assert.deepEqual(Object.keys(post?.body).sort(), ["id", "rules", "runs"]);
  assert.deepEqual(Object.keys(post?.body.runs[0]).sort(), [
    "ghost",
    "laps",
    "mode",
    "time",
    "track",
  ]);
  assert.ok(!JSON.stringify(me.calls).includes(CODE), "the track code is never sent");
});

test("same track, same fingerprint: two phones' runs land under one track", async (t) => {
  const server = await start(t);
  const a = phone(server, "Goofy Taco");
  const b = phone(server, "Funky Pickle");
  a.best(CODE, 5);
  b.best(CODE, 9);
  await a.sync.choose("sync", PIN);
  await b.sync.choose("sync", PIN);
  const tracks = server.db
    .prepare(
      "SELECT DISTINCT t.fingerprint AS track FROM results r JOIN tracks t ON t.id = r.track WHERE r.time IS NOT NULL",
    )
    .all();
  assert.deepEqual(
    tracks.map((r) => r.track),
    [await fingerprint(CODE)],
  );
  assert.match(await fingerprint(CODE), /^[A-Za-z0-9_-]{43}$/);
  assert.notEqual(await fingerprint(CODE), await fingerprint("T1lAbcdEF-_8"));
});

test("a taken name: the phone takes the free one the server offers", async (t) => {
  const server = await start(t);
  await server.claim("Goofy Taco");
  const me = phone(server, "Goofy Taco");
  await me.sync.choose("sync", PIN);
  const { name, token } = me.account.get();
  assert.ok(token);
  assert.notEqual(name, "Goofy Taco");
  assert.ok(readName(name));
  assert.equal(me.sync.status().taken, "Goofy Taco", "the screen can say it was taken");
});

test("Pause keeps runs: turning Sync on later sends every unsent best", async (t) => {
  const server = await start(t);
  const me = phone(server);
  await me.sync.choose("sync", PIN);
  await me.sync.choose("pause");
  me.best(CODE, 5, 3);
  me.best(CODE, 6, 2);
  await me.sync.pump();
  assert.equal(entries(server, me.account.get().id).length, 0);
  await me.sync.choose("sync", PIN);
  assert.equal(entries(server, me.account.get().id).length, 2);
});

test("server off: not available, the run waits, and goes once the server answers", async (t) => {
  const server = await start(t);
  const me = phone(server);
  await me.sync.choose("sync", PIN);
  me.online(false);
  me.best();
  await me.sync.pump();
  assert.equal(me.sync.status().available, false);
  me.online(true);
  await me.sync.pump();
  assert.equal(me.sync.status().available, true);
  assert.equal(entries(server, me.account.get().id).length, 1);
});

test("a big backlog is split into calls under 256 KB, each marked sent on its own", async (t) => {
  const server = await start(t);
  const me = phone(server);
  for (let laps = 1; laps <= 5; laps++) me.best(CODE, 36000, laps);
  await me.sync.choose("sync", PIN);
  const posts = me.calls.filter((c) => c.path === "/runs");
  assert.ok(posts.length >= 2, `${posts.length} calls`);
  for (const p of posts) assert.ok(JSON.stringify(p.body).length < 256 * 1024);
  assert.equal(entries(server, me.account.get().id).length, 5);
  assert.deepEqual(me.account.unsent(), []);
});

test("rename: claimed names change on the server; a taken one keeps the old and offers a free one", async (t) => {
  const server = await start(t);
  await server.claim("Funky Pickle");
  const me = phone(server);
  assert.deepEqual(await me.sync.rename("Dizzy Narwhal"), { ok: true });
  assert.equal(me.account.get().name, "Dizzy Narwhal", "before Sync, only on the phone");
  assert.deepEqual(me.calls, []);
  await me.sync.choose("sync", PIN);
  assert.deepEqual(await me.sync.rename("Narwhal Dizzy"), { ok: true });
  const row = server.db.prepare("SELECT name FROM players WHERE id = ?").get(me.account.get().id);
  assert.equal(row?.name, "Narwhal Dizzy");
  const taken = await me.sync.rename("Pickle Funky");
  assert.equal(taken.ok, false);
  assert.ok(!taken.ok && taken.reason === "taken" && readName(taken.suggestion ?? ""));
  assert.equal(me.account.get().name, "Narwhal Dizzy");
  me.online(false);
  assert.deepEqual(await me.sync.rename("Silly Raccoon"), { ok: false, reason: "unavailable" });
});

test("Opt out: the player is deleted on the server, nothing more is sent, a later Sync is a new ID", async (t) => {
  const server = await start(t);
  const me = phone(server);
  me.best();
  await me.sync.choose("sync", PIN);
  const old = me.account.get().id;
  await me.sync.choose("optout");
  assert.equal(server.db.prepare("SELECT count(*) AS n FROM players").get()?.n, 0);
  assert.equal(entries(server, old).length, 0);
  const after = me.account.get();
  assert.deepEqual([after.token, after.choice, after.pending], [null, "optout", []]);
  assert.notEqual(after.id, old);
  const before = me.calls.length;
  me.best(CODE, 4);
  await me.sync.pump();
  assert.equal(me.calls.length, before, "nothing sent after Opt out");
  await me.sync.choose("sync", PIN);
  assert.equal(entries(server, after.id).length, 1, "everything goes up again under the new ID");
});

test("a failed Opt out or Delete my times is remembered and retried until the server confirms", async (t) => {
  const server = await start(t);
  const me = phone(server);
  me.best();
  await me.sync.choose("sync", PIN);
  const { id } = me.account.get();
  me.online(false);
  await me.sync.deleteTimes();
  assert.equal(me.account.get().pending.length, 1);
  await me.sync.choose("optout");
  assert.equal(me.account.get().pending.length, 2);
  me.online(true);
  await me.sync.pump();
  assert.deepEqual(me.account.get().pending, []);
  assert.equal(server.db.prepare("SELECT count(*) AS n FROM players WHERE id = ?").get(id)?.n, 0);
});

test("Delete my times: the server keeps none, the marks stay so old times are not sent again", async (t) => {
  const server = await start(t);
  const me = phone(server);
  me.best();
  await me.sync.choose("sync", PIN);
  await me.sync.deleteTimes();
  assert.equal(entries(server, me.account.get().id).length, 0);
  await me.sync.pump();
  assert.equal(entries(server, me.account.get().id).length, 0);
  me.best(CODE, 4);
  await me.sync.pump();
  assert.equal(entries(server, me.account.get().id).length, 1, "a new best goes");
});

test("a token revoked elsewhere: the phone drops it and shows Sync off", async (t) => {
  const server = await start(t);
  const me = phone(server);
  await me.sync.choose("sync", PIN);
  server.db.prepare("DELETE FROM tokens").run();
  me.best();
  await me.sync.pump();
  const after = me.account.get();
  assert.deepEqual([after.token, after.choice], [null, "pause"]);
});

test("a claim for an ID the phone has no token for starts again with a new ID", async (t) => {
  const server = await start(t);
  const store = memory();
  const me = phone(server, "Goofy Taco", store);
  const { id } = me.account.get();
  await server.claim("Funky Pickle", id);
  await me.sync.choose("sync", "552018");
  const after = me.account.get();
  assert.notEqual(after.id, id);
  assert.ok(after.token);
});

test("Sync needs a PIN: without one nothing is claimed, and the screen is told", async (t) => {
  const server = await start(t);
  const me = phone(server);
  me.best();
  await me.sync.choose("sync");
  assert.deepEqual(me.calls, []);
  assert.equal(me.sync.status().needsPin, true);
  await me.sync.choose("sync", PIN);
  assert.ok(me.account.get().token);
  assert.equal(me.sync.status().needsPin, false);
});

test("the PIN is never kept on the phone", async (t) => {
  const server = await start(t);
  const me = phone(server);
  await me.sync.choose("sync", PIN);
  assert.ok(me.account.get().token);
  assert.ok(![...me.store.items.values()].join(" ").includes(PIN));
});

test("a claim the server could not take keeps the PIN in memory and retries it", async (t) => {
  const server = await start(t);
  const me = phone(server);
  me.online(false);
  await me.sync.choose("sync", PIN);
  assert.equal(me.account.get().token, null);
  assert.equal(me.sync.status().needsPin, false);
  me.online(true);
  await me.sync.pump();
  assert.ok(me.account.get().token);
});

test("a claim retried after a lost reply, same ID and PIN, gets a token for the same player", async (t) => {
  const server = await start(t);
  const me = phone(server);
  const { id } = me.account.get();
  await server.claim("Goofy Taco", id);
  await me.sync.choose("sync", PIN);
  assert.equal(me.account.get().id, id);
  assert.ok(me.account.get().token);
});

test("log in on another phone: the name and PIN make it the same player, and its bests go up", async (t) => {
  const server = await start(t);
  const a = phone(server, "Goofy Taco");
  await a.sync.choose("sync", PIN);
  const b = phone(server, "Funky Pickle");
  b.best(CODE, 9);
  assert.deepEqual(await b.sync.login("Taco Goofy", PIN), { ok: true });
  const after = b.account.get();
  assert.equal(after.id, a.account.get().id);
  assert.equal(after.name, "Goofy Taco");
  assert.equal(after.choice, "sync");
  assert.notEqual(after.token, a.account.get().token);
  assert.equal(entries(server, after.id).length, 1, "the phone's unsent best went up");
  assert.ok(![...b.store.items.values()].join(" ").includes(PIN), "the PIN is not kept");
});

test("a failed login says why: wrong name or PIN, locked, or not available", async (t) => {
  const server = await start(t);
  await server.claim("Goofy Taco");
  const me = phone(server, "Funky Pickle");
  const before = me.account.get();
  assert.deepEqual(await me.sync.login("Goofy Taco", "402914"), {
    ok: false,
    reason: "wrong",
  });
  assert.deepEqual(await me.sync.login("Dizzy Narwhal", PIN), { ok: false, reason: "wrong" });
  for (let i = 0; i < 4; i++) await me.sync.login("Goofy Taco", "402914");
  assert.deepEqual(await me.sync.login("Goofy Taco", PIN), { ok: false, reason: "locked" });
  me.online(false);
  assert.deepEqual(await me.sync.login("Goofy Taco", PIN), {
    ok: false,
    reason: "unavailable",
  });
  assert.deepEqual(me.account.get(), before, "the phone is unchanged");
});

test("log out: this phone's token is revoked, it gets a new ID and name, other devices keep theirs", async (t) => {
  const server = await start(t);
  const a = phone(server, "Goofy Taco");
  await a.sync.choose("sync", PIN);
  const b = phone(server, "Funky Pickle");
  await b.sync.login("Goofy Taco", PIN);
  const was = b.account.get();
  await b.sync.logout();
  const after = b.account.get();
  assert.equal(after.token, null);
  assert.equal(after.choice, "pause");
  assert.notEqual(after.id, was.id);
  assert.notEqual(after.name, "Goofy Taco");
  assert.deepEqual(after.pending, []);
  assert.equal(server.db.prepare("SELECT count(*) AS n FROM tokens").get()?.n, 1);
  a.best();
  await a.sync.pump();
  assert.equal(entries(server, a.account.get().id).length, 1, "the other device still sends");
});

test("a log out the server did not hear is retried until it is", async (t) => {
  const server = await start(t);
  const me = phone(server);
  await me.sync.choose("sync", PIN);
  me.online(false);
  await me.sync.logout();
  assert.equal(me.account.get().pending.length, 1);
  me.online(true);
  await me.sync.pump();
  assert.deepEqual(me.account.get().pending, []);
  assert.equal(server.db.prepare("SELECT count(*) AS n FROM tokens").get()?.n, 0);
});

test("a full database is told apart from an unavailable server, and clears when it has room", async (t) => {
  let size = 10_000_000;
  const server = await start(t, { limits: { dbBytes: 1_000_000 }, size: () => size });
  const me = phone(server);
  await me.sync.choose("sync", PIN);
  assert.equal(me.account.get().token, null);
  assert.deepEqual(
    [me.sync.status().full, me.sync.status().available],
    [true, true],
    "the server answered: it is full, not away",
  );
  size = 0;
  await me.sync.pump();
  assert.ok(me.account.get().token);
  assert.equal(me.sync.status().full, false);
});

test("player IDs are lowercase version 4 UUIDs, as the server reads them", () => {
  const ids = new Set();
  for (let i = 0; i < 50; i++) {
    const id = newPlayerId();
    assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    ids.add(id);
  }
  assert.equal(ids.size, 50);
});

const SHORT = writeCode(SHORT_LOOP, "laps") ?? "";

test("a run sends where its layout sat, when the phone knows", async (t) => {
  const server = await start(t);
  const me = phone(server);
  me.best(CODE, 5, 3, { x: 2, y: 1 });
  me.best(CODE, 6, 2);
  await me.sync.choose("sync", PIN);
  const runs = me.calls.find((c) => c.path === "/runs")?.body.runs;
  const by = (/** @type {number} */ laps) => runs.find((/** @type {any} */ r) => r.laps === laps);
  assert.deepEqual(by(3).at, [2, 1]);
  assert.equal("at" in by(2), false, "left out when unknown");
});

test("a board: the top 10 and, with Sync on, the player's own rank; no ID without it", async (t) => {
  const server = await start(t, { limits: { ipNew: 100, ipCalls: 100_000 } });
  const me = phone(server, "Goofy Taco");
  me.best(SHORT, 20, 3);
  await me.sync.choose("sync", PIN);
  const other = phone(server, "Funky Pickle");
  other.best(SHORT, 10, 3);
  await other.sync.choose("sync", "552018");
  const watcher = phone(server, "Dizzy Narwhal");

  const synced = await me.sync.board(SHORT, 3);
  assert.equal(synced.ok, true);
  assert.deepEqual(synced.ok && synced.top.map((r) => [r.rank, r.name, r.time]), [
    [1, "Funky Pickle", 10],
    [2, "Goofy Taco", 20],
  ]);
  assert.equal(synced.ok && synced.you?.rank, 2);
  assert.deepEqual(synced.ok && [synced.author, synced.builtIn], [null, true], "the game's own");
  const get = me.calls.filter((c) => c.method === "GET").at(-1);
  assert.equal(get?.headers["X-Player-ID"], me.account.get().id);

  const seen = await watcher.sync.board(SHORT, 3);
  assert.equal(seen.ok && seen.top.length, 2);
  assert.equal(seen.ok && seen.you, null);
  assert.equal(JSON.stringify(watcher.calls).includes("X-Player-ID"), false, "no ID sent");
  assert.equal(
    watcher.calls.every((c) => c.body === null),
    true,
  );
  assert.equal(watcher.account.get().token, null, "nothing claimed to look");
});

test("a board for a track that is not built in answers none, a server that is off answers unavailable", async (t) => {
  const server = await start(t);
  const me = phone(server);
  assert.deepEqual(await me.sync.board(CODE, 3), { ok: false, reason: "none" });
  me.online(false);
  assert.deepEqual(await me.sync.board(SHORT, 3), { ok: false, reason: "unavailable" });
  assert.equal(me.sync.status().available, false);
});

test("a board ghost: its time, samples and the layout position, read from the board's ID", async (t) => {
  const server = await start(t);
  const racer = phone(server, "Funky Pickle");
  racer.best(SHORT, 10, 3, { x: 2, y: 1 });
  await racer.sync.choose("sync", PIN);
  const me = phone(server);
  const board = await me.sync.board(SHORT, 3);
  const entry = board.ok ? board.top[0].ghost : "";
  const ghost = await me.sync.ghostOf(entry);
  assert.equal(ghost?.time, 10);
  assert.equal(ghost?.samples.length, (Math.floor(10 / 2) + 1) * 4);
  assert.deepEqual(ghost?.at, [2, 1]);
  assert.equal(await me.sync.ghostOf("0".repeat(32)), null);
  me.online(false);
  assert.equal(await me.sync.ghostOf(entry), null);
});

test("tries: counted on the phone, sent with the next race end under one send ID, resent unchanged", async (t) => {
  const server = await start(t);
  const me = phone(server);
  await me.sync.choose("sync", PIN);
  me.sync.countTry(SHORT, "laps", 3);
  me.sync.countTry(SHORT, "laps", 3);
  me.sync.countTry(SHORT, "laps", 3);
  assert.equal(
    me.calls.some((c) => c.path === "/runs"),
    false,
    "nothing is sent during a race",
  );
  me.best(SHORT, 20, 3);
  server.wait(60_000);
  // A batch left from a send whose reply was lost goes again under its own send ID.
  const send = newPlayerId();
  me.account.set({ batch: { send, tries: [{ key: `${SHORT}:laps:3`, count: 3 }] }, owed: {} });
  await me.sync.pump();
  const posts = me.calls.filter((c) => c.path === "/runs");
  assert.deepEqual(Object.keys(posts[0].body).sort(), ["id", "rules", "runs", "send", "tries"]);
  assert.equal(posts[0].body.send, send);
  assert.deepEqual(Object.keys(posts[0].body.tries[0]).sort(), ["count", "laps", "mode", "track"]);
  assert.equal(me.account.get().batch, null);
  const board = await me.sync.board(SHORT, 3);
  assert.equal(board.ok && board.top[0].tries, 3);
  // Sync off counts nothing.
  await me.sync.choose("pause");
  me.sync.countTry(SHORT, "laps", 3);
  assert.deepEqual(me.account.get().owed, {});
});

test("out of step: a server on other rules gets nothing, counts nothing, and the best stays unsent", async (t) => {
  for (const [rules, shown] of [
    [99, "old-game"],
    [0, "old-server"],
  ]) {
    const server = await start(t);
    const me = phone(server, "Goofy Taco", memory(), rules);
    await me.sync.choose("sync", PIN);
    me.sync.countTry(SHORT, "laps", 3);
    me.best(SHORT, 20, 3);
    await me.sync.pump();
    assert.equal(me.sync.status().rules, shown);
    assert.equal(
      me.calls.some((c) => c.path === "/runs"),
      false,
      "no send at all",
    );
    assert.deepEqual(me.account.get().owed, {});
    assert.equal(me.account.unsent().length, 1, "the best is kept for later");
  }
  const older = await start(t);
  const me = phone(older);
  await me.sync.choose("sync", PIN);
  me.best(SHORT, 20, 3);
  await me.sync.pump();
  assert.equal(me.sync.status().rules, "ok");
});

// Spec 07-07: guests, New account, and whose the times set before an account are.

test("a guest sends nothing and counts no tries, even with Sync saved as the choice", async (t) => {
  const server = await start(t);
  const me = phone(server);
  me.account.set({ choice: "sync" });
  me.best(CODE, 5, 3);
  me.sync.countTry(CODE, "laps", 3);
  await me.sync.pump();
  assert.deepEqual(me.account.get().owed, {});
  assert.deepEqual(me.calls, []);
});

test("New account: claims the name with the PIN, turns Sync on and sends every unsent best", async (t) => {
  const server = await start(t);
  const me = phone(server, "Goofy Taco");
  for (const [i, laps] of [1, 2, 3, 4].entries()) me.best(`T1lAbcdEF-_${i}`, 5 + i, laps);
  assert.deepEqual(await me.sync.create("Funky Pickle", PIN), { ok: true, taken: null });
  const after = me.account.get();
  assert.ok(after.token);
  assert.equal(after.name, "Funky Pickle");
  assert.equal(after.choice, "sync");
  assert.equal(entries(server, after.id).length, 4, "the times set as a guest went up under it");
  assert.ok(![...me.store.items.values()].join(" ").includes(PIN), "the PIN is not kept");
});

test("New account with a taken name: the free name the server offers is taken and said", async (t) => {
  const server = await start(t);
  await server.claim("Goofy Taco");
  const me = phone(server, "Funky Pickle");
  const result = await me.sync.create("Goofy Taco", PIN);
  assert.equal(result.ok, true);
  assert.equal(result.ok && result.taken, "Goofy Taco");
  assert.notEqual(me.account.get().name, "Goofy Taco");
  assert.ok(me.account.get().token);
});

test("New account that cannot be made: the player stays a guest and nothing is retried", async (t) => {
  const server = await start(t);
  const me = phone(server);
  me.online(false);
  assert.deepEqual(await me.sync.create("Funky Pickle", PIN), { ok: false, reason: "unavailable" });
  const after = me.account.get();
  assert.deepEqual([after.token, after.choice], [null, "pause"]);
  me.online(true);
  const before = me.calls.length;
  await me.sync.pump();
  assert.equal(me.calls.length, before, "the PIN is not kept to try again");
});

test("New account on a full server says it is full, and stays a guest", async (t) => {
  const server = await start(t, { limits: { dbBytes: 1_000_000 }, size: () => 10_000_000 });
  const me = phone(server);
  assert.deepEqual(await me.sync.create("Funky Pickle", PIN), { ok: false, reason: "full" });
  assert.equal(me.account.get().token, null);
});

test("times belong to whoever logs in next: sent once, never again under another name", async (t) => {
  const server = await start(t);
  const first = phone(server, "Goofy Taco");
  await first.sync.choose("sync", PIN);
  const second = phone(server, "Funky Pickle");
  await second.sync.choose("sync", "552018");
  // A shared phone: a guest sets bests on 4 tracks, then the first player logs in.
  const shared = phone(server, "Silly Raccoon");
  for (const i of [0, 1, 2, 3]) shared.best(`T1lAbcdEF-_${i}`, 10 + i, 3);
  await shared.sync.login("Goofy Taco", PIN);
  const one = shared.account.get().id;
  assert.equal(entries(server, one).length, 4);
  // Two more races while logged in.
  shared.best("T1lAbcdEF-_4", 9, 3);
  shared.best("T1lAbcdEF-_5", 9, 3);
  await shared.sync.pump();
  assert.equal(entries(server, one).length, 6);
  // Log out, three more races of which one is a new best, and the second player logs in.
  await shared.sync.logout();
  shared.best("T1lAbcdEF-_4", 9, 3);
  shared.best("T1lAbcdEF-_6", 12, 3);
  await shared.sync.login("Funky Pickle", "552018");
  const two = shared.account.get().id;
  assert.notEqual(two, one);
  assert.equal(
    entries(server, two).length,
    1,
    "only the one new best goes up under the second name",
  );
  assert.equal(entries(server, one).length, 6, "the first player's six stay theirs");
});

test("Opt out makes the player a guest with a new ID and a new name; the phone's times go up for the next account", async (t) => {
  const server = await start(t);
  const me = phone(server, "Goofy Taco", memory(), null, { newName: () => "Dizzy Narwhal" });
  me.best();
  await me.sync.choose("sync", PIN);
  const old = me.account.get();
  await me.sync.choose("optout");
  const after = me.account.get();
  assert.equal(after.token, null);
  assert.equal(after.name, "Dizzy Narwhal");
  assert.notEqual(after.id, old.id);
  assert.equal(me.account.unsent().length, 1, "every sent mark is cleared");
  const next = await me.sync.create("Silly Raccoon", "552018");
  assert.equal(next.ok, true);
  assert.equal(entries(server, me.account.get().id).length, 1);
});

test("Publish (spec 09-06): sends the code only when the player publishes, and says who is the author", async (t) => {
  const server = await start(t);
  const a = phone(server, "Goofy Taco");
  const b = phone(server, "Silly Walrus");
  // Sync off: nothing is sent, and the answer says why.
  assert.deepEqual(await a.sync.publish(OWN_CODE), { ok: false, reason: "sync" });
  assert.deepEqual(a.calls, []);
  a.best(OWN_CODE, 5, 3);
  await a.sync.choose("sync", PIN);
  assert.ok(!JSON.stringify(a.calls).includes(OWN_CODE), "the code is not sent with the bests");
  // A publish with no name draws one (spec 20-02).
  const { name, ...first } = /** @type {Record<string, unknown>} */ (
    await a.sync.publish(OWN_CODE)
  );
  assert.ok(typeof name === "string" && name !== "");
  assert.deepEqual(first, {
    ok: true,
    already: false,
    builtIn: false,
    author: "Goofy Taco",
    yours: true,
    newest: true,
    layers: "",
  });
  const put = a.calls.find((c) => c.method === "PUT" && c.path.startsWith("/tracks/"));
  assert.deepEqual(Object.keys(put?.body).sort(), ["code", "id"]);
  assert.equal(put?.body.code, OWN_CODE);
  assert.equal(put?.path, `/tracks/${await fingerprint(OWN_CODE)}`);
  await b.sync.choose("sync", PIN);
  assert.deepEqual(await b.sync.publish(OWN_CODE), {
    ok: true,
    already: true,
    builtIn: false,
    author: "Goofy Taco",
    name,
    yours: false,
    newest: true,
    layers: "",
  });
  // The server cannot be reached: not published, and the phone can try again.
  b.online(false);
  assert.deepEqual(await b.sync.publish(OWN_CODE), { ok: false, reason: "unavailable" });
  // A token the server does not know: logged out, as for any call.
  server.db.prepare("DELETE FROM tokens").run();
  b.online(true);
  assert.deepEqual(await b.sync.publish(OWN_CODE), { ok: false, reason: "loggedOut" });
  assert.equal(b.account.get().token, null);
});

test("Publish sends the bests owed first, so the author's own time is on the new board", async (t) => {
  const server = await start(t);
  const a = phone(server);
  await a.sync.choose("sync", PIN);
  a.best(OWN_CODE, 5, 3);
  const before = a.calls.length;
  await a.sync.publish(OWN_CODE);
  const paths = a.calls
    .slice(before)
    .map((c) => `${c.method} ${c.path.split("/").slice(0, 2).join("/")}`);
  assert.deepEqual(paths, ["GET /version", "POST /runs", "PUT /tracks"]);
});

test("waypoints (spec 21-06): a publish sends them, and every answer that names them is heard", async (t) => {
  const server = await start(t);
  /** @type {{ code: string, layers: string }[]} */
  const heard = [];
  const a = phone(server, "Goofy Taco", memory(), null, {
    onWaypoints: (/** @type {{ code: string, layers: string }[]} */ list) => heard.push(...list),
  });
  await a.sync.choose("sync", PIN);
  const result = await a.sync.publish(OWN_CODE, { layers: "W1g" });
  assert.ok(result.ok);
  assert.equal(result.layers, "W1g");
  const put = a.calls.find((c) => c.method === "PUT" && c.path.startsWith("/tracks/"));
  assert.equal(put?.body.layers, "W1g");
  const expected = { code: OWN_CODE, layers: "W1g" };
  for (const call of [
    () => a.sync.ask(OWN_CODE),
    () => a.sync.board(OWN_CODE, 3),
    () => a.sync.record(OWN_CODE, 3),
    () => a.sync.find({ laps: 0, author: "", page: 1 }),
    () => a.sync.myTracks(),
  ]) {
    heard.length = 0;
    await call();
    assert.deepEqual(
      heard.map(({ code, layers }) => ({ code, layers })),
      [expected],
      String(call),
    );
  }
});

test("removeWaypoints (spec 21-08): the author removes gates; adding one back answers the server's", async (t) => {
  const server = await start(t);
  const a = phone(server, "Goofy Taco");
  const b = phone(server, "Silly Walrus");
  const own = readCode(OWN_CODE);
  assert.ok(own.ok);
  const check = checkTrack(own.track, "laps");
  assert.ok(check.ok);
  const one = String(writeLayers(withGates(own.track, check, [8]), "laps"));
  assert.deepEqual(await a.sync.removeWaypoints(OWN_CODE, one), { ok: false, reason: "sync" });
  await a.sync.choose("sync", PIN);
  await a.sync.publish(OWN_CODE);
  assert.deepEqual(await a.sync.removeWaypoints(OWN_CODE, one), { ok: true, layers: one });
  assert.deepEqual(await a.sync.removeWaypoints(OWN_CODE, ""), {
    ok: false,
    reason: "addsWaypoint",
    layers: one,
  });
  await b.sync.choose("sync", PIN);
  assert.deepEqual(await b.sync.removeWaypoints(OWN_CODE, one), {
    ok: false,
    reason: "notAuthor",
  });
});

test("the board of a published track names its author, and an unpublished one answers none", async (t) => {
  const server = await start(t);
  const a = phone(server, "Goofy Taco");
  const watcher = phone(server, "Dizzy Narwhal");
  a.best(OWN_CODE, 5, 3);
  await a.sync.choose("sync", PIN);
  assert.deepEqual(await watcher.sync.board(OWN_CODE, 3), { ok: false, reason: "none" });
  await a.sync.publish(OWN_CODE);
  const board = await watcher.sync.board(OWN_CODE, 3);
  assert.equal(board.ok && board.author, "Goofy Taco");
  assert.equal(board.ok && board.builtIn, false);
  assert.equal(board.ok && board.top.length, 1, "the time sent before is on it");
});

// The look on the account (spec 13-02).
const VIOLET = { primary: "violet", secondary: "yellow", pattern: "cross" };
const GREEN = { primary: "green", secondary: "black", pattern: "double" };
const RED = { primary: "red", secondary: "white", pattern: "single" };
/** A phone whose look is `current.look`, and the looks the account gave it. */
function lookPhone(
  /** @type {Awaited<ReturnType<typeof start>>} */ server,
  /** @type {any} */ look,
  name = "Goofy Taco",
  store = memory(),
) {
  const held = { look, taken: /** @type {any[]} */ ([]) };
  const me = phone(server, name, store, null, {
    look: () => held.look,
    onLook: (/** @type {any} */ next) => {
      held.look = next;
      held.taken.push(next);
    },
  });
  return { ...me, held };
}
const lookCalls = (/** @type {{ path: string }[]} */ calls) =>
  calls.filter((c) => c.path.endsWith("/look"));
const accountLook = (
  /** @type {Awaited<ReturnType<typeof start>>} */ server,
  /** @type {string} */ id,
) => {
  const text = server.db.prepare("SELECT look FROM players WHERE id = ?").get(id)?.look;
  return text ? JSON.parse(String(text)) : null;
};

test("look: a guest's look never leaves the phone", async (t) => {
  const server = await start(t);
  const me = lookPhone(server, VIOLET);
  me.sync.lookChanged();
  await me.sync.pump();
  assert.deepEqual(me.calls, []);
  assert.equal(me.account.get().lookOwed, false);
});

test("look: a new account sends the phone's look as its first, in the same call", async (t) => {
  const server = await start(t);
  const me = lookPhone(server, VIOLET);
  await me.sync.choose("sync", PIN);
  const { id, token } = me.account.get();
  assert.ok(token);
  assert.deepEqual(me.calls[0].body.look, VIOLET);
  assert.deepEqual(accountLook(server, id), VIOLET);
  assert.deepEqual(lookCalls(me.calls), [], "no second call for it");
  assert.equal(me.account.get().lookOwed, false);
});

test("look: a change by a logged-in player goes up once, however many taps came first", async (t) => {
  const server = await start(t);
  const me = lookPhone(server, VIOLET);
  await me.sync.choose("sync", PIN);
  me.held.look = RED;
  me.sync.lookChanged();
  me.held.look = GREEN;
  me.sync.lookChanged();
  await me.sync.pump();
  const sent = lookCalls(me.calls);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].method, "PUT");
  assert.deepEqual(sent[0].body, GREEN);
  assert.match(String(sent[0].headers.Authorization), /^Bearer /);
  assert.deepEqual(accountLook(server, me.account.get().id), GREEN);
  await me.sync.pump();
  assert.equal(lookCalls(me.calls).length, 1, "nothing more is owed");
});

test("look: it is sent whatever Sync is set to, but not once logged out", async (t) => {
  const server = await start(t);
  const me = lookPhone(server, VIOLET);
  await me.sync.choose("sync", PIN);
  await me.sync.choose("pause");
  me.held.look = GREEN;
  me.sync.lookChanged();
  await me.sync.pump();
  assert.deepEqual(accountLook(server, me.account.get().id), GREEN);
  await me.sync.logout();
  me.calls.length = 0;
  me.held.look = RED;
  me.sync.lookChanged();
  await me.sync.pump();
  assert.deepEqual(lookCalls(me.calls), []);
});

test("look: another phone that logs in takes the account's look", async (t) => {
  const server = await start(t);
  const first = lookPhone(server, VIOLET);
  await first.sync.choose("sync", PIN);
  const second = lookPhone(server, GREEN, "Funky Pickle");
  assert.deepEqual(await second.sync.login(first.account.get().name, PIN), { ok: true });
  assert.deepEqual(second.held.taken, [VIOLET]);
  assert.deepEqual(second.held.look, VIOLET);
  assert.deepEqual(lookCalls(second.calls), [], "nothing is sent back");
  assert.equal(second.account.get().lookOwed, false);
});

test("look: an account with none takes the phone's look, once", async (t) => {
  const server = await start(t);
  const first = lookPhone(server, VIOLET);
  await first.sync.choose("sync", PIN);
  server.db.prepare("UPDATE players SET look = NULL WHERE id = ?").run(first.account.get().id);
  const second = lookPhone(server, GREEN, "Funky Pickle");
  await second.sync.login(first.account.get().name, PIN);
  assert.deepEqual(second.held.taken, []);
  assert.equal(lookCalls(second.calls).length, 1);
  assert.deepEqual(accountLook(server, first.account.get().id), GREEN);
  await second.sync.pump();
  assert.equal(lookCalls(second.calls).length, 1);
});

test("look: a change made offline stays owed, survives a reload, and goes up with the next call", async (t) => {
  const server = await start(t);
  const store = memory();
  const me = lookPhone(server, VIOLET, "Goofy Taco", store);
  await me.sync.choose("sync", PIN);
  me.online(false);
  me.held.look = GREEN;
  me.sync.lookChanged();
  await me.sync.pump();
  assert.equal(me.account.get().lookOwed, true);
  assert.deepEqual(accountLook(server, me.account.get().id), VIOLET);
  // A new page load: the same storage, the owed look still there.
  const again = lookPhone(server, GREEN, "Goofy Taco", store);
  assert.equal(again.account.get().lookOwed, true);
  await again.sync.pump();
  assert.deepEqual(accountLook(server, again.account.get().id), GREEN);
  assert.equal(again.account.get().lookOwed, false);
});

test("look: a refused look is dropped, a lost token logs the phone out", async (t) => {
  const server = await start(t);
  const me = lookPhone(server, VIOLET);
  await me.sync.choose("sync", PIN);
  me.held.look = { primary: "pink" };
  me.sync.lookChanged();
  await me.sync.pump();
  assert.equal(me.account.get().lookOwed, false, "a 400 is never retried");
  me.held.look = GREEN;
  me.sync.lookChanged();
  server.db.prepare("DELETE FROM tokens").run();
  await me.sync.pump();
  assert.equal(me.account.get().token, null);
  assert.equal(me.account.get().choice, "pause");
});

test("look: Opt out leaves the phone its look and the server none", async (t) => {
  const server = await start(t);
  const me = lookPhone(server, VIOLET);
  await me.sync.choose("sync", PIN);
  const { id } = me.account.get();
  await me.sync.choose("optout");
  assert.equal(server.db.prepare("SELECT 1 FROM players WHERE id = ?").get(id), undefined);
  assert.deepEqual(me.held.look, VIOLET);
  assert.equal(me.account.get().lookOwed, false);
});
