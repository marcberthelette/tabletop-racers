// Spec 32-06: the server takes a cross track, a `T5` code, and an older game cannot race it.
import assert from "node:assert/strict";
import test from "node:test";
import WebSocket from "ws";
import { fingerprintOfCode } from "../../server/boards.js";
import { writeCode } from "../../src/game/code.js";
import { EIGHT } from "../crosses.js";
import { GAME, start } from "./helpers.js";

const CODE = String(writeCode(EIGHT, "laps"));
const PLAIN = String(writeCode((await import("../../src/game/tracks.js")).TRACKS[0].track, "laps"));
const FP = fingerprintOfCode(CODE);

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

test("publish: a T5 track is listed", async (t) => {
  assert.ok(CODE.startsWith("T5"));
  const s = await real(t);
  const author = await s.claim("Goofy Taco");
  const published = await s.call("PUT", `/tracks/${FP}`, {
    body: { id: author.id, code: CODE, name: "Sticky Toast" },
    token: author.token,
  });
  assert.equal(published.status, 201, JSON.stringify(published.body));
  const list = await s.call("GET", "/tracks", { token: author.token, id: author.id });
  assert.ok(JSON.stringify(list.body).includes(CODE), "the online list holds it");
});

test("lobby: a game that reads tracks 4 cannot be in a room with a cross track", async (t) => {
  const s = await real(t);
  const host = await open(t, s.base, 5);
  host.send({ type: "create", name: "Goofy Taco", track: PLAIN, laps: 1, mode: "laps" });
  const { code } = await host.until("state");
  const old = await open(t, s.base, 4);
  old.send({ type: "join", code, name: "Slow Owl" });
  await old.until("state");
  await host.until("state");
  host.send({ type: "track", track: CODE, laps: 1 });
  assert.equal((await host.until("refused")).reason, "bad_track");

  const other = await open(t, s.base, 5);
  other.send({ type: "create", name: "Quick Fox", track: CODE, laps: 1, mode: "laps" });
  const crossing = (await other.until("state")).code;
  const late = await open(t, s.base, 4);
  late.send({ type: "join", code: crossing, name: "Slow Owl", spectate: true });
  assert.equal(await late.closed, 4000);
});

test("lobby: two games that read tracks 5 start a race on a cross track", async (t) => {
  const s = await real(t);
  const host = await open(t, s.base, 5);
  host.send({ type: "create", name: "Goofy Taco", track: CODE, laps: 1, mode: "laps" });
  const { code } = await host.until("state");
  const guest = await open(t, s.base, 5);
  guest.send({ type: "join", code, name: "Slow Owl" });
  assert.equal((await guest.until("state")).track, CODE);
  guest.send({ type: "ready", ready: true });
  await host.until("state");
  await host.until("state");
  host.send({ type: "start" });
  await guest.until("start");
});
