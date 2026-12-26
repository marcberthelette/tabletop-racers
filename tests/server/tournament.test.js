// Spec 31-03: the tournament over the lobby's socket.
import assert from "node:assert/strict";
import test from "node:test";
import WebSocket from "ws";
import { writeCode } from "../../src/game/code.js";
import { mulberry32 } from "../../src/game/rng.js";
import { TRACKS } from "../../src/game/tracks.js";
import { GAME, start } from "./helpers.js";

const CODES = TRACKS.filter((t) => t.mode === "laps").map(
  (t) => /** @type {string} */ (writeCode(t.track, t.mode)),
);

/**
 * A server with live play on, and a way to open sockets to it. Sockets queue what they receive;
 * `t.after` ends them.
 * @param {import("node:test").TestContext} t
 * @param {Record<string, unknown>} [live]
 */
async function setup(t, live = {}) {
  const random = mulberry32(5);
  /** @type {string[]} */
  const lines = [];
  const server = await start(t, {
    random,
    log: (line) => lines.push(JSON.stringify(line)),
    live: { tickMs: 0, pingMs: 0, ...live },
  });
  const url = server.base.replace("http", "ws") + "/live";
  /** @type {Client[]} */
  const opened = [];
  t.after(() => opened.forEach((c) => c.socket.terminate()));
  /** A game that reads tournaments, or with `old` one that does not. */
  async function connect({ old = false } = {}) {
    const client = new Client(url, { Origin: GAME });
    opened.push(client);
    await client.ready;
    client.send({ type: "hello", protocol: 2, ...(old ? {} : { tournaments: 1 }) });
    assert.deepEqual(await client.next(), { type: "hello", protocol: 2 });
    return client;
  }
  return { ...server, lines, url, connect, ticks: () => server.app.live.tick() };
}

/** One socket: what it receives is queued, and its close is a promise. */
class Client {
  /** @param {string} url @param {Record<string, string>} headers */
  constructor(url, headers) {
    this.socket = new WebSocket(url, { headers });
    /** @type {unknown[]} */
    this.queue = [];
    /** @type {((m: unknown) => void)[]} */
    this.waiting = [];
    this.pongs = 0;
    this.ready = new Promise((resolve) => {
      this.socket.on("open", () => resolve(undefined));
      this.socket.on("error", () => resolve(undefined));
    });
    /** @type {Promise<{ code: number, reason: string }>} */
    this.closed = new Promise((resolve) =>
      this.socket.on("close", (code, reason) => resolve({ code, reason: reason.toString() })),
    );
    this.socket.on("ping", () => {});
    this.socket.on("message", (data) => {
      const message = JSON.parse(data.toString());
      const waiter = this.waiting.shift();
      if (waiter) waiter(message);
      else this.queue.push(message);
    });
  }
  /** @param {unknown} message */
  send(message) {
    this.socket.send(typeof message === "string" ? message : JSON.stringify(message));
  }
  /** The next message, waiting up to a second. */
  next() {
    if (this.queue.length) return Promise.resolve(/** @type {any} */ (this.queue.shift()));
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("no message")), 1000);
      this.waiting.push((m) => (clearTimeout(timer), resolve(m)));
    });
  }
  /** The next message of this type, skipping others. @param {string} type */
  async until(type) {
    for (;;) {
      const m = await this.next();
      if (m.type === type) return m;
    }
  }
  /** Whether nothing arrives for a short while. */
  async quiet() {
    await new Promise((done) => setTimeout(done, 40));
    return this.queue.length === 0;
  }
}

/** A host and a guest in one lobby. @param {Awaited<ReturnType<typeof setup>>} s @param {boolean} [old] the guest's game */
async function pair(s, old = false) {
  const host = await s.connect();
  host.send({ type: "create", name: "Quick Fox", track: CODES[0], laps: 3, mode: "laps" });
  const { code } = await host.until("state");
  const guest = await s.connect({ old });
  guest.send({ type: "join", code, name: "Slow Owl" });
  await guest.until("state");
  await host.until("state");
  return { host, guest, code };
}

/** @param {Client} host */
function legs(host) {
  for (let i = 0; i < 4; i++) host.send({ type: "leg", i, track: CODES[i + 1] });
}
const SET = { type: "tournament", races: 4, laps: 1, order: "reverse" };

/** The next `state` whose tournament satisfies `is`. @param {Client} client @param {(t: any) => boolean} is */
async function stateWhere(client, is) {
  for (;;) {
    const state = await client.until("state");
    if (is(state.tournament)) return state;
  }
}

test("tournament: 4 races over the socket, points and next track, the last done", async (t) => {
  const s = await setup(t);
  const { host, guest } = await pair(s);
  legs(host);
  host.send(SET);
  const set = await stateWhere(guest, (x) => x !== null);
  assert.equal(set.track, CODES[1]);
  for (let n = 1; n <= 4; n++) {
    guest.send({ type: "ready", ready: true });
    await host.until("state");
    host.send({ type: "start" });
    await host.until("start");
    s.wait(5000);
    s.ticks();
    host.send({ type: "finish", steps: 100 });
    await host.until("finished");
    guest.send({ type: "finish", steps: 200 });
    const after = await stateWhere(host, (x) => x?.standings[0]?.points === n);
    assert.equal(after.tournament.done, n === 4);
    assert.equal(after.track, CODES[n < 4 ? n + 1 : 4]);
  }
});

test("tournament: an old game keeps it from being set, and is closed once one is", async (t) => {
  const s = await setup(t);
  const { host } = await pair(s, true);
  legs(host);
  host.send(SET);
  assert.deepEqual(await host.until("refused"), { type: "refused", reason: "old_game" });
  const other = await pair(s);
  legs(other.host);
  other.host.send(SET);
  await stateWhere(other.host, (x) => x !== null);
  const late = await s.connect({ old: true });
  late.send({ type: "join", code: other.code, name: "Old Hen" });
  assert.deepEqual(await late.closed, { code: 4000, reason: "update" });
});
