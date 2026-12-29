// Spec 09-06, part (b): publishing a track. The code goes up only now; the server reads it itself,
// checks the runs already stored for it, marks it published and, the first time only, makes the
// publisher its author.
import assert from "node:assert/strict";
import test from "node:test";
import { fingerprintOfCode } from "../../server/boards.js";
import { boxOf, writeCode } from "../../src/game/code.js";
import { writeSamples } from "../../src/game/ghost.js";
import { readTrackName } from "../../src/game/track-names.js";
import { SHORT_LOOP } from "../../src/game/tracks.js";
import { honest } from "../honest.js";
import { start } from "./helpers.js";

/** Short loop raced the other way round: a track no built-in track has. */
const OWN = {
  ...SHORT_LOOP,
  tiles: SHORT_LOOP.tiles.map((t) => (t.type === "startFinish" ? { ...t, rotation: 90 } : t)),
};
const CODE = String(writeCode(OWN, "laps"));
const FP = fingerprintOfCode(CODE);
const SHORT = String(writeCode(SHORT_LOOP, "laps"));
const OPEN = { limits: { ipCalls: 100_000, ipNew: 1000, newPerDay: 1000 } };
const home = boxOf(OWN);

/** A server with the real check. @param {import("node:test").TestContext} t */
const real = (t) => start(t, { judge: undefined, ...OPEN });

/** A server with the real check and a flag log kept in memory. @param {import("node:test").TestContext} t */
async function withLog(t) {
  /** @type {string[]} */
  const logged = [];
  const flagLog = {
    add: (/** @type {string} */ l) => void logged.push(l),
    forget() {},
    prune() {},
  };
  return Object.assign(await start(t, { judge: undefined, flagLog, ...OPEN }), { logged });
}

/** @param {Awaited<ReturnType<typeof start>>} s @param {{ id: string, token: string }} who @param {string} [code] @param {string} [fp] */
const publish = (s, who, code = CODE, fp = FP) =>
  s.call("PUT", `/tracks/${fp}`, { body: { id: who.id, code }, token: who.token });

/** @param {Awaited<ReturnType<typeof start>>} s */
const row = (s, fp = FP) =>
  s.db.prepare("SELECT code, mode, published, author FROM tracks WHERE fingerprint = ?").get(fp);

/** An honest run on the player's own track, as the phone sends it. @param {number} seed */
const run = (seed) => {
  const r = honest({ track: OWN, mode: "laps" }, 1, seed);
  return {
    track: FP,
    mode: "laps",
    laps: 1,
    time: r.time,
    ghost: writeSamples(r.samples),
    at: [home.x, home.y],
    table: [OWN.cols, OWN.rows],
  };
};

test("publishing stores the code, marks the track published and makes the publisher its author", async (t) => {
  const s = await real(t);
  const me = await s.claim("Goofy Taco");
  const answer = await publish(s, me);
  const { name, ...rest } = answer.body;
  assert.ok(readTrackName(name), "a name is drawn for a game that sends none");
  assert.deepEqual(
    [answer.status, rest],
    [
      201,
      {
        already: false,
        builtIn: false,
        author: "Goofy Taco",
        yours: true,
        newest: true,
        layers: "",
      },
    ],
  );
  const r = row(s);
  assert.equal(r?.code, CODE);
  assert.equal(r?.mode, "laps");
  assert.ok(Number(r?.published) > 0);
  assert.equal(r?.author, me.id, "linked by the player's ID, not the name");
});

test("the author survives a rename and the board's by-line follows the new name", async (t) => {
  const s = await real(t);
  const me = await s.claim("Goofy Taco");
  await publish(s, me);
  await s.call("PUT", `/players/${me.id}`, { body: { name: "Wacky Narwhal" }, token: me.token });
  const other = await s.claim("Silly Walrus");
  const answer = await publish(s, other);
  assert.deepEqual(
    [answer.status, answer.body?.author, answer.body?.already],
    [200, "Wacky Narwhal", true],
  );
});

test("the first to publish is the author; a second publish, or another player's, changes nothing", async (t) => {
  const s = await real(t);
  const first = await s.claim("Goofy Taco");
  const second = await s.claim("Silly Walrus");
  const { name } = (await publish(s, first)).body;
  const published = row(s)?.published;
  const again = await publish(s, first);
  assert.deepEqual(
    [again.status, again.body],
    [
      200,
      {
        already: true,
        builtIn: false,
        author: "Goofy Taco",
        name,
        yours: true,
        newest: true,
        layers: "",
      },
    ],
  );
  const other = await publish(s, second);
  assert.deepEqual(
    [other.status, other.body?.already, other.body?.author],
    [200, true, "Goofy Taco"],
  );
  assert.equal(row(s)?.author, first.id);
  assert.equal(row(s)?.published, published);
});

test("a built-in track is already published: no author, nothing changes", async (t) => {
  const s = await real(t);
  const me = await s.claim("Goofy Taco");
  const before = row(s, fingerprintOfCode(SHORT));
  const answer = await publish(s, me, SHORT, fingerprintOfCode(SHORT));
  assert.deepEqual(
    [answer.status, answer.body],
    [
      200,
      {
        already: true,
        builtIn: true,
        author: null,
        name: null,
        yours: false,
        newest: true,
        layers: "",
      },
    ],
  );
  assert.deepEqual({ ...row(s, fingerprintOfCode(SHORT)) }, { ...before });
});

test("a publish needs the player's own token", async (t) => {
  const s = await real(t);
  const me = await s.claim("Goofy Taco");
  const other = await s.claim("Silly Walrus");
  assert.equal(
    (await s.call("PUT", `/tracks/${FP}`, { body: { id: me.id, code: CODE } })).status,
    401,
  );
  assert.equal((await publish(s, { id: me.id, token: other.token })).status, 401);
  assert.equal(row(s), undefined);
});

test("a code that does not read, does not match its address or is too long is refused", async (t) => {
  const s = await real(t);
  const me = await s.claim("Goofy Taco");
  for (const code of [
    "",
    "T1",
    "not a code",
    `${CODE}A`,
    "T".repeat(100),
    CODE.replace(/.$/, "_"),
  ]) {
    const answer = await publish(s, me, code);
    assert.equal(answer.status, 400, code.slice(0, 20));
  }
  assert.equal(
    (await publish(s, me, CODE, fingerprintOfCode(SHORT))).status,
    400,
    "another fingerprint",
  );
  assert.equal((await publish(s, me, CODE, "short")).status, 404, "not a fingerprint");
  assert.equal(row(s), undefined);
});

test("10 publishes an hour for a player, refused ones counted too", async (t) => {
  const s = await real(t);
  const me = await s.claim("Goofy Taco");
  for (let i = 0; i < 10; i++) {
    assert.equal((await publish(s, me, "bad")).status, 400);
    // The calls an ID may make a minute are another limit.
    if (i % 4 === 3) s.wait(61_000);
  }
  assert.equal((await publish(s, me)).status, 429);
  s.wait(60 * 60 * 1000 + 1);
  assert.equal((await publish(s, me)).status, 201);
});

test("publishing again, as after a lost reply, is not counted toward the hour", async (t) => {
  const s = await real(t);
  const me = await s.claim("Goofy Taco");
  assert.equal((await publish(s, me)).status, 201);
  for (let i = 0; i < 12; i++) {
    assert.equal((await publish(s, me)).status, 200);
    if (i % 4 === 3) s.wait(61_000);
  }
  // Nine more new codes are still allowed: only the first publish was counted.
  for (let i = 0; i < 9; i++) {
    assert.equal((await publish(s, me, "bad")).status, 400);
    if (i % 4 === 3) s.wait(61_000);
  }
  assert.equal((await publish(s, me, "bad")).status, 429);
});

test("the runs stored before are checked at publish: the honest one stays, a fake is taken away and logged", async (t) => {
  const s = await withLog(t);
  const a = await s.claim("Goofy Taco");
  const b = await s.claim("Silly Walrus");
  const good = run(1);
  const fake = run(2);
  // A fake: the same run with a stretch of it jumped ahead.
  const raw = Buffer.from(fake.ghost, "base64");
  const samples = new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2).slice();
  for (let i = 40; i < samples.length / 4; i++) samples[i * 4] += 120;
  fake.ghost = writeSamples(samples);
  await s.call("POST", "/runs", { body: { id: a.id, runs: [good] }, token: a.token });
  await s.call("POST", "/runs", { body: { id: b.id, runs: [fake] }, token: b.token });
  assert.equal(
    s.db.prepare("SELECT count(*) AS n FROM results WHERE time IS NOT NULL").get()?.n,
    2,
    "both kept before: nothing to check them against",
  );
  assert.equal(s.logged.length, 0);
  await publish(s, a);
  const left = s.db.prepare("SELECT player FROM results WHERE time IS NOT NULL").all();
  assert.deepEqual(
    left.map((r) => ({ ...r })),
    [{ player: a.id }],
  );
  assert.equal(s.logged.length, 1);
  assert.match(s.logged[0], new RegExp(`^${b.id} .* tiles$`));
});

test("a run sent after the publish is checked like a built-in track's", async (t) => {
  const s = await withLog(t);
  const me = await s.claim("Goofy Taco");
  await publish(s, me);
  await s.call("POST", "/runs", { body: { id: me.id, runs: [run(3)] }, token: me.token });
  assert.equal(
    s.db.prepare("SELECT count(*) AS n FROM results WHERE time IS NOT NULL").get()?.n,
    1,
  );
  // A faster time whose ghost is not as long as the time says is refused and logged.
  const bad = run(3);
  bad.time = bad.time - 4;
  await s.call("POST", "/runs", { body: { id: me.id, runs: [bad] }, token: me.token });
  assert.equal(s.logged.length, 1);
  assert.match(s.logged[0], /length$/);
  assert.equal(
    s.db.prepare("SELECT time FROM results WHERE time IS NOT NULL").get()?.time,
    run(3).time,
  );
});

test("Opt out empties the author and the track stays published; Delete my times keeps the author", async (t) => {
  const s = await real(t);
  const me = await s.claim("Goofy Taco");
  const you = await s.claim("Silly Walrus");
  await publish(s, me);
  assert.equal((await s.call("DELETE", `/players/${me.id}/runs`, { token: me.token })).status, 204);
  assert.equal(row(s)?.author, me.id, "Delete my times keeps authorship");
  assert.equal((await s.call("DELETE", `/players/${me.id}`, { token: me.token })).status, 204);
  assert.equal(row(s)?.author, null);
  assert.ok(Number(row(s)?.published) > 0);
  const answer = await publish(s, you);
  assert.deepEqual([answer.body?.already, answer.body?.author], [true, null], "never a new author");
  assert.equal(row(s)?.author, null);
});

test("a track seen only by its fingerprint with another mode is refused at publish", async (t) => {
  const s = await real(t);
  const me = await s.claim("Goofy Taco");
  await s.call("POST", "/runs", {
    body: { id: me.id, runs: [{ ...run(4), mode: "aToB", laps: 1 }] },
    token: me.token,
  });
  assert.equal((await publish(s, me)).status, 400);
  assert.equal(row(s)?.code, null);
});

test("a run says the table it was raced on; one that does not fit the layout is refused, one that fits a bigger table is taken", async (t) => {
  const s = await withLog(t);
  const me = await s.claim("Goofy Taco");
  await publish(s, me);
  // A table too small for the layout where it says it sat: refused as a fake, not stored.
  const small = { ...run(5), table: [1, 1] };
  await s.call("POST", "/runs", { body: { id: me.id, runs: [small] }, token: me.token });
  assert.match(s.logged[0], /tiles$/);
  assert.equal(
    s.db.prepare("SELECT count(*) AS n FROM results WHERE time IS NOT NULL").get()?.n,
    0,
  );
  // A table that is not two sizes in range, or a table with no place, is a malformed run.
  for (const bad of [
    { table: [17, 8] },
    { table: [8, 0] },
    { table: [8] },
    { table: "8x5" },
    { at: null },
  ]) {
    const answer = await s.call("POST", "/runs", {
      body: { id: me.id, runs: [{ ...run(6), ...bad }] },
      token: me.token,
    });
    assert.equal(answer.status, 400, JSON.stringify(bad));
  }
});

test("the table raced on is kept with the result and goes back with a re-check", async (t) => {
  const s = await real(t);
  const me = await s.claim("Goofy Taco");
  await s.call("POST", "/runs", { body: { id: me.id, runs: [run(7)] }, token: me.token });
  assert.equal(
    s.db.prepare("SELECT place FROM results WHERE time IS NOT NULL").get()?.place,
    JSON.stringify([home.x, home.y, OWN.cols, OWN.rows]),
  );
});
