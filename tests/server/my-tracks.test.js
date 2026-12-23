// Spec 20-05: a logged-in player asks for the tracks they published, each at its newest version.
import assert from "node:assert/strict";
import test from "node:test";
import { fingerprintOfCode } from "../../server/boards.js";
import { writeCode } from "../../src/game/code.js";
import { SHORT_LOOP } from "../../src/game/tracks.js";
import { start } from "./helpers.js";

const OPEN = { limits: { ipCalls: 100_000, ipNew: 1000, newPerDay: 1000 } };

/** @param {number} rotation */
const variant = (rotation) => {
  const tiles = SHORT_LOOP.tiles.map((t) => (t.type === "startFinish" ? { ...t, rotation } : t));
  const code = String(writeCode({ ...SHORT_LOOP, tiles }, "laps"));
  return { code, fp: fingerprintOfCode(code) };
};

/** @param {import("node:test").TestContext} t */
async function setup(t) {
  const s = await start(t, OPEN);
  const me = await s.claim("Goofy Taco");
  const other = await s.claim("Silly Walrus");
  /** @param {typeof me} who @param {{ code: string, fp: string }} layout @param {Record<string, unknown>} extra */
  const publish = (who, layout, extra) =>
    s.call("PUT", `/tracks/${layout.fp}`, {
      body: { id: who.id, code: layout.code, ...extra },
      token: who.token,
    });
  /** @param {typeof me} who @param {string} [id] */
  const mine = (who, id = who.id) => s.call("GET", `/players/${id}/tracks`, { token: who.token });
  return { ...s, me, other, publish, mine };
}

test("my named tracks come back, each at its newest version with all its fingerprints", async (t) => {
  const s = await setup(t);
  const [a, b, c] = [variant(90), variant(180), variant(270)];
  await s.publish(s.me, a, { name: "Sticky Toast" });
  await s.publish(s.me, b, { of: a.fp });
  await s.publish(s.me, c, { name: "Hot Jam" });
  const answer = await s.mine(s.me);
  assert.equal(answer.status, 200);
  assert.equal(answer.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(
    answer.body.tracks.map((/** @type {any} */ x) => [x.name, x.code, x.mode]),
    [
      ["Hot Jam", c.code, "laps"],
      ["Sticky Toast", b.code, "laps"],
    ],
  );
  assert.deepEqual([...answer.body.tracks[1].versions].sort(), [a.fp, b.fp].sort());
  assert.deepEqual((await s.mine(s.other)).body, { tracks: [] });
});

test("only the token's own player, with its own limit of 30 a minute", async (t) => {
  const s = await setup(t);
  assert.equal((await s.mine(s.other, s.me.id)).status, 401);
  assert.equal((await s.mine(s.me, crypto.randomUUID())).status, 404);
  assert.equal((await s.mine(s.me, "nonsense")).status, 400);
  assert.equal(
    (await s.call("PUT", `/players/${s.me.id}/tracks`, { token: s.me.token, body: {} })).status,
    405,
  );
  for (let i = 0; i < 30; i++) assert.equal((await s.mine(s.me)).status, 200);
  assert.equal((await s.mine(s.me)).status, 429);
  assert.equal((await s.publish(s.me, variant(90), {})).status, 201, "the other limit is apart");
});
