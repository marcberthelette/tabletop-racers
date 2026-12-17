// Cleanups and the log: players that never came back, claimed names that never sent a run, and the
// log's lines on standard output (the time, the address, the ID, the route and the status).
import assert from "node:assert/strict";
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
  assert.equal(server.db.prepare("SELECT count(*) AS n FROM results").get()?.n, 0);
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

test("the log is a line a call on standard output: the time, the address, the ID, the route and the status", () => {
  /** @type {string[]} */
  const lines = [];
  let time = Date.UTC(2026, 11, 15, 23, 59);
  const log = createLog(
    (line) => void lines.push(line),
    () => time,
  );
  const id = newId();
  log({ id, address: "203.0.113.7", route: "PUT /api/v1/players/:id", status: 201 });
  log({ id: null, route: "POST /api/v1/login", status: 401 });
  time += 60_000;
  log({ id, address: "2001:db8::1", route: "POST /api/v1/runs", status: 200 });
  assert.deepEqual(lines, [
    `2026-12-15T23:59:00.000Z 203.0.113.7 ${id} PUT /api/v1/players/:id 201`,
    "2026-12-15T23:59:00.000Z - - POST /api/v1/login 401",
    `2026-12-16T00:00:00.000Z 2001:db8::1 ${id} POST /api/v1/runs 200`,
  ]);
});

test("an address a caller wrote is cut short and cleaned, so it cannot add a line", () => {
  /** @type {string[]} */
  const lines = [];
  const log = createLog(
    (line) => void lines.push(line),
    () => 0,
  );
  log({ id: null, address: "1.2.3.4\nFAKE line " + "x".repeat(200), route: "GET /", status: 404 });
  assert.equal(lines.length, 1);
  assert.doesNotMatch(lines[0], /\n/);
  assert.ok(lines[0].length < 140);
});

test("a log that cannot be written never stops a call", () => {
  const log = createLog(() => {
    throw new Error("the pipe is closed");
  });
  log({ id: null, route: "GET /", status: 404 });
});
