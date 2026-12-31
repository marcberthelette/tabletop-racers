import assert from "node:assert/strict";
import test from "node:test";
import { RULES_VERSION } from "../../src/game/rules.js";
import { BUILT_IN } from "../../server/boards.js";
import { cleanup, DAY } from "../../server/cleanup.js";
import { run, start } from "./helpers.js";

const built = BUILT_IN[0];
const SEND = "11111111-1111-4111-8111-111111111111";
const send2 = "22222222-2222-4222-8222-222222222222";
/** @param {number} count @param {object} [more] */
const tries = (count, more = {}) => [
  { track: built.fingerprint, mode: built.mode, laps: 1, count, ...more },
];
const best = (/** @type {object} */ change = {}) =>
  run({ track: built.fingerprint, mode: built.mode, laps: 1, ...change });

/** @param {Awaited<ReturnType<typeof start>>} s @param {string} id */
const stored = (s, id) =>
  s.db
    .prepare(
      "SELECT r.tries AS count FROM results r JOIN tracks t ON t.id = r.track WHERE r.player = ? AND t.fingerprint = ? AND r.laps = 1",
    )
    .get(id, built.fingerprint)?.count;

test("GET /version answers the rules version and needs no player", async (t) => {
  const s = await start(t);
  const answer = await s.call("GET", "/version");
  assert.deepEqual([answer.status, answer.body], [200, { rules: RULES_VERSION }]);
});

test("a send for other rules is refused whole: no time, no try", async (t) => {
  const s = await start(t);
  const me = await s.claim("Goofy Taco");
  const answer = await s.call("POST", "/runs", {
    body: { id: me.id, rules: RULES_VERSION + 1, send: SEND, runs: [best()], tries: tries(2) },
    token: me.token,
  });
  assert.deepEqual([answer.status, answer.body], [409, { error: "rules", rules: RULES_VERSION }]);
  assert.equal(
    s.db.prepare("SELECT count(*) AS n FROM results WHERE time IS NOT NULL").get()?.n,
    0,
  );
  assert.equal(stored(s, me.id), undefined);
});

test("a phone still on rules 1 (before the drift boost) sends nothing that counts", async (t) => {
  const s = await start(t);
  const me = await s.claim("Goofy Taco");
  const answer = await s.call("POST", "/runs", {
    body: { id: me.id, rules: 1, send: SEND, runs: [best()], tries: tries(2) },
    token: me.token,
  });
  assert.deepEqual([answer.status, answer.body], [409, { error: "rules", rules: RULES_VERSION }]);
});

test("tries add up, and a resent send ID is not counted twice", async (t) => {
  const s = await start(t);
  const me = await s.claim("Goofy Taco");
  s.wait(60_000);
  const body = { id: me.id, rules: RULES_VERSION, send: SEND, runs: [best()], tries: tries(3) };
  assert.equal((await s.call("POST", "/runs", { body, token: me.token })).status, 200);
  assert.equal((await s.call("POST", "/runs", { body, token: me.token })).status, 200);
  assert.equal(stored(s, me.id), 3);
  s.wait(60_000);
  const next = { ...body, send: send2, tries: tries(2) };
  await s.call("POST", "/runs", { body: next, token: me.token });
  assert.equal(stored(s, me.id), 5);
});

test("a tries-only send is allowed; an old game with no rules still sends runs", async (t) => {
  const s = await start(t);
  const me = await s.claim("Goofy Taco");
  s.wait(60_000);
  const only = await s.call("POST", "/runs", {
    body: { id: me.id, rules: RULES_VERSION, send: SEND, runs: [], tries: tries(1) },
    token: me.token,
  });
  assert.equal(only.status, 200);
  const legacy = await s.call("POST", "/runs", {
    body: { id: me.id, runs: [best()] },
    token: me.token,
  });
  assert.equal(legacy.status, 200);
});

test("more than 50 tries, or more than the time allows, are flagged and not counted", async (t) => {
  const lines = /** @type {string[]} */ ([]);
  const s = await start(t, {
    flagLog: { add: (l) => void lines.push(l), forget() {}, prune() {} },
  });
  const me = await s.claim("Goofy Taco");
  s.wait(10 * 60_000);
  const many = await s.call("POST", "/runs", {
    body: { id: me.id, rules: RULES_VERSION, send: SEND, runs: [], tries: tries(51) },
    token: me.token,
  });
  assert.equal(many.status, 200);
  assert.equal(stored(s, me.id), undefined);
  // 30 seconds hold at most 11 races of 3 seconds (the first needs no wait).
  s.wait(30_000);
  await s.call("POST", "/runs", {
    body: { id: me.id, rules: RULES_VERSION, send: send2, runs: [], tries: tries(40) },
    token: me.token,
  });
  assert.equal(stored(s, me.id), undefined);
  assert.equal(lines.filter((l) => l.includes(" tries ")).length, 2);
});

test("a malformed tries list is refused", async (t) => {
  const s = await start(t);
  const me = await s.claim("Goofy Taco");
  const send = (/** @type {object} */ extra) =>
    s.call("POST", "/runs", {
      body: { id: me.id, rules: RULES_VERSION, runs: [], ...extra },
      token: me.token,
    });
  assert.equal((await send({ tries: tries(1) })).status, 400, "no send ID");
  assert.equal((await send({ send: SEND, tries: tries(0) })).status, 400);
  assert.equal((await send({ send: SEND, tries: tries(1.5) })).status, 400);
  assert.equal((await send({ send: SEND, tries: tries(1, { track: "x" }) })).status, 400);
  assert.equal((await send({ send: SEND, tries: tries(1, { extra: 1 }) })).status, 400);
});

test("the board shows tries beside each time, and the player's own", async (t) => {
  const s = await start(t);
  const me = await s.claim("Goofy Taco");
  const other = await s.claim("Funky Pickle");
  s.wait(60_000);
  await s.call("POST", "/runs", {
    body: { id: me.id, rules: RULES_VERSION, send: SEND, runs: [best()], tries: tries(4) },
    token: me.token,
  });
  // A player with tries but no time is not listed.
  await s.call("POST", "/runs", {
    body: { id: other.id, rules: RULES_VERSION, send: send2, runs: [], tries: tries(2) },
    token: other.token,
  });
  s.wait(11_000);
  const board = await s.call("GET", `/boards/${built.fingerprint}/1`, { id: me.id });
  assert.equal(board.body.top.length, 1);
  assert.equal(board.body.top[0].tries, 4);
  assert.equal(board.body.you.tries, 4);
  assert.equal("player" in board.body.top[0], false);
});

test("Delete my times and Opt out delete tries; send IDs are forgotten after 30 days", async (t) => {
  const s = await start(t);
  const me = await s.claim("Goofy Taco");
  s.wait(60_000);
  await s.call("POST", "/runs", {
    body: { id: me.id, rules: RULES_VERSION, send: SEND, runs: [], tries: tries(2) },
    token: me.token,
  });
  assert.equal(stored(s, me.id), 2);
  await s.call("DELETE", `/players/${me.id}/runs`, { token: me.token });
  assert.equal(stored(s, me.id), undefined);
  assert.equal(s.db.prepare("SELECT count(*) AS n FROM sends").get()?.n, 1);
  await s.call("DELETE", `/players/${me.id}`, { token: me.token });
  assert.equal(s.db.prepare("SELECT count(*) AS n FROM sends").get()?.n, 0);
});

test("send IDs are kept 30 days", async (t) => {
  const s = await start(t);
  const me = await s.claim("Goofy Taco");
  s.wait(60_000);
  await s.call("POST", "/runs", {
    body: { id: me.id, rules: RULES_VERSION, send: SEND, runs: [best()], tries: tries(1) },
    token: me.token,
  });
  s.wait(29 * DAY);
  cleanup(s.db, s.now());
  assert.equal(s.db.prepare("SELECT count(*) AS n FROM sends").get()?.n, 1);
  s.wait(2 * DAY);
  cleanup(s.db, s.now());
  assert.equal(s.db.prepare("SELECT count(*) AS n FROM sends").get()?.n, 0);
  assert.equal(stored(s, me.id), 1);
});

test("a player's own row in the cached top is fresh", async (t) => {
  const s = await start(t);
  const me = await s.claim("Goofy Taco");
  s.wait(60_000);
  const send = (/** @type {string} */ id, /** @type {number} */ n) =>
    s.call("POST", "/runs", {
      body: { id: me.id, rules: RULES_VERSION, send: id, runs: [best()], tries: tries(n) },
      token: me.token,
    });
  await send(SEND, 1);
  await s.call("GET", `/boards/${built.fingerprint}/1`, { id: me.id });
  s.wait(60_000);
  await send(send2, 2);
  const board = await s.call("GET", `/boards/${built.fingerprint}/1`, { id: me.id });
  assert.equal(board.body.top[0].tries, 3);
});

test("a time with no tries on record has no count (null), not 0", async (t) => {
  const s = await start(t);
  const me = await s.claim("Goofy Taco");
  // Sent with no tries, as an imported best is: the phone never counted its races.
  await s.call("POST", "/runs", {
    body: { id: me.id, rules: RULES_VERSION, runs: [best()] },
    token: me.token,
  });
  const board = await s.call("GET", `/boards/${built.fingerprint}/1`, { id: me.id });
  assert.equal(board.body.top[0].tries, null);
  assert.equal(board.body.you.tries, null);
  // Once races are counted, the count shows.
  s.wait(60_000);
  await s.call("POST", "/runs", {
    body: { id: me.id, rules: RULES_VERSION, send: SEND, runs: [], tries: tries(2) },
    token: me.token,
  });
  const after = await s.call("GET", `/boards/${built.fingerprint}/1`, { id: me.id });
  assert.equal(after.body.you.tries, 2);
});
