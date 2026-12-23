// Spec 25-03: the server takes a wide start track, a `T3` code, and old games keep playing.
import assert from "node:assert/strict";
import test from "node:test";
import WebSocket from "ws";
import { fingerprintOfCode } from "../../server/boards.js";
import { boxOf, writeCode } from "../../src/game/code.js";
import { FIELDS, writeSamples } from "../../src/game/ghost.js";
import { recorded } from "../recorded.js";
import { wideStartLoop } from "../wide.js";
import { GAME, start } from "./helpers.js";

const TRACK = { ...wideStartLoop(0), cols: 12, rows: 8 };
const CODE = String(writeCode(TRACK, "laps"));
const FP = fingerprintOfCode(CODE);
const home = boxOf(TRACK);

/** @param {import("node:test").TestContext} t */
const real = (t) =>
  start(t, {
    judge: undefined,
    flagLog: { add() {}, forget() {}, prune() {} },
    limits: { ipCalls: 100_000, ipNew: 1000, newPerDay: 1000 },
    live: { tickMs: 0, pingMs: 0 },
  });

/** @param {import("node:test").TestContext} t @param {string} base @param {Record<string, unknown>} hello */
async function open(t, base, hello) {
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
  /** The first message of a type, waiting up to a second. @param {string} type */
  const until = async (type) => {
    for (let i = 0; i < 100; i++) {
      const found = got.find((m) => m.type === type);
      if (found) return found;
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    throw new Error(`no ${type}`);
  };
  send({ type: "hello", protocol: 2, ...hello });
  assert.deepEqual(await until("hello"), { type: "hello", protocol: 2 });
  return { send, until, closed };
}

test("publish and judge: a T3 track takes a good run on its board and not a cut one", async (t) => {
  assert.ok(CODE.startsWith("T3"));
  const s = await real(t);
  const good = await s.claim("Goofy Taco");
  const cheat = await s.claim("Wacky Narwhal");
  const published = await s.call("PUT", `/tracks/${FP}`, {
    body: { id: good.id, code: CODE },
    token: good.token,
  });
  assert.equal(published.status, 201);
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

test("lobby: a game with tracks 3 makes a T3 room, and a game without it is closed with 4000", async (t) => {
  const s = await real(t);
  const host = await open(t, s.base, { tracks: 3 });
  host.send({ type: "create", name: "Goofy Taco", track: CODE, laps: 1, mode: "laps" });
  const { code, track } = await host.until("state");
  assert.equal(track, CODE);
  const old = await open(t, s.base, {});
  old.send({ type: "join", code, name: "Slow Owl" });
  assert.equal(await old.closed, 4000);
  // Anything but a number of 3 or more reads as absent.
  const odd = await open(t, s.base, { tracks: "3" });
  odd.send({ type: "join", code, name: "Slow Owl" });
  assert.equal(await odd.closed, 4000);
});
