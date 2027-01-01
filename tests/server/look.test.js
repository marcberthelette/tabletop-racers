// The look on the account (spec 13-02): one look per player, set with the token, read at login,
// sent with a new account, gone with the player.
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { cleanup, DAY } from "../../server/cleanup.js";
import { openDatabase } from "../../server/db.js";
import { createLog } from "../../server/log.js";
import { PIN, newId, run, start } from "./helpers.js";

const VIOLET = { primary: "violet", secondary: "yellow", pattern: "cross" };
const GREEN = { primary: "green", secondary: "black", pattern: "double" };
/** The look the server holds for a player, as stored text. @param {Awaited<ReturnType<typeof start>>} s @param {string} id */
const held = (s, id) => s.db.prepare("SELECT look FROM players WHERE id = ?").get(id)?.look ?? null;
const put = (
  /** @type {Awaited<ReturnType<typeof start>>} */ s,
  /** @type {string} */ id,
  /** @type {unknown} */ body,
  /** @type {string | undefined} */ token,
) => s.call("PUT", `/players/${id}/look`, { body, token });

test("a logged-in player sets the look with the token; the server keeps the last one set", async (t) => {
  const s = await start(t);
  const me = await s.claim("Goofy Taco");
  assert.equal(held(s, me.id), null);
  const first = await put(s, me.id, VIOLET, me.token);
  assert.equal(first.status, 200);
  assert.deepEqual(first.body, VIOLET);
  assert.deepEqual(JSON.parse(held(s, me.id)), VIOLET);
  assert.equal((await put(s, me.id, GREEN, me.token)).status, 200);
  assert.deepEqual(JSON.parse(held(s, me.id)), GREEN);
});

test("the same look again answers 200 and changes nothing", async (t) => {
  const s = await start(t);
  const me = await s.claim("Goofy Taco");
  await put(s, me.id, VIOLET, me.token);
  const before = s.db.prepare("SELECT * FROM players WHERE id = ?").get(me.id);
  const again = await put(s, me.id, VIOLET, me.token);
  assert.equal(again.status, 200);
  assert.deepEqual(again.body, VIOLET);
  assert.deepEqual(s.db.prepare("SELECT * FROM players WHERE id = ?").get(me.id), before);
});

test("the token must be the player's own: none, a wrong one or another player's gets 401", async (t) => {
  const s = await start(t);
  const me = await s.claim("Goofy Taco");
  const other = await s.claim("Funky Pickle");
  assert.equal((await put(s, me.id, VIOLET)).status, 401);
  assert.equal((await put(s, me.id, VIOLET, "x".repeat(43))).status, 401);
  assert.equal((await put(s, me.id, VIOLET, other.token)).status, 401);
  assert.equal(held(s, me.id), null);
  assert.equal(held(s, other.id), null);
});

test("an unknown player gets 404", async (t) => {
  const s = await start(t);
  const me = await s.claim("Goofy Taco");
  assert.equal((await put(s, newId(), VIOLET, me.token)).status, 404);
  assert.equal((await put(s, newId(), VIOLET)).status, 404);
});

test("only the known words: anything else is 400 and the old look stays; extra fields are ignored", async (t) => {
  const s = await start(t);
  const me = await s.claim("Goofy Taco");
  await put(s, me.id, VIOLET, me.token);
  const bad = [
    { ...VIOLET, primary: "pink" },
    { ...VIOLET, secondary: "red" },
    { ...VIOLET, pattern: "dots" },
    { primary: "red", secondary: "white" },
    { primary: "__proto__", secondary: "constructor", pattern: "toString" },
    { primary: ["red"], secondary: "white", pattern: "single" },
    { primary: 1, secondary: 2, pattern: 3 },
    [],
    "red",
    null,
  ];
  for (const body of bad) {
    // Each call counts under the player's limit of ten a minute.
    s.wait(61_000);
    const answer = await put(s, me.id, body, me.token);
    assert.equal(answer.status, 400, JSON.stringify(body));
    assert.equal(
      JSON.stringify(answer.body).includes("pink"),
      false,
      "a refusal never echoes the body",
    );
  }
  assert.equal(
    (await s.call("PUT", `/players/${me.id}/look`, { raw: "{", token: me.token })).status,
    400,
  );
  assert.deepEqual(JSON.parse(held(s, me.id)), VIOLET);
  // Extra fields are ignored, and the three words are kept in a fixed order.
  const extra = {
    pattern: "double",
    secondary: "black",
    primary: "green",
    note: "hi",
    __proto__: { x: 1 },
  };
  assert.equal((await put(s, me.id, extra, me.token)).status, 200);
  assert.equal(held(s, me.id), JSON.stringify(GREEN));
});

test("the order of answers: the token (401), the player (404), then the words (400)", async (t) => {
  const s = await start(t);
  const me = await s.claim("Goofy Taco");
  assert.equal((await put(s, me.id, { primary: "pink" })).status, 401);
  assert.equal((await put(s, newId(), { primary: "pink" }, me.token)).status, 404);
  assert.equal((await put(s, me.id, { primary: "pink" }, me.token)).status, 400);
});

test("only PUT: other methods on the look are refused and delete nothing", async (t) => {
  const s = await start(t);
  const me = await s.claim("Goofy Taco");
  await s.call("POST", "/runs", { body: { id: me.id, runs: [run()] }, token: me.token });
  await put(s, me.id, VIOLET, me.token);
  for (const method of ["GET", "POST", "DELETE", "PATCH"]) {
    const answer = await s.call(method, `/players/${me.id}/look`, { token: me.token });
    assert.equal(answer.status, 405, method);
  }
  assert.deepEqual(JSON.parse(held(s, me.id)), VIOLET);
  assert.equal(Number(s.db.prepare("SELECT count(*) AS n FROM results").get()?.n), 1);
});

test("a body over 256 KB gets 413; calls are counted under the player's limit", async (t) => {
  const s = await start(t);
  const me = await s.claim("Goofy Taco");
  const big = await put(s, me.id, { ...VIOLET, pad: "x".repeat(300 * 1024) }, me.token);
  assert.equal(big.status, 413);
  for (let i = 0; i < 9; i++) await put(s, me.id, i % 2 ? VIOLET : GREEN, me.token);
  s.wait(0);
  assert.equal((await put(s, me.id, VIOLET, me.token)).status, 429);
});

test("a login answers the account's look; with none it carries none", async (t) => {
  const s = await start(t);
  const me = await s.claim("Goofy Taco");
  const none = await s.call("POST", "/login", { body: { name: me.name, pin: PIN } });
  assert.equal(none.status, 200);
  assert.equal("look" in none.body, false);
  await put(s, me.id, VIOLET, me.token);
  const some = await s.call("POST", "/login", { body: { name: me.name, pin: PIN } });
  assert.deepEqual(some.body.look, VIOLET);
});

test("a stored look that no longer validates reads as none", async (t) => {
  const s = await start(t);
  const me = await s.claim("Goofy Taco");
  s.db.prepare("UPDATE players SET look = ? WHERE id = ?").run('{"primary":"pink"}', me.id);
  assert.equal(
    "look" in (await s.call("POST", "/login", { body: { name: me.name, pin: PIN } })).body,
    false,
  );
  s.db.prepare("UPDATE players SET look = ? WHERE id = ?").run("not json", me.id);
  assert.equal(
    "look" in (await s.call("POST", "/login", { body: { name: me.name, pin: PIN } })).body,
    false,
  );
});

test("a new account may carry the phone's look as its first; a bad one is 400 and makes no player", async (t) => {
  const s = await start(t);
  const id = newId();
  const made = await s.call("PUT", `/players/${id}`, {
    body: { name: "Goofy Taco", pin: PIN, look: VIOLET },
  });
  assert.equal(made.status, 201);
  assert.deepEqual(JSON.parse(held(s, id)), VIOLET);
  const bad = newId();
  const refused = await s.call("PUT", `/players/${bad}`, {
    body: { name: "Funky Pickle", pin: PIN, look: { ...VIOLET, pattern: "dots" } },
  });
  assert.equal(refused.status, 400);
  assert.equal(s.db.prepare("SELECT 1 FROM players WHERE id = ?").get(bad), undefined);
  // Claimed again after a lost reply: the look sent now does not replace the one held.
  const again = await s.call("PUT", `/players/${id}`, {
    body: { name: "Goofy Taco", pin: PIN, look: GREEN },
  });
  assert.equal(again.status, 200);
  assert.deepEqual(JSON.parse(held(s, id)), VIOLET);
});

test("Opt out deletes the look with the player; Delete my times does not touch it", async (t) => {
  const s = await start(t);
  const me = await s.claim("Goofy Taco");
  await put(s, me.id, VIOLET, me.token);
  await s.call("POST", "/runs", { body: { id: me.id, runs: [run()] }, token: me.token });
  await s.call("DELETE", `/players/${me.id}/runs`, { token: me.token });
  assert.deepEqual(JSON.parse(held(s, me.id)), VIOLET);
  await s.call("DELETE", `/players/${me.id}`, { token: me.token });
  assert.equal(s.db.prepare("SELECT 1 FROM players WHERE id = ?").get(me.id), undefined);
  assert.equal(
    s.db.prepare("SELECT count(*) AS n FROM players WHERE look IS NOT NULL").get()?.n,
    0,
  );
});

test("the 12-month cleanup removes the look with the player", async (t) => {
  const s = await start(t);
  const me = await s.claim("Goofy Taco");
  await s.call("POST", "/runs", { body: { id: me.id, runs: [run()] }, token: me.token });
  await put(s, me.id, VIOLET, me.token);
  s.wait(366 * DAY);
  assert.equal(cleanup(s.db, s.now()).quiet, 1);
  assert.equal(
    s.db.prepare("SELECT count(*) AS n FROM players WHERE look IS NOT NULL").get()?.n,
    0,
  );
});

test("the look is in no board, no ghost and no log line; the log names the route and the status", async (t) => {
  const lines = /** @type {string[]} */ ([]);
  const s = await start(t, { log: createLog((line) => lines.push(line)) });
  const me = await s.claim("Goofy Taco");
  const fingerprint = run().track;
  await s.call("POST", "/runs", { body: { id: me.id, runs: [run()] }, token: me.token });
  await put(s, me.id, VIOLET, me.token);
  const board = await s.call("GET", `/boards/${fingerprint}/3`, { id: me.id });
  assert.equal(JSON.stringify(board.body).includes("violet"), false);
  const entry = s.db.prepare("SELECT entry FROM results").get()?.entry;
  const ghost = await s.call("GET", `/ghosts/${entry}`);
  assert.equal(JSON.stringify(ghost.body ?? "").includes("violet"), false);
  const line = lines.find((l) => l.includes("/look"));
  assert.match(line ?? "", /PUT \/api\/v1\/players\/:id\/look 200$/);
  assert.equal(
    lines.some((l) => /violet|yellow|cross/.test(l)),
    false,
  );
});

// Car themes (spec 37-01).
const PIXEL = { ...VIOLET, style: "pixel" };
const login = (/** @type {Awaited<ReturnType<typeof start>>} */ s, /** @type {string} */ name) =>
  s.call("POST", "/login", { body: { name, pin: PIN } });

test("the theme is kept and answered at login, Classic included", async (t) => {
  const s = await start(t);
  const me = await s.claim("Goofy Taco");
  assert.deepEqual((await put(s, me.id, PIXEL, me.token)).body, PIXEL);
  assert.deepEqual((await login(s, me.name)).body.look, PIXEL);
  const classic = { ...VIOLET, style: "classic" };
  assert.deepEqual((await put(s, me.id, classic, me.token)).body, classic);
  assert.deepEqual((await login(s, me.name)).body.look, classic);
});

test("a put with no theme changes the colours and keeps the theme held", async (t) => {
  const s = await start(t);
  const me = await s.claim("Goofy Taco");
  await put(s, me.id, PIXEL, me.token);
  const answer = await put(s, me.id, GREEN, me.token);
  assert.deepEqual(answer.body, { ...GREEN, style: "pixel" });
  assert.deepEqual(JSON.parse(held(s, me.id)), { ...GREEN, style: "pixel" });
});

test("an unknown theme is 400 on a put and a claim; a stored one is dropped, colours kept", async (t) => {
  const s = await start(t);
  const me = await s.claim("Goofy Taco");
  await put(s, me.id, PIXEL, me.token);
  for (const style of ["gold", null, 7]) {
    assert.equal((await put(s, me.id, { ...VIOLET, style }, me.token)).status, 400, String(style));
  }
  assert.deepEqual(JSON.parse(held(s, me.id)), PIXEL);
  const refused = await s.call("PUT", `/players/${newId()}`, {
    body: { name: "Funky Pickle", pin: PIN, look: { ...VIOLET, style: "gold" } },
  });
  assert.equal(refused.status, 400);
  const stored = JSON.stringify({ ...VIOLET, style: "gold" });
  s.db.prepare("UPDATE players SET look = ? WHERE id = ?").run(stored, me.id);
  assert.deepEqual((await login(s, me.name)).body.look, VIOLET);
});

test("a database of format 6 moves up with a look column, keeping its players", (t) => {
  const file = `${process.env.TMPDIR ?? "/tmp"}/racers-look-${process.pid}-${Date.now()}.sqlite`;
  t.after(() => import("node:fs").then((fs) => fs.rmSync(file, { force: true })));
  const fresh = openDatabase(file);
  const id = newId();
  fresh
    .prepare(
      "INSERT INTO players (id, name, name_key, created, active, pin) VALUES (?, 'Goofy Taco', 'goofy taco', 1, 1, NULL)",
    )
    .run(id);
  // Make it look like format 6: no look column, version 6.
  fresh.exec("ALTER TABLE players DROP COLUMN look");
  fresh.prepare("UPDATE meta SET value = '6' WHERE key = 'version'").run();
  fresh.close();
  const db = openDatabase(file);
  assert.equal(db.prepare("SELECT value FROM meta WHERE key = 'version'").get()?.value, "12");
  const row = db.prepare("SELECT id, name, look FROM players").get();
  assert.deepEqual({ ...row }, { id, name: "Goofy Taco", look: null });
  db.close();
  // A database of the current format opens again unchanged.
  const again = openDatabase(file);
  assert.equal(again.prepare("SELECT count(*) AS n FROM players").get()?.n, 1);
  again.close();
  assert.ok(DatabaseSync);
});
