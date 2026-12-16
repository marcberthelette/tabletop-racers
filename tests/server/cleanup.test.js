// Cleanups and logs: players that never came back, claimed names that never sent a run, and log
// files past 30 days; logs hold the ID, the route and the status only.
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { cleanup, DAY } from "../../server/cleanup.js";
import { createLog } from "../../server/log.js";
import { PIN, newId, run, start } from "./helpers.js";

const count = (/** @type {Awaited<ReturnType<typeof start>>} */ s) =>
  Number(s.db.prepare("SELECT count(*) AS n FROM players").get()?.n);

test("a claimed name with no run after 7 days is deleted and its name is free", async (t) => {
  const server = await start(t);
  const idle = await server.claim("Crunchy Toaster");
  const sent = await server.claim("Fizzy Teapot");
  await server.call("POST", "/runs", { body: { id: sent.id, runs: [run()] }, token: sent.token });
  server.wait(7 * DAY - 1);
  assert.deepEqual(cleanup(server.db, server.now()), { quiet: 0, unused: 0 });
  assert.equal(count(server), 2);
  server.wait(1);
  assert.deepEqual(cleanup(server.db, server.now()), { quiet: 0, unused: 1 });
  assert.equal(count(server), 1);
  assert.equal(
    server.db.prepare("SELECT count(*) AS n FROM tokens WHERE player = ?").get(idle.id)?.n,
    0,
  );
  await server.claim("Crunchy Toaster");
});

test("a player with no call for 12 months is deleted with their runs", async (t) => {
  const server = await start(t);
  const me = await server.claim("Crunchy Toaster");
  const body = { id: me.id, runs: [run()] };
  await server.call("POST", "/runs", { body, token: me.token });
  server.wait(365 * DAY - 1);
  assert.equal(cleanup(server.db, server.now()).quiet, 0);
  // Any call with the token is activity.
  assert.equal((await server.call("POST", "/runs", { body, token: me.token })).status, 200);
  server.wait(365 * DAY - 1);
  assert.equal(cleanup(server.db, server.now()).quiet, 0);
  server.wait(1);
  assert.equal(cleanup(server.db, server.now()).quiet, 1);
  assert.equal(count(server), 0);
  assert.equal(server.db.prepare("SELECT count(*) AS n FROM runs").get()?.n, 0);
});

test("a login is activity too", async (t) => {
  const server = await start(t);
  const me = await server.claim("Crunchy Toaster");
  await server.call("POST", "/runs", { body: { id: me.id, runs: [run()] }, token: me.token });
  server.wait(300 * DAY);
  await server.call("POST", "/login", { body: { name: "Crunchy Toaster", pin: PIN } });
  server.wait(300 * DAY);
  assert.equal(cleanup(server.db, server.now()).quiet, 0);
});

test("old name locks go too", async (t) => {
  const server = await start(t);
  for (let i = 0; i < 5; i++) {
    await server.call("POST", "/login", { body: { name: "Fizzy Teapot", pin: PIN } });
  }
  assert.equal(server.db.prepare("SELECT count(*) AS n FROM locks").get()?.n, 1);
  server.wait(7 * DAY + 1);
  cleanup(server.db, server.now());
  assert.equal(server.db.prepare("SELECT count(*) AS n FROM locks").get()?.n, 0);
});

/** A folder for logs, removed after the test. @param {import("node:test").TestContext} t */
function folder(t) {
  const dir = mkdtempSync(join(tmpdir(), "racers-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test("the log is one file a day, a line a call: the time, the ID, the route and the status", (t) => {
  const dir = folder(t);
  let time = Date.UTC(2026, 11, 15, 23, 59);
  const log = createLog(dir, () => time);
  const id = newId();
  log({ id, route: "PUT /api/v1/players/:id", status: 201 });
  log({ id: null, route: "POST /api/v1/login", status: 401 });
  time += 60_000;
  log({ id, route: "POST /api/v1/runs", status: 200 });
  assert.deepEqual(readdirSync(dir).sort(), ["2026-12-15.log", "2026-12-16.log"]);
  assert.equal(
    readFileSync(join(dir, "2026-12-15.log"), "utf8"),
    `2026-12-15T23:59:00.000Z ${id} PUT /api/v1/players/:id 201\n` +
      "2026-12-15T23:59:00.000Z - POST /api/v1/login 401\n",
  );
});

test("a day's log is capped, so a flood cannot fill the disk, and says so once", (t) => {
  const dir = folder(t);
  const log = createLog(dir, () => Date.UTC(2026, 11, 15), 500);
  for (let i = 0; i < 100; i++) log({ id: newId(), route: "POST /api/v1/runs", status: 200 });
  const text = readFileSync(join(dir, "2026-12-15.log"), "utf8");
  assert.ok(text.length <= 500 + 80, `${text.length} bytes`);
  assert.equal(text.split("\n").filter((l) => l.includes("log full")).length, 1);
});

test("logs older than 30 days are deleted, other files are left alone", (t) => {
  const dir = folder(t);
  const time = Date.UTC(2026, 11, 15);
  const log = createLog(dir, () => time);
  for (const day of ["2026-11-14", "2026-11-15", "2026-12-14"]) {
    writeFileSync(join(dir, `${day}.log`), "x\n");
  }
  writeFileSync(join(dir, "notes.txt"), "keep");
  log.prune();
  assert.deepEqual(readdirSync(dir).sort(), ["2026-11-15.log", "2026-12-14.log", "notes.txt"]);
  assert.ok(existsSync(join(dir, "notes.txt")));
});

test("a log that cannot be written never stops a call", () => {
  const log = createLog("/nonexistent/folder/for/logs", () => 0);
  log({ id: null, route: "GET /", status: 404 });
  log.prune();
});
