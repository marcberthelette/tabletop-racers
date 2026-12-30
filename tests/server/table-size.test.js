// Spec 34-02: Small and Large tracks on the server.
import assert from "node:assert/strict";
import test from "node:test";
import { fingerprintOfCode } from "../../server/boards.js";
import { resize } from "../../src/game/builder.js";
import { boxOf, writeCode } from "../../src/game/code.js";
import { writeSamples } from "../../src/game/ghost.js";
import { gatesOf, withGates } from "../../src/game/gates.js";
import { routeOf, surfacesOf, writeLayers } from "../../src/game/layers.js";
import { roomTrack } from "../../src/game/lobby.js";
import { checkTrack } from "../../src/game/track.js";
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

test("a Large track with a boost pad and gates of its own takes a run and a room", async (t) => {
  const s = await server(t);
  const base = /** @type {any} */ (resize(loop(14, 4), "large"));
  const check = checkTrack(base, "laps");
  assert.ok(check.ok);
  const boost = check.path[2];
  const items = { ...base, tiles: base.tiles.map((/** @type {any} */ x) => ({ ...x })) };
  items.tiles.find((/** @type {any} */ x) => x.x === boost.x && x.y === boost.y).item = "boost";
  const itemCheck = checkTrack(items, "laps");
  assert.ok(itemCheck.ok);
  const track = withGates(items, itemCheck, [5, 11]);
  const layers = String(writeLayers(track, "laps"));
  const what = named(track);
  assert.match(layers, /^G1/);
  assert.match(what.surfaces, /^S1/);
  s.wait(6000);
  const published = await s.call("PUT", `/tracks/${what.fp}`, {
    body: { id: s.me.id, code: what.code, surfaces: what.surfaces, layers: routeOf(layers) },
    token: s.me.token,
  });
  assert.deepEqual([published.status, published.body.layers], [201, routeOf(layers)]);
  const r = honest({ track, mode: "laps" }, 1, 3, 0);
  const home = boxOf(track);
  s.wait(6000);
  await s.call("POST", "/runs", {
    body: {
      id: s.me.id,
      runs: [
        {
          track: what.fp,
          mode: "laps",
          laps: 1,
          time: r.time,
          ghost: writeSamples(r.samples),
          at: [home.x, home.y],
          table: [track.cols, track.rows],
        },
      ],
    },
    token: s.me.token,
  });
  s.wait(15_000);
  assert.equal((await s.call("GET", `/boards/${what.fp}/1`)).body.top.length, 1);
  assert.deepEqual(s.logged, []);
  const room = roomTrack(what.code, routeOf(layers), what.surfaces);
  assert.ok(room);
  assert.deepEqual(gatesOf(room.track, "laps"), [5, 11]);
});
