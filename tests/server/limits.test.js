import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { LIMITS } from "../../server/abuse.js";
import { openDatabase } from "../../server/db.js";
import { ADJECTIVES, NOUNS } from "../../src/game/names.js";
import { TRACKS } from "../../src/game/tracks.js";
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

const DAY = 24 * 60 * 60 * 1000;
const name = (/** @type {number} */ n) => `${ADJECTIVES[n % 20]} ${NOUNS[Math.floor(n / 20)]}`;
/** @param {Awaited<ReturnType<typeof start>>} server @param {string} ip @param {number} n */
const claimFrom = (server, ip, n) =>
  server.call("PUT", `/players/${newId()}`, { body: { name: name(n), pin: PIN }, ip });

test("per IP: 60 calls a minute, and the 61st gets 429 for every ID from that address", async (t) => {
  const server = await start(t);
  const ip = "203.0.113.9";
  for (let i = 0; i < 60; i++) {
    assert.equal((await server.call("GET", "/nothing", { ip })).status, 404, `call ${i + 1}`);
  }
  assert.equal((await server.call("GET", "/nothing", { ip })).status, 429);
  assert.equal((await server.call("GET", "/nothing", { ip: "203.0.113.10" })).status, 404);
  server.wait(60_000);
  assert.equal((await server.call("GET", "/nothing", { ip })).status, 404);
});

test("per IP, IPv6 is counted by its /64: another address in it shares the limit", async (t) => {
  const server = await start(t);
  for (let i = 0; i < 60; i++) {
    await server.call("GET", "/nothing", { ip: `2001:db8:1:2:${i + 1}::1` });
  }
  assert.equal((await server.call("GET", "/nothing", { ip: "2001:db8:1:2::9" })).status, 429);
  assert.equal((await server.call("GET", "/nothing", { ip: "2001:db8:1:3::9" })).status, 404);
});

test("no more than 5 new players a day from one address, and a day later 5 more", async (t) => {
  const server = await start(t, { limits: { ipCalls: 1000 } });
  const ip = "203.0.113.9";
  for (let i = 0; i < 5; i++) assert.equal((await claimFrom(server, ip, i)).status, 201);
  assert.equal((await claimFrom(server, ip, 5)).status, 429);
  assert.equal((await claimFrom(server, "203.0.113.10", 5)).status, 201, "another address");
  server.wait(DAY);
  assert.equal((await claimFrom(server, ip, 6)).status, 201);
});

test("a taken name or a bad claim does not use up the day's new players", async (t) => {
  const server = await start(t, { limits: { ipCalls: 1000 } });
  const ip = "203.0.113.9";
  await claimFrom(server, ip, 0);
  for (let i = 0; i < 6; i++) assert.equal((await claimFrom(server, ip, 0)).status, 409);
  const bad = await server.call("PUT", `/players/${newId()}`, { body: { name: name(1) }, ip });
  assert.equal(bad.status, 400);
  for (let i = 1; i < 5; i++) assert.equal((await claimFrom(server, ip, i)).status, 201);
});

test("IPv6 new players are counted by /48: five in one, whatever their /64", async (t) => {
  const server = await start(t, { limits: { ipCalls: 1000 } });
  for (let i = 0; i < 5; i++)
    assert.equal((await claimFrom(server, `2001:db8:5:${i}::1`, i)).status, 201);
  assert.equal((await claimFrom(server, "2001:db8:5:99::1", 5)).status, 429);
  assert.equal((await claimFrom(server, "2001:db8:6::1", 5)).status, 201);
});

test("the whole server takes only so many new players a day, from any address", async (t) => {
  const server = await start(t, { limits: { ipCalls: 1000, newPerDay: 3 } });
  for (let i = 0; i < 3; i++)
    assert.equal((await claimFrom(server, `203.0.113.${i}`, i)).status, 201);
  const full = await claimFrom(server, "203.0.113.50", 3);
  assert.equal(full.status, 503);
  assert.equal(full.body.error, "full today");
  server.wait(DAY);
  assert.equal((await claimFrom(server, "203.0.113.50", 3)).status, 201);
});

test("5 renames a day per player, the 6th gets 429", async (t) => {
  const server = await start(t);
  const me = await server.claim(name(0));
  const rename = (/** @type {number} */ n) =>
    server.call("PUT", `/players/${me.id}`, { body: { name: name(n) }, token: me.token });
  for (let i = 1; i <= 5; i++) {
    assert.equal((await rename(i)).status, 200, `rename ${i}`);
    server.wait(61_000);
  }
  assert.equal((await rename(6)).status, 429);
  server.wait(DAY);
  assert.equal((await rename(6)).status, 200);
});

test("a database at its size cap refuses new players and every write, but not a delete", async (t) => {
  let size = 1000;
  const server = await start(t, { limits: { dbBytes: 5000 }, size: () => size });
  const me = await server.claim(name(0));
  size = 5000;
  const full = await claimFrom(server, "203.0.113.9", 1);
  assert.equal(full.status, 507);
  assert.equal(full.body.error, "database full");
  const send = await server.call("POST", "/runs", {
    body: { id: me.id, runs: [run()] },
    token: me.token,
  });
  assert.equal(send.status, 507);
  const rename = await server.call("PUT", `/players/${me.id}`, {
    body: { name: name(2) },
    token: me.token,
  });
  assert.equal(rename.status, 507);
  assert.equal(
    (await server.call("DELETE", `/players/${me.id}/runs`, { token: me.token })).status,
    204,
  );
  assert.equal(
    (await server.call("POST", "/login", { body: { name: name(0), pin: PIN } })).status,
    200,
  );
  size = 4999;
  assert.equal((await claimFrom(server, "203.0.113.9", 1)).status, 201);
});

test("a player holds at most about 2 MB and so many runs; past it a write gets 413", async (t) => {
  const server = await start(t, { limits: { playerBytes: 2000, playerRows: 3 } });
  const me = await server.claim(name(0));
  const send = (/** @type {object[]} */ runs) =>
    server.call("POST", "/runs", { body: { id: me.id, runs }, token: me.token });
  const at = (/** @type {number} */ laps, /** @type {number} */ time = 5) => run({ laps, time });
  assert.equal((await send([at(1), at(2), at(3)])).status, 200);
  const rows = await send([at(4)]);
  assert.equal(rows.status, 413);
  assert.equal(rows.body.error, "player full");
  assert.equal((await send([at(1, 4)])).status, 200, "a faster time for a run held is no new row");
  server.db.prepare("UPDATE ghosts SET ghost = ? WHERE player = ?").run("A".repeat(2000), me.id);
  assert.equal((await send([at(1, 4)])).status, 413, "past its bytes");
  assert.equal(
    (await server.call("DELETE", `/players/${me.id}/runs`, { token: me.token })).status,
    204,
  );
  assert.equal((await send([at(1)])).status, 200);
});

test("the default row limit is the built-in tracks and 50 saved, each with every mode and lap", () => {
  assert.equal(LIMITS.playerRows, (TRACKS.length + 50) * 10);
  assert.equal(LIMITS.playerBytes, 2 * 1024 * 1024);
  assert.equal(LIMITS.dbBytes, 500 * 1024 * 1024);
});

test("the log names the address, the route, the ID and the status, and never a token, PIN or body", async (t) => {
  /** @type {{ id: string | null, address?: string, route: string, status: number }[]} */
  const lines = [];
  const server = await start(t, { log: (line) => lines.push(line) });
  const me = await server.claim(name(0));
  await server.call("POST", "/runs", { body: { id: me.id, runs: [run()] }, token: me.token });
  await server.call("POST", "/login", { body: { name: name(0), pin: "402914" } });
  await server.call("GET", "/nothing", { ip: "203.0.113.9" });
  const address = "127.0.0.1";
  assert.deepEqual(lines, [
    { id: me.id, address, route: "PUT /api/v1/players/:id", status: 201 },
    { id: me.id, address, route: "POST /api/v1/runs", status: 200 },
    { id: null, address, route: "POST /api/v1/login", status: 401 },
    { id: null, address: "203.0.113.9", route: "GET /api/v1/nothing", status: 404 },
  ]);
  const text = JSON.stringify(lines);
  for (const secret of [me.token, PIN, "402914"]) assert.ok(!text.includes(secret));
});
