import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { openDatabase } from "../../server/db.js";
import { GAME, PIN, newId, run, start } from "./helpers.js";

test("limits: an ID's 11th call in a minute gets 429, and a minute later it may call again", async (t) => {
  const server = await start(t);
  const me = await server.claim("Crunchy Toaster");
  const send = () =>
    server.call("POST", "/runs", { body: { id: me.id, runs: [run()] }, token: me.token });
  for (let i = 2; i <= 10; i++) assert.equal((await send()).status, 200, `call ${i}`);
  assert.equal((await send()).status, 429);
  const other = await server.claim("Fizzy Teapot");
  const theirs = await server.call("DELETE", `/players/${other.id}/runs`, { token: other.token });
  assert.equal(theirs.status, 204, "another ID is not held back");
  server.wait(60_000);
  assert.equal((await send()).status, 200);
});

test("limits: a body over 256 KB gets 413", async (t) => {
  const server = await start(t);
  const me = await server.claim("Crunchy Toaster");
  const big = JSON.stringify({ id: me.id, runs: [run({ ghost: "A".repeat(256 * 1024) })] });
  const sent = await server.call("POST", "/runs", { raw: big, token: me.token });
  assert.equal(sent.status, 413);
});

test("CORS: the game and localhost may call, other sites get no permission", async (t) => {
  const server = await start(t);
  for (const origin of [GAME, "http://localhost:8080", "http://127.0.0.1:4173"]) {
    const pre = await server.call("OPTIONS", `/players/${newId()}`, { origin });
    assert.equal(pre.status, 204, origin);
    assert.equal(pre.headers.get("access-control-allow-origin"), origin);
    assert.match(pre.headers.get("access-control-allow-headers") ?? "", /Authorization/);
    assert.match(pre.headers.get("access-control-allow-methods") ?? "", /DELETE/);
  }
  for (const origin of ["https://example.com", "http://localhost.example.com"]) {
    const pre = await server.call("OPTIONS", `/players/${newId()}`, { origin });
    assert.equal(pre.headers.get("access-control-allow-origin"), null, origin);
  }
  const claim = await server.call("PUT", `/players/${newId()}`, {
    body: { name: "Crunchy Toaster", pin: PIN },
    origin: GAME,
  });
  assert.equal(claim.headers.get("access-control-allow-origin"), GAME);
});

test("the database records its format version; an older server refuses a newer database", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "racers-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "players.sqlite");
  const db = openDatabase(file);
  assert.equal(db.prepare("PRAGMA journal_mode").get()?.journal_mode, "wal");
  db.prepare("UPDATE meta SET value = '999' WHERE key = 'version'").run();
  db.close();
  assert.throws(() => openDatabase(file), /newer/);
});
