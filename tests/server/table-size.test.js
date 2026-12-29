// Spec 34-02: Small and Large tracks on the server.
import assert from "node:assert/strict";
import test from "node:test";
import { fingerprintOfCode } from "../../server/boards.js";
import { resize } from "../../src/game/builder.js";
import { boxOf, writeCode } from "../../src/game/code.js";
import { writeSamples } from "../../src/game/ghost.js";
import { surfacesOf, writeLayers } from "../../src/game/layers.js";
import { honest } from "../honest.js";
import { loop } from "../tables.js";
import { start } from "./helpers.js";

const OPEN = { limits: { ipCalls: 100_000, ipNew: 1000, newPerDay: 1000 } };

/** @param {import("../../src/game/track.js").Track} track */
const named = (track) => {
  const code = String(writeCode(track, "laps"));
  const surfaces = surfacesOf(String(writeLayers(track, "laps")));
  return { code, surfaces, fp: fingerprintOfCode(surfaces ? `${code}.${surfaces}` : code) };
};

/** @param {import("node:test").TestContext} t */
async function server(t) {
  /** @type {string[]} */
  const logged = [];
  const flagLog = {
    add: (/** @type {string} */ l) => void logged.push(l),
    forget() {},
    prune() {},
  };
  const s = await start(t, { judge: undefined, flagLog, ...OPEN });
  const me = await s.claim("Goofy Taco");
  const publish = (/** @type {{ code: string, surfaces?: string, fp: string }} */ what) =>
    s.call("PUT", `/tracks/${what.fp}`, {
      body: {
        id: me.id,
        code: what.code,
        ...(what.surfaces ? { surfaces: what.surfaces } : {}),
      },
      token: me.token,
    });
  return Object.assign(s, { me, publish, logged });
}

test("a Large track is published and its board answers", async (t) => {
  const s = await server(t);
  const large = named(/** @type {any} */ (resize(loop(14, 4), "large")));
  assert.match(large.code, /^T7/);
  assert.equal((await s.publish(large)).status, 201);
  assert.equal((await s.call("GET", `/boards/${large.fp}/1`)).status, 200);
});

test("a bare T7 code is bad code; surfaces that do not suit the code are bad layers", async (t) => {
  const s = await server(t);
  const large = named(/** @type {any} */ (resize(loop(14, 4), "large")));
  const bare = await s.publish({ code: large.code, fp: fingerprintOfCode(large.code) });
  assert.deepEqual([bare.status, bare.body.error], [400, "bad code"]);
  const wrong = { code: large.code, surfaces: "O1E", fp: large.fp };
  const answer = await s.publish(wrong);
  assert.deepEqual([answer.status, answer.body.error], [400, "bad layers"]);
});

test("a run on a published Small track is checked on 8 by 6", async (t) => {
  const s = await server(t);
  const track = /** @type {any} */ (resize(loop(6, 4), "small"));
  const small = named(track);
  assert.equal((await s.publish(small)).status, 201);
  const r = honest({ track, mode: "laps" }, 1, 3);
  const home = boxOf(track);
  const run = {
    track: small.fp,
    mode: "laps",
    laps: 1,
    time: r.time,
    ghost: writeSamples(r.samples),
    at: [home.x, home.y],
  };
  const send = (/** @type {Record<string, unknown>} */ extra) =>
    s.call("POST", "/runs", {
      body: { id: s.me.id, runs: [{ ...run, ...extra }] },
      token: s.me.token,
    });
  // A sent table the layout does not fit is still refused.
  await send({ table: [6, 4] });
  assert.match(s.logged.at(-1) ?? "", /tiles$/);
  assert.equal((await send({ table: [17, 10] })).status, 400);
  assert.equal((await send({ table: [16, 10] })).status, 200);
  assert.equal(
    s.db.prepare("SELECT count(*) AS n FROM results WHERE time IS NOT NULL").get()?.n,
    1,
  );
});
