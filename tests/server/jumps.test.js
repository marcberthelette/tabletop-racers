// Spec 32-03: the server takes and judges a jump track, a `T4` code, and lobbies pass `a` on.
import assert from "node:assert/strict";
import test from "node:test";
import WebSocket from "ws";
import { fingerprintOfCode } from "../../server/boards.js";
import { boxOf, writeCode } from "../../src/game/code.js";
import { FIELDS, writeSamples } from "../../src/game/ghost.js";
import { GAP_ROAD_LAP } from "../jumps.js";
import { recorded } from "../recorded.js";
import { GAME, start } from "./helpers.js";

const TRACK = GAP_ROAD_LAP;
const CODE = String(writeCode(TRACK, "laps"));
const PLAIN = String(writeCode((await import("../../src/game/tracks.js")).TRACKS[0].track, "laps"));
const FP = fingerprintOfCode(CODE);
const home = boxOf(TRACK);

/** @param {import("node:test").TestContext} t */
const real = (t) =>
  start(t, {
    judge: undefined,
    flagLog: { add() {}, forget() {}, prune() {} },
    limits: { ipCalls: 100_000, ipNew: 1000, newPerDay: 1000 },
    live: { tickMs: 0, pingMs: 0, limits: { openLobbies: 100, lobbiesPerHour: 100 } },
  });

/** @param {import("node:test").TestContext} t @param {string} base @param {number} tracks */
async function open(t, base, tracks) {
  const socket = new WebSocket(base.replace("http", "ws") + "/live", { headers: { Origin: GAME } });
  t.after(() => socket.terminate());
  /** @type {any[]} */
  const got = [];
  socket.on("message", (data) => got.push(JSON.parse(data.toString())));
  const closed = new Promise((resolve) => {
    setTimeout(() => resolve("still open"), 1000).unref();
    socket.on("close", (code) => resolve(code));
  });
  await new Promise((resolve) => socket.on("open", resolve));
  const send = (/** @type {unknown} */ message) => socket.send(JSON.stringify(message));
  /** The next message of a type, waiting up to a second. @param {string} type */
  const until = async (type) => {
    for (let i = 0; i < 100; i++) {
      const at = got.findIndex((m) => m.type === type);
      if (at >= 0) return got.splice(at, 1)[0];
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    throw new Error(`no ${type}`);
  };
  send({ type: "hello", protocol: 2, tracks, tournaments: 1 });
  await until("hello");
  return { send, until, closed };
}

test("publish, list and judge: a T4 track is listed, a good run is on its board, a cut one not", async (t) => {
  assert.ok(CODE.startsWith("T4"));
  const s = await real(t);
  const good = await s.claim("Goofy Taco");
  const cheat = await s.claim("Wacky Narwhal");
  const published = await s.call("PUT", `/tracks/${FP}`, {
    body: { id: good.id, code: CODE, name: "Sticky Toast" },
    token: good.token,
  });
  assert.equal(published.status, 201, JSON.stringify(published.body));
  const list = await s.call("GET", "/tracks", { token: cheat.token, id: cheat.id });
  assert.ok(JSON.stringify(list.body).includes(CODE), "the online list holds it");
  const mine = await s.call("GET", `/players/${good.id}/tracks`, { token: good.token });
  assert.ok(JSON.stringify(mine.body).includes(CODE), "My tracks holds it");

  const run = recorded(TRACK, "laps", 1);
  const cut = run.samples.slice();
  for (let i = Math.floor(cut.length / FIELDS / 2) * FIELDS; i < cut.length; i += FIELDS) {
    cut.set([0, 0], i);
  }
  const send = (/** @type {typeof good} */ who, /** @type {Int16Array} */ samples) =>
    s.call("POST", "/runs", {
      body: {
        id: who.id,
        runs: [
          {
            track: FP,
            mode: "laps",
            laps: 1,
            time: run.time,
            ghost: writeSamples(samples),
            at: [home.x, home.y],
            table: [TRACK.cols, TRACK.rows],
          },
        ],
      },
      token: who.token,
    });
  assert.equal((await send(good, run.samples)).status, 200);
  assert.equal((await send(cheat, cut)).status, 200);
  const board = await s.call("GET", `/boards/${FP}/1`);
  assert.deepEqual(
    board.body.top.map((/** @type {{ name: string }} */ r) => r.name),
    ["Goofy Taco"],
  );
});

test("lobby: tracks 4 can pick and race a jump track, and `a` reaches the others", async (t) => {
  const s = await real(t);
  const host = await open(t, s.base, 4);
  host.send({ type: "create", name: "Goofy Taco", track: PLAIN, laps: 1, mode: "laps" });
  const { code } = await host.until("state");
  const guest = await open(t, s.base, 4);
  guest.send({ type: "join", code, name: "Slow Owl" });
  await guest.until("state");
  await host.until("state");
  host.send({ type: "track", track: CODE, laps: 1 });
  assert.equal((await guest.until("state")).track, CODE);
  guest.send({ type: "ready", ready: true });
  await host.until("state");
  host.send({ type: "start" });
  await guest.until("start");
  host.send({ type: "pos", x: 250, y: 320, h: 0, f: 100, n: 5, a: 1 });
  assert.equal((await guest.until("pos")).a, 1);
  host.send({ type: "pos", x: 250, y: 310, h: 0, f: 100, n: 7, a: 2 });
  assert.equal("a" in (await guest.until("pos")), false);
});

test("older game: tracks 3 keeps a jump track from being picked, and cannot join one", async (t) => {
  const s = await real(t);
  const host = await open(t, s.base, 4);
  host.send({ type: "create", name: "Goofy Taco", track: PLAIN, laps: 1, mode: "laps" });
  const { code } = await host.until("state");
  const old = await open(t, s.base, 3);
  old.send({ type: "join", code, name: "Slow Owl" });
  await old.until("state");
  await host.until("state");
  host.send({ type: "track", track: CODE, laps: 1 });
  assert.equal((await host.until("refused")).reason, "bad_track");
  host.send({ type: "leg", i: 0, track: CODE });
  assert.equal((await host.until("refused")).reason, "bad_track");

  const other = await open(t, s.base, 4);
  other.send({ type: "create", name: "Quick Fox", track: CODE, laps: 1, mode: "laps" });
  const jumping = (await other.until("state")).code;
  const late = await open(t, s.base, 3);
  late.send({ type: "join", code: jumping, name: "Slow Owl", spectate: true });
  assert.equal(await late.closed, 4000);
  const refused = await open(t, s.base, 3);
  refused.send({ type: "create", name: "Slow Owl", track: CODE, laps: 1, mode: "laps" });
  assert.equal((await refused.until("refused")).reason, "bad_track");
});
