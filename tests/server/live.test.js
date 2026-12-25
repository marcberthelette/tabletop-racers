import assert from "node:assert/strict";
import test from "node:test";
import WebSocket from "ws";
import { writeCode } from "../../src/game/code.js";
import { mulberry32 } from "../../src/game/rng.js";
import { SHORT_LOOP } from "../../src/game/tracks.js";
import { WIDE_LAP } from "../wide.js";
import { GAME, start } from "./helpers.js";

const CODE = /** @type {string} */ (writeCode(SHORT_LOOP, "laps"));
const MINUTE = 60_000;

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
  /** @param {{ origin?: string | null, ip?: string, hello?: boolean }} [how] */
  async function connect({ origin = GAME, ip, hello = true } = {}) {
    /** @type {Record<string, string>} */
    const headers = {};
    if (origin) headers.Origin = origin;
    if (ip) headers["CF-Connecting-IP"] = ip;
    const client = new Client(url, headers);
    opened.push(client);
    await client.ready;
    if (hello) {
      client.send({ type: "hello", protocol: 2 });
      assert.deepEqual(await client.next(), { type: "hello", protocol: 2 });
    }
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

const create = (over = {}) => ({
  type: "create",
  name: "Quick Fox",
  track: CODE,
  laps: 3,
  mode: "laps",
  ...over,
});

/** A host with a lobby; answers the client and its code. @param {Awaited<ReturnType<typeof setup>>} s @param {string} [ip] */
async function hosted(s, ip) {
  const host = await s.connect({ ip });
  host.send(create());
  const state = await host.until("state");
  return { host, code: /** @type {string} */ (state.code), state };
}

/** A host and a guest in one lobby. @param {Awaited<ReturnType<typeof setup>>} s */
async function pair(s) {
  const { host, code, state } = await hosted(s);
  const guest = await s.connect();
  guest.send({ type: "join", code, name: "Slow Owl" });
  await guest.until("state");
  await host.until("state");
  return { host, guest, code, hostId: /** @type {string} */ (state.you) };
}

test("create and join: both are told the members and the code", async (t) => {
  const s = await setup(t);
  const { host, guest, code } = await pair(s);
  assert.match(code, /^[A-Z]{4}$/);
  guest.send({ type: "ready", ready: true });
  const seenByHost = await host.until("state");
  assert.equal(seenByHost.members.length, 2);
  assert.equal(seenByHost.code, code);
  assert.notEqual(seenByHost.you, (await guest.until("state")).you);
});

test("protocol: a different number is answered with 4000 update and the socket closes", async (t) => {
  const s = await setup(t);
  const client = await s.connect({ hello: false });
  client.send({ type: "hello", protocol: 1 });
  assert.deepEqual(await client.closed, { code: 4000, reason: "update" });
});

test("protocol: nothing valid in 10 seconds closes with 4001 handshake", async (t) => {
  const s = await setup(t, { handshakeMs: 60 });
  const client = await s.connect({ hello: false });
  assert.deepEqual(await client.closed, { code: 4001, reason: "handshake" });
});

test("protocol: a frame before hello is dropped and the socket stays open", async (t) => {
  const s = await setup(t);
  const client = await s.connect({ hello: false });
  client.send(create());
  client.send("not json");
  client.send({ type: "hello", protocol: 2 });
  assert.deepEqual(await client.next(), { type: "hello", protocol: 2 });
});

test("clock: time is answered with the same t and the server's whole milliseconds", async (t) => {
  const s = await setup(t);
  const client = await s.connect();
  client.send({ type: "time", t: 123.5 });
  assert.deepEqual(await client.next(), { type: "time", t: 123.5, s: s.now() });
  s.wait(1234);
  client.send({ type: "time", t: 9 });
  assert.deepEqual(await client.next(), { type: "time", t: 9, s: s.now() });
  client.send({ type: "time", t: "soon" });
  assert.equal(await client.quiet(), true);
});

test("origin: one outside the allow-list closes with 4002; none and localhost are accepted", async (t) => {
  const s = await setup(t);
  const wrong = await s.connect({ origin: "https://example.com", hello: false });
  assert.deepEqual(await wrong.closed, { code: 4002, reason: "origin" });
  await s.connect({ origin: null });
  await s.connect({ origin: "http://localhost:8080" });
  assert.match(s.lines.join("\n"), /GET \/api\/v1\/live/);
});

test("address: in Docker a missing CF-Connecting-IP is refused; outside it is ignored", async (t) => {
  const docker = await setup(t, { production: true });
  const refused = new Client(docker.url, { Origin: GAME });
  await refused.ready;
  assert.equal((await refused.closed).code, 1006);
  await docker.connect({ ip: "203.0.113.5" });

  const local = await setup(t, { production: false });
  const a = await local.connect({ ip: "203.0.113.1" });
  assert.ok(a);
  for (let i = 0; i < 7; i++) await local.connect({ ip: `203.0.113.${10 + i}` });
  // All share the socket's address, so the ninth is over the cap of 8.
  const ninth = await local.connect({ hello: false, ip: "203.0.113.99" });
  assert.deepEqual(await ninth.closed, { code: 4003, reason: "busy" });
});

test("limits: 8 sockets per address and the socket cap close with 4003", async (t) => {
  const s = await setup(t, { production: true, limits: { sockets: 10 } });
  for (let i = 0; i < 8; i++) await s.connect({ ip: "203.0.113.7" });
  const ninth = await s.connect({ ip: "203.0.113.7", hello: false });
  assert.deepEqual(await ninth.closed, { code: 4003, reason: "busy" });
  await s.connect({ ip: "203.0.113.8" });
  await s.connect({ ip: "203.0.113.9" });
  const last = await s.connect({ ip: "203.0.113.10", hello: false });
  assert.deepEqual(await last.closed, { code: 4003, reason: "busy" });
});

test("limits: lobbies per address, per hour and in all", async (t) => {
  const s = await setup(t, { production: true });
  const ip = "203.0.113.20";
  const one = await s.connect({ ip });
  one.send(create());
  await one.until("state");
  const two = await s.connect({ ip });
  two.send(create());
  await two.until("state");
  const three = await s.connect({ ip });
  three.send(create());
  assert.deepEqual(await three.next(), { type: "refused", reason: "limit" });
  // Closing one frees a slot.
  two.send({ type: "leave" });
  await new Promise((done) => setTimeout(done, 40));
  three.send(create());
  assert.equal((await three.next()).type, "state");
  // Five an hour: leave and create again until the sixth.
  let refused = null;
  for (let i = 0; i < 4 && !refused; i++) {
    three.send({ type: "leave" });
    await new Promise((done) => setTimeout(done, 30));
    three.send(create());
    const answer = await three.next();
    if (answer.type === "refused") refused = answer;
  }
  assert.deepEqual(refused, { type: "refused", reason: "limit" });
  s.wait(61 * MINUTE);
  three.send(create());
  assert.equal((await three.next()).type, "state");
});

test("limits: the eleventh lobby in all is refused busy by the rules", async (t) => {
  const s = await setup(t, { production: true });
  for (let i = 0; i < 10; i++) {
    const c = await s.connect({ ip: `203.0.113.${100 + i}` });
    c.send(create());
    await c.until("state");
  }
  const late = await s.connect({ ip: "203.0.113.200" });
  late.send(create());
  assert.deepEqual(await late.next(), { type: "refused", reason: "busy" });
});

test("guessing: 30 failed joins close with 4004 and the address is refused for 10 minutes", async (t) => {
  const s = await setup(t, { production: true });
  const ip = "203.0.113.30";
  const guesser = await s.connect({ ip });
  /** @type {unknown[]} */
  const answers = [];
  for (let i = 0; i < 29; i++) {
    guesser.send({ type: "join", code: "ZZZZ", name: "X" });
    answers.push(await guesser.next());
  }
  assert.ok(answers.every((a) => JSON.stringify(a) === '{"type":"refused","reason":"none"}'));
  guesser.send({ type: "join", code: "ZZZZ", name: "X" });
  assert.deepEqual(await guesser.closed, { code: 4004, reason: "rate" });
  const again = await s.connect({ ip, hello: false });
  assert.deepEqual(await again.closed, { code: 4004, reason: "rate" });
  // Another address, and PIN calls from this one, are not affected.
  await s.connect({ ip: "203.0.113.31" });
  const { status } = await s.call("PUT", "/players/" + crypto.randomUUID(), {
    body: { name: "Goofy Taco", pin: "402913" },
    ip,
  });
  assert.equal(status, 201);
  s.wait(11 * MINUTE);
  s.app.live.tick();
  await s.connect({ ip });
});

test("guessing: an unknown and a closed code get the same answer", async (t) => {
  const s = await setup(t);
  const { host, code } = await hosted(s);
  host.send({ type: "leave" });
  await new Promise((done) => setTimeout(done, 40));
  const guest = await s.connect();
  guest.send({ type: "join", code, name: "X" });
  const closed = await guest.next();
  guest.send({ type: "join", code: "QQQQ", name: "X" });
  assert.deepEqual(await guest.next(), closed);
});

test("relay: three members racing, a position reaches the other two", async (t) => {
  const s = await setup(t);
  const { host, guest, code, hostId } = await pair(s);
  const third = await s.connect();
  third.send({ type: "join", code, name: "Third One" });
  await third.until("state");
  for (const c of [guest, third]) c.send({ type: "ready", ready: true });
  await new Promise((done) => setTimeout(done, 60));
  host.send({ type: "start" });
  const [sh, sg, st] = await Promise.all([host, guest, third].map((c) => c.until("start")));
  assert.equal(sh.members.length, 3);
  assert.deepEqual(sh, sg);
  assert.deepEqual(sg, st);
  const me = hostId;
  host.send({ type: "pos", x: 400, y: 300, h: 250, f: 100, n: 60 });
  assert.deepEqual(await guest.until("pos"), {
    type: "pos",
    id: me,
    x: 400,
    y: 300,
    h: 250,
    f: 100,
    n: 60,
  });
  assert.equal((await third.until("pos")).id, me);
  assert.equal(await host.quiet(), true);
  host.send({ type: "pos", x: 400, y: 300, h: 250, f: 100, n: 66, b: 1 });
  assert.equal((await guest.until("pos")).b, 1);
  assert.equal((await third.until("pos")).b, 1);
});

test("rate: 40 positions in a second are cut by the rules and the socket stays open", async (t) => {
  const s = await setup(t);
  const { host, guest, code } = await pair(s);
  guest.send({ type: "ready", ready: true });
  await new Promise((done) => setTimeout(done, 40));
  host.send({ type: "start" });
  await guest.until("start");
  for (let i = 0; i < 40; i++) host.send({ type: "pos", x: 400, y: 300, h: 250, f: 100, n: i });
  await new Promise((done) => setTimeout(done, 100));
  let got = 0;
  while (guest.queue.length) if (/** @type {any} */ (guest.queue.shift()).type === "pos") got++;
  assert.equal(got, 15);
  assert.equal(host.socket.readyState, WebSocket.OPEN);
  assert.ok(code);
});

test("bad messages: wrong types, a second create and a message before create are dropped", async (t) => {
  const s = await setup(t);
  const client = await s.connect();
  client.send({ type: "ready", ready: true });
  client.send({ type: "pos", x: 1 });
  client.send({ type: "wat" });
  client.send([1, 2]);
  client.send("null");
  assert.equal(await client.quiet(), true);
  client.send(create());
  await client.until("state");
  client.send(create());
  assert.deepEqual(await client.next(), { type: "refused", reason: "ignored" });
  client.send({ type: "start" });
  assert.deepEqual(await client.next(), { type: "refused", reason: "alone" });
  assert.equal(client.socket.readyState, WebSocket.OPEN);
});

test("size: a frame over 1024 bytes closes the socket (the library's own cap)", async (t) => {
  const s = await setup(t);
  const client = await s.connect();
  client.send(JSON.stringify({ type: "create", name: "x".repeat(1100) }));
  assert.equal((await client.closed).code, 1009);
});

test("silent: a member silent for 20 seconds is removed, a pong counts as a message", async (t) => {
  const s = await setup(t);
  const { host, guest } = await pair(s);
  s.wait(15_000);
  guest.socket.pong();
  await new Promise((done) => setTimeout(done, 40));
  s.wait(10_000);
  s.app.live.tick();
  // The host sent nothing for 25 s and is removed; the guest's pong kept it.
  const state = await guest.until("state");
  assert.equal(state.members.length, 1);
  assert.equal((await host.closed).code, 1001);
});

test("timers: a room with no activity for 30 minutes closes, and its members are told", async (t) => {
  const s = await setup(t, { pingMs: 5 });
  const { host } = await hosted(s);
  for (let i = 0; i < 31; i++) {
    s.wait(MINUTE);
    host.socket.pong();
    await new Promise((done) => setTimeout(done, 5));
    s.app.live.tick();
  }
  assert.deepEqual(await host.until("closed"), { type: "closed", reason: "idle" });
  assert.equal((await host.closed).code, 1000);
});

test("keep-alive: the server pings every interval", async (t) => {
  const s = await setup(t, { pingMs: 30 });
  const client = await s.connect();
  const pinged = await new Promise((resolve) => client.socket.once("ping", () => resolve(true)));
  assert.equal(pinged, true);
});

test("shutdown: members are sent closed before the socket ends", async (t) => {
  const s = await setup(t);
  const { host, guest } = await pair(s);
  s.app.live.close();
  assert.deepEqual(await host.until("closed"), { type: "closed", reason: "shutdown" });
  assert.deepEqual(await guest.until("closed"), { type: "closed", reason: "shutdown" });
  assert.equal((await host.closed).code, 1001);
  assert.equal((await guest.closed).code, 1001);
});

test("counters: error, timeout, leave and shutdown return the sockets and lobbies to zero", async (t) => {
  const s = await setup(t, { production: true, handshakeMs: 40 });
  const ip = "203.0.113.50";
  const live = s.app.live;
  const a = await s.connect({ ip });
  a.send(create());
  await a.until("state");
  const b = await s.connect({ ip, hello: false });
  await b.closed; // handshake timeout
  const c = await s.connect({ ip });
  c.socket.terminate(); // error / abrupt
  await c.closed;
  await new Promise((done) => setTimeout(done, 40));
  assert.deepEqual(live.counts(), { sockets: 1, lobbies: 1, owners: 1 });
  a.socket.terminate();
  await a.closed;
  await new Promise((done) => setTimeout(done, 40));
  assert.deepEqual(live.counts(), { sockets: 0, lobbies: 0, owners: 0 });
  const d = await s.connect({ ip });
  d.send(create());
  await d.until("state");
  live.close();
  await d.closed;
  await new Promise((done) => setTimeout(done, 40));
  assert.deepEqual(live.counts(), { sockets: 0, lobbies: 0, owners: 0 });
});

test("nothing kept: the log holds the upgrade line and no message, and the database no lobby", async (t) => {
  const s = await setup(t);
  const { host, guest } = await pair(s);
  host.send({ type: "leave" });
  guest.send({ type: "leave" });
  await new Promise((done) => setTimeout(done, 60));
  const log = s.lines.join("\n");
  assert.match(log, /"route":"GET \/api\/v1\/live"/);
  assert.doesNotMatch(log, /Quick Fox|Slow Owl|"pos"|ready/);
  const tables = s.db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
    .all()
    .map((r) => String(r.name));
  assert.ok(!tables.some((n) => /lobb|live|member/i.test(n)));
});

test("looks: create and join carry a look, and every member of the state has one", async (t) => {
  const s = await setup(t);
  const red = { primary: "red", secondary: "white", pattern: "single" };
  const host = await s.connect();
  host.send(create({ look: red }));
  const { code } = await host.until("state");
  const two = await s.connect();
  two.send({ type: "join", code, name: "Slow Owl", look: red });
  await two.until("state");
  await host.until("state");
  const three = await s.connect();
  three.send({ type: "join", code, name: "Wacky Narwhal" });
  const state = await three.until("state");
  assert.deepEqual(
    state.members.map((/** @type {any} */ m) => m.look),
    [red, { ...red, secondary: "yellow" }, { ...red, secondary: "black" }],
  );
});

test("suggestions: over the socket, every member gets the list and the host the newest", async (t) => {
  const s = await setup(t);
  const { host, guest, code } = await pair(s);
  const third = await s.connect();
  third.send({ type: "join", code, name: "Wacky Narwhal" });
  await third.until("state");
  await host.until("state");
  await guest.until("state");
  guest.send({ type: "suggest", track: CODE, laps: 2 });
  assert.deepEqual(await guest.next(), { type: "suggested", result: "pending" });
  // "Slow Owl" is not a racer name of the word lists, so the lobby calls them Racer.
  const item = {
    id: 1,
    name: "Racer",
    track: CODE,
    layers: "",
    surfaces: "",
    laps: 2,
    count: 1,
    yours: false,
  };
  assert.deepEqual(await host.until("suggestions"), { type: "suggestions", items: [item] });
  const offer = await host.next();
  assert.deepEqual(offer, {
    type: "suggestion",
    id: 1,
    name: "Racer",
    track: CODE,
    layers: "",
    surfaces: "",
    laps: 2,
  });
  assert.deepEqual(await third.next(), { type: "suggestions", items: [item] });
  assert.equal(await third.quiet(), true);
  third.send({ type: "back", id: 1 });
  assert.deepEqual(await third.until("suggested"), { type: "suggested", result: "pending" });
  assert.equal((await host.until("suggestions")).items[0].count, 2);
  host.send({ type: "accept", id: offer.id });
  assert.deepEqual(await guest.until("suggested"), { type: "suggested", result: "accepted" });
  assert.deepEqual(await third.until("suggested"), { type: "suggested", result: "accepted" });
  assert.equal((await third.until("state")).laps, 2);
});

test("spectators over the socket: joins to watch, start lists the racers, empty closes it", async (t) => {
  const s = await setup(t);
  const a = await s.connect();
  a.send(create());
  const { code } = await a.until("state");
  const c = await s.connect();
  c.send({ type: "join", code, name: "", spectate: true });
  const state = await c.until("state");
  assert.deepEqual(
    state.members.map((/** @type {any} */ m) => [m.name, m.spectating]),
    [
      [state.members[0].name, false],
      ["Spectator", true],
    ],
  );
  a.send({ type: "leave" });
  assert.deepEqual(await c.until("closed"), { type: "closed", reason: "empty" });
  assert.equal((await c.closed).code, 1000);
});

test("wide: a host picks a T2 track, every member gets the code and the race starts", async (t) => {
  const s = await setup(t);
  const wide = /** @type {string} */ (writeCode(WIDE_LAP, "laps"));
  assert.ok(wide.startsWith("T2"));
  const host = await s.connect();
  host.send(create({ track: wide }));
  const { code } = await host.until("state");
  const guest = await s.connect();
  guest.send({ type: "join", code, name: "Slow Owl" });
  assert.equal((await guest.until("state")).track, wide);
  guest.send({ type: "ready", ready: true });
  await host.until("state");
  await host.until("state");
  host.send({ type: "start" });
  assert.equal((await guest.until("start")).type, "start");
});

test("collision: the host's choices reach both sockets in the state (spec 23-03)", async (t) => {
  const s = await setup(t);
  const { host: a, guest: b } = await pair(s);
  for (const [message, field, value] of /** @type {const} */ ([
    [{ type: "collision", on: true }, "collision", true],
    [{ type: "hits", hits: "strong" }, "hits", "strong"],
    [{ type: "skid", skid: "long" }, "skid", "long"],
  ])) {
    a.send(message);
    for (const client of [a, b]) {
      assert.equal((await client.until("state"))[field], value);
    }
  }
});
