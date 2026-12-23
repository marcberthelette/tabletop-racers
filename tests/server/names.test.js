// Spec 20-02: publishing under a unique name, new versions and renames from the author only, only
// the newest version in the list, and a name on every published layout's answers.
import assert from "node:assert/strict";
import test from "node:test";
import { fingerprintOfCode } from "../../server/boards.js";
import { writeCode } from "../../src/game/code.js";
import { readTrackName } from "../../src/game/track-names.js";
import { SHORT_LOOP, TRACKS } from "../../src/game/tracks.js";
import { run, start } from "./helpers.js";

const OPEN = { limits: { ipCalls: 100_000, ipNew: 1000, newPerDay: 1000 } };
const MINUTE = 60_000;

/** Short loop with its start turned: layouts no built-in track has. @param {number} rotation */
const variant = (rotation) => {
  const track = {
    ...SHORT_LOOP,
    tiles: SHORT_LOOP.tiles.map((t) => (t.type === "startFinish" ? { ...t, rotation } : t)),
  };
  const code = String(writeCode(track, "laps"));
  return { code, fp: fingerprintOfCode(code) };
};
/** Every built-in track as an A to B or a loop of its own, for more layouts. */
const layouts = () => {
  const out = [variant(90)];
  for (const t of TRACKS) {
    for (const rotation of [90, 180, 270]) {
      const track = {
        ...t.track,
        tiles: t.track.tiles.map((x) => (x.type === "startFinish" ? { ...x, rotation } : x)),
      };
      const code = writeCode(track, t.mode);
      if (code !== null && !out.some((o) => o.code === code)) {
        out.push({ code, fp: fingerprintOfCode(code) });
      }
    }
  }
  const builtIn = new Set(TRACKS.map((t) => writeCode(t.track, t.mode)));
  return out.filter((o) => !builtIn.has(o.code));
};
const [A, B, C, D] = layouts();
const BUILT = (() => {
  const code = String(writeCode(SHORT_LOOP, "laps"));
  return { code, fp: fingerprintOfCode(code) };
})();

/** @typedef {Awaited<ReturnType<typeof start>>} Server */
/** @typedef {{ id: string, token: string, name: string }} Who */
/** @typedef {{ code: string, fp: string }} Layout */

/** @param {Server} s @param {Who} who @param {Layout} layout @param {Record<string, unknown>} [extra] */
const publish = (s, who, layout, extra = {}) => {
  // Past the ten calls a minute.
  s.wait(MINUTE / 5);
  return s.call("PUT", `/tracks/${layout.fp}`, {
    body: { id: who.id, code: layout.code, ...extra },
    token: who.token,
  });
};
/** @param {Server} s @param {Who} who @param {Layout} layout @param {string} name */
const rename = (s, who, layout, name) => {
  s.wait(MINUTE / 5);
  return s.call("PUT", `/tracks/${layout.fp}/name`, {
    body: { id: who.id, name },
    token: who.token,
  });
};
/** @param {Server} s @param {Who} who */
const list = async (s, who) => {
  s.wait(15_000);
  const { body } = await s.call("GET", "/tracks", { id: who.id, token: who.token });
  return body.tracks;
};
/** @param {Server} s @param {Layout} layout */
const board = async (s, layout) => (await s.call("GET", `/boards/${layout.fp}/1`)).body;
/** @param {Server} s */
const stored = (s) =>
  s.db
    .prepare(
      `SELECT t.fingerprint, t.published IS NOT NULL AS published, n.name FROM tracks t
        LEFT JOIN names n ON n.id = t.named ORDER BY t.id`,
    )
    .all()
    .map((r) => ({ ...r }));
/** @param {import("node:test").TestContext} t */
const two = async (t) => {
  const s = await start(t, OPEN);
  return { s, me: await s.claim("Goofy Taco"), other: await s.claim("Silly Walrus") };
};

test("asking about an unpublished layout stores nothing and costs none of the ten", async (t) => {
  const { s, me } = await two(t);
  const before = stored(s);
  for (let i = 0; i < 12; i++) {
    const answer = await publish(s, me, A, { ask: true });
    assert.deepEqual([answer.status, answer.body], [404, { error: "no track" }]);
  }
  assert.deepEqual(stored(s), before);
  assert.equal((await publish(s, me, A, { name: "Sticky Toast" })).status, 201);
  const mine = await publish(s, me, A, { ask: true });
  assert.deepEqual(
    [mine.status, mine.body],
    [
      200,
      {
        already: true,
        builtIn: false,
        author: "Goofy Taco",
        name: "Sticky Toast",
        yours: true,
        newest: true,
        layers: "",
      },
    ],
  );
  const built = await publish(s, me, BUILT, { ask: true });
  assert.deepEqual(
    [built.body.builtIn, built.body.name, built.body.yours, built.body.newest],
    [true, null, false, true],
  );
  assert.equal((await publish(s, me, A, { ask: true, name: "Hot Jam" })).status, 400);
  assert.equal((await publish(s, me, A, { ask: "yes" })).status, 400);
});

test("publishing takes the name", async (t) => {
  const { s, me } = await two(t);
  const answer = await publish(s, me, A, { name: " Sticky Toast " });
  assert.deepEqual(
    [answer.status, answer.body.name, answer.body.yours, answer.body.newest],
    [201, "Sticky Toast", true, true],
  );
});

test("a taken name is refused with a free one and nothing is stored", async (t) => {
  const { s, me, other } = await two(t);
  await publish(s, me, A, { name: "Sticky Toast" });
  const before = stored(s);
  const answer = await publish(s, other, B, { name: "Sticky Toast" });
  assert.equal(answer.status, 409);
  assert.equal(answer.body.error, "taken");
  assert.ok(readTrackName(answer.body.suggestion));
  assert.notEqual(answer.body.suggestion, "Sticky Toast");
  assert.deepEqual(stored(s), before);
  const cased = await publish(s, other, B, { name: "sticky toast" });
  assert.deepEqual([cased.status, cased.body], [400, { error: "bad name" }]);
});

test("a new version replaces the old one in the list, and the old board keeps its times", async (t) => {
  const { s, me } = await two(t);
  await publish(s, me, A, { name: "Sticky Toast" });
  await s.call("POST", "/runs", {
    body: { id: me.id, runs: [run({ track: A.fp, laps: 1 })] },
    token: me.token,
  });
  const answer = await publish(s, me, B, { of: A.fp });
  assert.deepEqual(
    [answer.status, answer.body.name, answer.body.newest],
    [201, "Sticky Toast", true],
  );
  const rows = await list(s, me);
  assert.deepEqual(
    rows.map((r) => [r.code, r.name, r.tries, r.laps, r.mine, r.author]),
    [[B.code, "Sticky Toast", 0, 3, false, "Goofy Taco"]],
  );
  const old = await board(s, A);
  assert.equal(old.top.length, 1);
  assert.equal(old.name, "Sticky Toast");
  assert.equal((await publish(s, me, A, { ask: true })).body.newest, false);
  // Going back to the earlier layout makes it the newest again.
  const back = await publish(s, me, A, { of: B.fp });
  assert.deepEqual([back.status, back.body.already, back.body.newest], [200, true, true]);
  assert.deepEqual(
    (await list(s, me)).map((r) => r.code),
    [A.code],
  );
});

test("only the author adds a version or renames", async (t) => {
  const { s, me, other } = await two(t);
  await publish(s, me, A, { name: "Sticky Toast" });
  const before = stored(s);
  const version = await publish(s, other, B, { of: A.fp });
  assert.deepEqual([version.status, version.body], [403, { error: "not author" }]);
  const renamed = await rename(s, other, A, "Hot Jam");
  assert.deepEqual([renamed.status, renamed.body], [403, { error: "not author" }]);
  assert.deepEqual(stored(s), before);
});

test("a version that belongs elsewhere is refused with whose it is", async (t) => {
  const { s, me, other } = await two(t);
  await publish(s, me, A, { name: "Sticky Toast" });
  await publish(s, other, B, { name: "Hot Jam" });
  const held = await publish(s, me, B, { of: A.fp });
  assert.deepEqual(
    [held.status, held.body],
    [409, { error: "exists", name: "Hot Jam", author: "Silly Walrus" }],
  );
  const built = await publish(s, me, BUILT, { of: A.fp });
  assert.deepEqual(
    [built.status, built.body],
    [409, { error: "exists", name: null, author: null }],
  );
  for (const of of [C.fp, BUILT.fp, "nonsense"]) {
    const answer = await publish(s, me, D, { of });
    assert.deepEqual([answer.status, answer.body], [404, { error: "no track" }], of);
  }
});

test("a rename changes every version at once and frees the old name", async (t) => {
  const { s, me, other } = await two(t);
  await publish(s, me, A, { name: "Sticky Toast" });
  await publish(s, me, B, { of: A.fp });
  await board(s, A);
  const answer = await rename(s, me, A, "Hot Jam");
  assert.deepEqual([answer.status, answer.body], [200, { name: "Hot Jam" }]);
  assert.equal((await board(s, A)).name, "Hot Jam");
  assert.equal((await board(s, B)).name, "Hot Jam");
  assert.equal((await rename(s, me, B, "Hot Jam")).status, 200);
  assert.equal((await publish(s, other, C, { name: "Sticky Toast" })).status, 201);
  const taken = await rename(s, me, A, "Sticky Toast");
  assert.deepEqual([taken.status, taken.body.error], [409, "taken"]);
  assert.equal((await rename(s, me, A, "Nope")).body.error, "bad name");
  assert.equal((await rename(s, me, D, "Hot Mug")).body.error, "no track");
  assert.equal((await rename(s, me, BUILT, "Hot Mug")).body.error, "no track");
});

test("a name sent with a version renames in the same write, or nothing is published", async (t) => {
  const { s, me, other } = await two(t);
  await publish(s, me, A, { name: "Sticky Toast" });
  await publish(s, other, C, { name: "Hot Jam" });
  const before = stored(s);
  assert.equal((await publish(s, me, B, { of: A.fp, name: "Hot Jam" })).status, 409);
  assert.deepEqual(stored(s), before);
  const answer = await publish(s, me, B, { of: A.fp, name: "Cold Mug" });
  assert.deepEqual([answer.status, answer.body.name], [201, "Cold Mug"]);
  assert.equal((await board(s, A)).name, "Cold Mug");
});

test("an author who opts out leaves the name taken and no author", async (t) => {
  const { s, me, other } = await two(t);
  await publish(s, me, A, { name: "Sticky Toast" });
  await s.call("DELETE", `/players/${me.id}`, { token: me.token });
  assert.deepEqual(
    (await list(s, other)).map((r) => [r.name, r.author]),
    [["Sticky Toast", null]],
  );
  assert.equal((await board(s, A)).author, null);
  assert.equal((await publish(s, other, B, { name: "Sticky Toast" })).status, 409);
  assert.equal((await publish(s, other, B, { of: A.fp })).status, 403);
  assert.equal((await rename(s, other, A, "Hot Jam")).status, 403);
});

test("an older game publishes with a drawn name; a published layout ignores a name", async (t) => {
  const { s, me } = await two(t);
  const first = await publish(s, me, A);
  assert.equal(first.status, 201);
  assert.ok(readTrackName(first.body.name));
  const again = await publish(s, me, A, { name: "not a name" });
  assert.deepEqual([again.status, again.body.name], [200, first.body.name]);
});

test("ten changes an hour, then 429; a call that changes nothing still works", async (t) => {
  const { s, me, other } = await two(t);
  await publish(s, me, A, { name: "Sticky Toast" });
  await publish(s, other, B, { name: "Hot Jam" });
  for (let i = 0; i < 9; i++) {
    const answer = await rename(s, me, A, i % 2 ? "Sticky Toast" : "Cold Mug");
    assert.equal(answer.status, 200, String(i));
  }
  const eleventh = await rename(s, me, A, "Sticky Toast");
  assert.equal(eleventh.status, 429);
  assert.equal((await publish(s, me, B, { of: A.fp })).status, 429);
  assert.equal((await rename(s, me, A, "Cold Mug")).status, 200, "the name it has");
  assert.equal((await publish(s, me, A)).status, 200);
});
