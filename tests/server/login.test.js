// Log in with the racer name and a PIN on another device, and the locks that stop guessing.
import assert from "node:assert/strict";
import test from "node:test";
import { ADJECTIVES, NOUNS } from "../../src/game/names.js";
import { openDatabase } from "../../server/db.js";
import { PIN, newId, run, start } from "./helpers.js";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** @param {Awaited<ReturnType<typeof start>>} server @param {string} name @param {string} pin */
const login = (server, name, pin) => server.call("POST", "/login", { body: { name, pin } });

test("a claim needs a PIN, and never an easy one", async (t) => {
  const server = await start(t);
  for (const pin of [undefined, "12345", "123456", "000000", 402913]) {
    const { status } = await server.call("PUT", `/players/${newId()}`, {
      body: { name: "Crunchy Toaster", pin },
    });
    assert.equal(status, 400, String(pin));
  }
});

test("PIN never kept: the database holds a scrypt hash, not the PIN", async (t) => {
  const server = await start(t);
  const me = await server.claim("Crunchy Toaster");
  const row = server.db.prepare("SELECT * FROM players WHERE id = ?").get(me.id);
  assert.match(String(row?.pin), /^scrypt\$/);
  const everything = JSON.stringify(server.db.prepare("SELECT * FROM players").all());
  assert.ok(!everything.includes(PIN));
});

test("log in on another device: the name and PIN give the same player a token of its own", async (t) => {
  const server = await start(t);
  const me = await server.claim("Crunchy Toaster");
  for (const name of ["Crunchy Toaster", "Toaster Crunchy"]) {
    const { status, body } = await login(server, name, PIN);
    assert.equal(status, 200, name);
    assert.deepEqual(Object.keys(body).sort(), ["id", "name", "token"]);
    assert.equal(body.id, me.id);
    assert.equal(body.name, "Crunchy Toaster", "the name as the player holds it");
    assert.notEqual(body.token, me.token);
    const sent = await server.call("POST", "/runs", {
      body: { id: me.id, runs: [run()] },
      token: body.token,
    });
    assert.equal(sent.status, 200);
  }
  const both = await server.call("POST", "/runs", {
    body: { id: me.id, runs: [run()] },
    token: me.token,
  });
  assert.equal(both.status, 200, "the first device still works");
});

test("an unknown name and a wrong PIN get the same answer", async (t) => {
  const server = await start(t);
  await server.claim("Crunchy Toaster");
  const wrong = await login(server, "Crunchy Toaster", "402914");
  const unknown = await login(server, "Fizzy Teapot", PIN);
  assert.equal(wrong.status, 401);
  assert.deepEqual([unknown.status, unknown.body], [wrong.status, wrong.body]);
  for (const body of [{ name: "Rude Toaster", pin: PIN }, { name: "Crunchy Toaster" }, [1]]) {
    assert.equal((await server.call("POST", "/login", { body })).status, 400);
  }
});

test("locked after 5 wrong PINs: a 6th try, even right, is refused for 15 minutes", async (t) => {
  const server = await start(t);
  const me = await server.claim("Crunchy Toaster");
  for (let i = 0; i < 5; i++)
    assert.equal((await login(server, "Crunchy Toaster", "402914")).status, 401);
  const locked = await login(server, "Toaster Crunchy", PIN);
  assert.equal(locked.status, 423);
  assert.equal(locked.body.error, "locked");
  // A lock blocks new logins only: the device already logged in keeps sending.
  const sent = await server.call("POST", "/runs", {
    body: { id: me.id, runs: [run()] },
    token: me.token,
  });
  assert.equal(sent.status, 200);
  server.wait(15 * MINUTE - 1);
  assert.equal((await login(server, "Crunchy Toaster", PIN)).status, 423);
  server.wait(1);
  assert.equal((await login(server, "Crunchy Toaster", PIN)).status, 200);
});

test("each new lock lasts longer: 15 minutes, 1 hour, then 24 hours; a success starts again", async (t) => {
  const server = await start(t);
  await server.claim("Crunchy Toaster");
  const fail5 = async () => {
    for (let i = 0; i < 5; i++) await login(server, "Crunchy Toaster", "402914");
  };
  for (const length of [15 * MINUTE, HOUR, DAY, DAY]) {
    await fail5();
    server.wait(length - 1);
    assert.equal((await login(server, "Crunchy Toaster", "402914")).status, 423, `${length}`);
    server.wait(1);
  }
  assert.equal((await login(server, "Crunchy Toaster", PIN)).status, 200);
  await fail5();
  server.wait(15 * MINUTE);
  assert.equal((await login(server, "Crunchy Toaster", PIN)).status, 200, "back to 15 minutes");
});

test("a week with no failure starts the locks again at 15 minutes", async (t) => {
  const server = await start(t);
  await server.claim("Crunchy Toaster");
  for (let i = 0; i < 5; i++) await login(server, "Crunchy Toaster", "402914");
  server.wait(7 * DAY);
  for (let i = 0; i < 5; i++) await login(server, "Crunchy Toaster", "402914");
  server.wait(15 * MINUTE);
  assert.equal((await login(server, "Crunchy Toaster", PIN)).status, 200);
});

test("an unknown name locks too, and a lock survives a restart", async (t) => {
  const server = await start(t);
  for (let i = 0; i < 5; i++) await login(server, "Fizzy Teapot", PIN);
  assert.equal((await login(server, "Fizzy Teapot", PIN)).status, 423);
  const row = server.db.prepare("SELECT * FROM locks").get();
  assert.ok(row, "kept in the database");
});

test("a claim retried with the same ID and PIN gets a new token; a wrong PIN counts toward the lock", async (t) => {
  const server = await start(t);
  const me = await server.claim("Crunchy Toaster");
  const again = await server.call("PUT", `/players/${me.id}`, {
    body: { name: "Crunchy Toaster", pin: PIN },
  });
  assert.equal(again.status, 200);
  assert.equal(again.body.name, "Crunchy Toaster");
  assert.notEqual(again.body.token, me.token);
  for (let i = 0; i < 5; i++) {
    const wrong = await server.call("PUT", `/players/${me.id}`, {
      body: { name: "Crunchy Toaster", pin: "402914" },
    });
    assert.equal(wrong.status, 401);
  }
  const locked = await server.call("PUT", `/players/${me.id}`, {
    body: { name: "Crunchy Toaster", pin: PIN },
  });
  assert.equal(locked.status, 423, "a locked name blocks the claim retry");
});

test("100 failed logins an hour server-wide refuse new logins until the hour ends", async (t) => {
  const server = await start(t, { limits: { ipCalls: 100_000 } });
  await server.claim("Crunchy Toaster");
  // Unknown names, 4 tries each, so no name is locked.
  let tries = 0;
  for (const adjective of ADJECTIVES.slice(1)) {
    for (const noun of NOUNS.slice(1, 26)) {
      if (tries === 100) break;
      for (let i = 0; i < 4 && tries < 100; i++, tries++) {
        assert.equal((await login(server, `${adjective} ${noun}`, PIN)).status, 401);
      }
    }
    if (tries === 100) break;
  }
  const busy = await login(server, "Crunchy Toaster", PIN);
  assert.equal(busy.status, 503);
  server.wait(HOUR);
  assert.equal((await login(server, "Crunchy Toaster", PIN)).status, 200);
});

test("log out revokes only that device's token", async (t) => {
  const server = await start(t);
  const me = await server.claim("Crunchy Toaster");
  const other = (await login(server, "Crunchy Toaster", PIN)).body;
  const out = await server.call("DELETE", `/players/${me.id}/token`, { token: other.token });
  assert.equal(out.status, 204);
  const send = (/** @type {string} */ token) =>
    server.call("POST", "/runs", { body: { id: me.id, runs: [run()] }, token });
  assert.equal((await send(other.token)).status, 401);
  assert.equal((await send(me.token)).status, 200);
  const again = await server.call("DELETE", `/players/${me.id}/token`, { token: other.token });
  assert.equal(again.status, 401, "already out");
});

test("a database of format 1 is moved up to the current format when the server starts", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "racers-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "players.sqlite");
  const old = new DatabaseSync(file);
  old.exec(`
    CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT;
    INSERT INTO meta VALUES ('version', '1');
    CREATE TABLE players (id TEXT PRIMARY KEY, name TEXT NOT NULL, name_key TEXT NOT NULL UNIQUE,
      created INTEGER NOT NULL, active INTEGER NOT NULL) STRICT;
    INSERT INTO players VALUES ('${newId()}', 'Crunchy Toaster', 'crunchy toaster', 1, 1);
    CREATE TABLE runs (player TEXT NOT NULL, track TEXT NOT NULL, mode TEXT NOT NULL,
      laps INTEGER NOT NULL, time INTEGER NOT NULL, ghost TEXT, saved INTEGER NOT NULL,
      PRIMARY KEY (player, track, mode, laps)) STRICT;
  `);
  old.close();
  const db = openDatabase(file);
  assert.equal(db.prepare("SELECT value FROM meta WHERE key = 'version'").get()?.value, "6");
  assert.equal(db.prepare("SELECT pin FROM players").get()?.pin, null, "kept, with no PIN");
  db.prepare("SELECT * FROM locks").all();
  db.close();
});
