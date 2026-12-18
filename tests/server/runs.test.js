import assert from "node:assert/strict";
import test from "node:test";
import { fingerprintOf, run, start } from "./helpers.js";

/** @param {Awaited<ReturnType<typeof start>>} server @param {string} id */
const entries = (server, id) =>
  server.db
    .prepare(
      "SELECT t.fingerprint AS track, t.mode, r.laps, r.time FROM results r JOIN tracks t ON t.id = r.track WHERE r.player = ? AND r.time IS NOT NULL ORDER BY t.fingerprint, r.laps",
    )
    .all(id)
    .map((row) => ({ ...row }));

test("runs are saved for the player whose token comes with them", async (t) => {
  const server = await start(t);
  const me = await server.claim("Goofy Taco");
  const sent = await server.call("POST", "/runs", {
    body: { id: me.id, runs: [run(), run({ laps: 1 })] },
    token: me.token,
  });
  assert.deepEqual([sent.status, sent.body], [200, { saved: 2 }]);
  assert.equal(entries(server, me.id).length, 2);
});

test("a run needs the player's own token", async (t) => {
  const server = await start(t);
  const me = await server.claim("Goofy Taco");
  const other = await server.claim("Funky Pickle");
  const body = { id: me.id, runs: [run()] };
  assert.equal((await server.call("POST", "/runs", { body })).status, 401);
  assert.equal((await server.call("POST", "/runs", { body, token: other.token })).status, 401);
  assert.equal((await server.call("POST", "/runs", { body, token: "x".repeat(43) })).status, 401);
  assert.equal(entries(server, me.id).length, 0);
});

test("sending twice changes nothing: one entry per track, mode and laps, the faster kept", async (t) => {
  const server = await start(t);
  const me = await server.claim("Goofy Taco");
  const send = (/** @type {object[]} */ runs) =>
    server.call("POST", "/runs", { body: { id: me.id, runs }, token: me.token });
  const ghost9 = Buffer.from(new Int16Array(20).buffer).toString("base64");
  await send([run({ time: 9, ghost: ghost9 })]);
  await send([run({ time: 5 })]);
  await send([run({ time: 9, ghost: ghost9 })]);
  assert.deepEqual(entries(server, me.id), [
    { track: fingerprintOf("short loop"), mode: "laps", laps: 3, time: 5 },
  ]);
});

test("malformed runs are refused whole: mode, laps, time, ghost, fingerprint or extra fields", async (t) => {
  const server = await start(t);
  const me = await server.claim("Goofy Taco");
  const bad = [
    run({ mode: "drift" }),
    run({ laps: 0 }),
    run({ laps: 2.5 }),
    run({ mode: "aToB", laps: 2 }),
    run({ time: 0 }),
    run({ time: 36001 }),
    // A ghost that is not text, or longer than any race can make, is a malformed call; one of
    // the wrong length or shape is not: the check refuses it quietly (spec 09-07).
    run({ ghost: 7 }),
    run({ ghost: "A".repeat(200_000) }),
    run({ track: "short-loop" }),
    run({ track: fingerprintOf("a").slice(1) }),
    run({ code: "T1abc" }),
  ];
  for (const one of bad) {
    server.wait(60_000);
    const sent = await server.call("POST", "/runs", {
      body: { id: me.id, runs: [run(), one] },
      token: me.token,
    });
    assert.equal(sent.status, 400, JSON.stringify(one));
  }
  server.wait(60_000);
  for (const body of [{ id: me.id }, { id: me.id, runs: "x" }, { id: "x", runs: [] }]) {
    assert.equal((await server.call("POST", "/runs", { body, token: me.token })).status, 400);
  }
  assert.equal(entries(server, me.id).length, 0);
});

test("a run without a ghost is kept: a run over 10 minutes has none", async (t) => {
  const server = await start(t);
  const me = await server.claim("Goofy Taco");
  const sent = await server.call("POST", "/runs", {
    body: { id: me.id, runs: [run({ ghost: null })] },
    token: me.token,
  });
  assert.equal(sent.status, 200);
});

test("Delete my times: the server holds no entry for that ID, the player stays", async (t) => {
  const server = await start(t);
  const me = await server.claim("Goofy Taco");
  await server.call("POST", "/runs", { body: { id: me.id, runs: [run()] }, token: me.token });
  assert.equal((await server.call("DELETE", `/players/${me.id}/runs`)).status, 401);
  const gone = await server.call("DELETE", `/players/${me.id}/runs`, { token: me.token });
  assert.equal(gone.status, 204);
  assert.deepEqual(entries(server, me.id), []);
  const rename = await server.call("PUT", `/players/${me.id}`, {
    body: { name: "Funky Pickle" },
    token: me.token,
  });
  assert.equal(rename.status, 200, "the player and token remain");
});
