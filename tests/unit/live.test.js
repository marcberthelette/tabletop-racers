import assert from "node:assert/strict";
import test from "node:test";
import { MAX_CODE } from "../../src/game/code.js";
import { connect, getClient, hooks, showRoom } from "../../src/live.js";

/** A socket that records what is sent and lets the test say what arrives. */
class FakeSocket {
  /** @type {FakeSocket[]} */
  static all = [];
  /** @param {string} url */
  constructor(url) {
    this.url = url;
    this.readyState = 0;
    /** @type {string[]} */
    this.sent = [];
    /** @type {Record<string, (event: any) => void>} */
    this.on = {};
    FakeSocket.all.push(this);
  }
  /** @param {string} type @param {(event: any) => void} handler */
  addEventListener(type, handler) {
    this.on[type] = handler;
  }
  /** @param {string} text */
  send(text) {
    this.sent.push(text);
  }
  /** @param {number} [code] */
  close(code = 1000) {
    this.readyState = 3;
    this.on.close?.({ code });
  }
  open() {
    this.readyState = 1;
    this.on.open?.({});
  }
  /** @param {unknown} message */
  say(message) {
    this.on.message?.({ data: JSON.stringify(message) });
  }
  /** The messages sent, read back. */
  get messages() {
    return this.sent.map((s) => JSON.parse(s));
  }
}

/** A client on a fake socket and a clock the test sets. */
function start(clock = { t: 1000 }) {
  const client = connect("ws://x/api/v1/live", {
    Socket: /** @type {any} */ (FakeSocket),
    now: () => clock.t,
  });
  const socket = /** @type {FakeSocket} */ (FakeSocket.all.at(-1));
  return { client, socket, clock };
}

/** Run the whole handshake: hello, then the three time answers, each 40 ms round trip. */
function greeted(offset = 500) {
  const world = start();
  world.socket.open();
  assert.deepEqual(world.socket.messages, [
    { type: "hello", protocol: 2, tracks: 3, surfaces: 3, tournaments: 1 },
  ]);
  world.socket.say({ type: "hello", protocol: 2 });
  for (let i = 0; i < 3; i++) {
    const asked = world.socket.messages.at(-1);
    assert.equal(asked.type, "time");
    world.clock.t += 40;
    world.socket.say({ type: "time", t: asked.t, s: asked.t + 20 + offset });
  }
  return world;
}

test("connect returns at once, says hello, takes three time samples and tells ready", () => {
  const { client, socket, clock } = start();
  assert.equal(client.offset, null);
  assert.equal(getClient(), client);
  assert.equal(socket.url, "ws://x/api/v1/live");
  let ready = 0;
  client.on("ready", () => ready++);
  socket.open();
  socket.say({ type: "hello", protocol: 2 });
  assert.equal(socket.messages.filter((m) => m.type === "time").length, 1);
  for (let i = 0; i < 3; i++) {
    const asked = socket.messages.at(-1);
    clock.t += 40;
    socket.say({ type: "time", t: asked.t, s: asked.t + 520 });
  }
  assert.equal(socket.messages.filter((m) => m.type === "time").length, 3);
  assert.equal(client.offset, 500);
  assert.equal(ready, 1);
  // A listener added after is told at once.
  client.on("ready", () => ready++);
  assert.equal(ready, 2);
});

test("unusable samples are asked for again, and ready comes after a few rounds with no offset", () => {
  const { client, socket, clock } = start();
  let ready = 0;
  client.on("ready", () => ready++);
  socket.open();
  socket.say({ type: "hello", protocol: 2 });
  let rounds = 0;
  while (ready === 0 && rounds < 30) {
    const asked = socket.messages.at(-1);
    clock.t += 5000; // a round trip over 2 seconds is not usable
    socket.say({ type: "time", t: asked.t, s: 1 });
    rounds++;
  }
  assert.equal(client.offset, null);
  assert.equal(ready, 1);
  assert.ok(rounds >= 6 && rounds <= 15);
});

test("a time answer that is not ours is ignored", () => {
  const { client, socket } = start();
  socket.open();
  socket.say({ type: "hello", protocol: 2 });
  socket.say({ type: "time", t: -5, s: 3 });
  socket.say({ type: "time", t: "x" });
  assert.equal(client.offset, null);
});

test("every send is a message of the rules, laps clamped to 1 to 5", () => {
  const { client, socket } = greeted();
  client.create("Quick Fox", "CODE", 9);
  client.create("Quick Fox", "CODE", 0);
  client.join("ABCD", "Slow Owl");
  client.ready(true);
  client.setTrack("OTHER", 2);
  client.start();
  client.sendPosition({ x: 1, y: 2, h: 3, f: 4, n: 5 });
  client.finish(1234);
  client.leave();
  assert.deepEqual(socket.messages.slice(-9), [
    { type: "create", name: "Quick Fox", track: "CODE", laps: 5, mode: "laps" },
    { type: "create", name: "Quick Fox", track: "CODE", laps: 1, mode: "laps" },
    { type: "join", code: "ABCD", name: "Slow Owl" },
    { type: "ready", ready: true },
    { type: "track", track: "OTHER", laps: 2 },
    { type: "start" },
    { type: "pos", x: 1, y: 2, h: 3, f: 4, n: 5 },
    { type: "finish", steps: 1234 },
    { type: "leave" },
  ]);
});

test("a tournament's tracks and setting go as the server reads them", () => {
  const { client, socket } = greeted();
  client.setLeg(0, { name: "Mine", code: "CODE", layers: "", surfaces: "" });
  client.setLeg(1, { name: "Wet", code: "OTHER", layers: "W1x", surfaces: "S1y" });
  client.setTournament(4, 2, "reverse");
  client.setTournament(0);
  assert.deepEqual(socket.messages.slice(-4), [
    { type: "leg", i: 0, track: "CODE" },
    { type: "leg", i: 1, track: "OTHER", layers: "W1x", surfaces: "S1y" },
    { type: "tournament", races: 4, laps: 2, order: "reverse" },
    { type: "tournament", races: 0 },
  ]);
});

test("a braking position carries b", () => {
  const { client, socket } = greeted();
  client.sendPosition({ x: 1, y: 2, h: 3, f: 4, n: 5, b: 1 });
  assert.deepEqual(socket.messages.at(-1), { type: "pos", x: 1, y: 2, h: 3, f: 4, n: 5, b: 1 });
});

test("the largest create message stays under 1024 bytes", () => {
  const { client, socket } = greeted();
  const look = /** @type {const} */ ({ primary: "violet", secondary: "yellow", pattern: "double" });
  client.create("n".repeat(24), "c".repeat(MAX_CODE), 5, look);
  const text = /** @type {string} */ (socket.sent.at(-1));
  assert.ok(new TextEncoder().encode(text).length <= 1024, String(text.length));
  assert.deepEqual(JSON.parse(text).look, look);
});

test("server messages reach the listeners by type; hello and time stay inside", () => {
  const { client, socket } = greeted();
  /** @type {unknown[]} */
  const seen = [];
  for (const type of ["state", "start", "pos", "finished", "results", "refused", "closed"])
    client.on(type, (m) => seen.push(m));
  const messages = [
    { type: "state", code: "ABCD" },
    { type: "start", at: 5, members: [] },
    { type: "pos", id: "a" },
    { type: "finished", id: "a", steps: 3 },
    { type: "results" },
    { type: "refused", reason: "none" },
    { type: "closed", reason: "idle" },
  ];
  for (const m of messages) socket.say(m);
  socket.on.message?.({ data: "not json" });
  socket.on.message?.({ data: JSON.stringify([1]) });
  socket.say({ type: "wat" });
  assert.deepEqual(seen, messages);
});

test("lost is told with the close code; close() is silent and clears the client", () => {
  const first = greeted();
  /** @type {unknown[]} */
  const lost = [];
  first.client.on("lost", (code) => lost.push(code));
  first.socket.close(4003);
  assert.deepEqual(lost, [4003]);
  assert.equal(getClient(), null);

  const second = greeted();
  second.client.on("lost", (code) => lost.push(code));
  second.client.close();
  assert.deepEqual(lost, [4003]);
  assert.equal(getClient(), null);
  second.client.create("a", "b", 1);
  assert.equal(second.socket.messages.at(-1).type !== "create", true);
});

test("a new connection closes the old one; an error before open is a lost 1006", () => {
  const first = start();
  const second = start();
  assert.equal(first.socket.readyState, 3);
  assert.equal(getClient(), second.client);
  /** @type {unknown[]} */
  const lost = [];
  second.client.on("lost", (code) => lost.push(code));
  second.socket.on.error?.({});
  second.socket.close(1006);
  assert.deepEqual(lost, [1006]);
});

test("showRoom and onStart are hooks the screens and the race fill in", () => {
  /** @type {unknown[]} */
  const shown = [];
  hooks.showRoom = (state) => shown.push(state);
  showRoom({ code: "ABCD" });
  assert.deepEqual(shown, [{ code: "ABCD" }]);
  assert.equal(hooks.onStart, null);
});

test("retime measures the clock again and tells ready once more", () => {
  const { client, socket, clock } = greeted(500);
  let ready = 0;
  client.on("ready", () => ready++);
  assert.equal(ready, 1);
  client.retime();
  for (let i = 0; i < 3; i++) {
    const asked = socket.messages.at(-1);
    assert.equal(asked.type, "time");
    clock.t += 30;
    socket.say({ type: "time", t: asked.t, s: asked.t + 15 + 800 });
  }
  assert.equal(client.offset, 800);
  assert.equal(ready, 2);
});

test("create, the map and a suggestion carry the waypoints when a track has some removed", () => {
  const { client, socket } = greeted();
  client.create("Quick Fox", "CODE", 2, undefined, "W1g");
  client.setTrack("CODE", 2, "W1g");
  client.suggest("CODE", 2, "W1g");
  assert.deepEqual(
    socket.messages.slice(-3).map((m) => [m.type, m.layers]),
    [
      ["create", "W1g"],
      ["track", "W1g"],
      ["suggest", "W1g"],
    ],
  );
});

test("a surfaced track goes as its code and surfaces, and comes back as its id (spec 27-10)", () => {
  const { client, socket } = greeted();
  client.setTrack("T1AB.S1AB", 2);
  assert.deepEqual(socket.messages.at(-1), {
    type: "track",
    track: "T1AB",
    surfaces: "S1AB",
    laps: 2,
  });
  /** @type {any[]} */
  const heard = [];
  client.on("state", (m) => heard.push(m.track));
  client.on("suggestions", (m) => heard.push(...m.items.map((i) => i.track)));
  socket.say({ type: "state", track: "T1AB", surfaces: "S1AB" });
  socket.say({ type: "suggestions", items: [{ track: "T1AB", surfaces: "" }] });
  assert.deepEqual(heard, ["T1AB.S1AB", "T1AB"]);
});
