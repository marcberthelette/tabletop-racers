import { withGates } from "../../src/game/gates.js";
import { resize } from "../../src/game/builder.js";
import { generateLap } from "../../src/game/generate.js";
import { emptyTrack } from "../../src/game/builder.js";
import { MAX_CODE } from "../../src/game/code.js";
import { DEFAULT_LOOK, PATTERNS, PRIMARIES, SECONDARIES } from "../../src/game/cars.js";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { readCode, writeCode } from "../../src/game/code.js";
import {
  CODE_LETTERS,
  MAX_LOBBIES,
  MAX_MEMBERS,
  PROTOCOL,
  START_DELAY,
  handle,
  newLobby,
  offsetFrom,
  seen,
  tick,
  toLocal,
  roomTrack,
} from "../../src/game/lobby.js";
import { ADJECTIVES, NOUNS, makeName } from "../../src/game/names.js";
import { mulberry32 } from "../../src/game/rng.js";
import { MAX_LAYERS, surfacesOf, writeLayers } from "../../src/game/layers.js";
import { checkTrack } from "../../src/game/track.js";
import { A_TO_B, SHORT_LOOP, TRACKS } from "../old-tracks.js";

const CODE = /** @type {string} */ (writeCode(SHORT_LOOP, "laps"));
/** @typedef {import("../../src/game/track.js").Track} Track */
const A_TO_B_CODE = /** @type {string} */ (writeCode(A_TO_B, "aToB"));
const GRID = /** @type {{ track: { cols: number, rows: number } }} */ (readCode(CODE)).track;
const SECOND = 1000;
const MINUTE = 60 * SECOND;
const NAMES = ADJECTIVES.slice(0, 10).map((a, i) => makeName(a, NOUNS[i], false));

const create = (over = {}) => ({
  type: "create",
  name: NAMES[0],
  track: CODE,
  layers: "",
  laps: 3,
  mode: "laps",
  ...over,
});
const join = (/** @type {string} */ code, /** @type {unknown} */ name = NAMES[1]) => ({
  type: "join",
  code,
  name,
});
const pos = (over = {}) => ({ type: "pos", x: 400, y: 300, h: 250, f: 100, n: 60, ...over });
const finish = (/** @type {unknown} */ steps) => ({ type: "finish", steps });

/**
 * A lobby world: one state, a clock and a seeded random, driven message by message. `advance`
 * keeps everyone who has spoken alive unless told not to, so a long wait is not a silence.
 */
function world() {
  let state = newLobby();
  let now = 1_000_000;
  const random = mulberry32(7);
  const keys = new Set();
  /** @param {string} from @param {unknown} message @param {number} [at] */
  const send = (from, message, at = now, surfaces = 0) => {
    now = at;
    keys.add(from);
    const out = handle(state, from, message, now, random, 0, surfaces, 0, TRACKS);
    state = out.state;
    return out;
  };
  /** @param {number} at @param {boolean} [alive] */
  const advance = (at, alive = true) => {
    now = at;
    if (alive) for (const key of keys) state = seen(state, key, now);
    const out = tick(state, now);
    state = out.state;
    return out;
  };
  return {
    send,
    advance,
    get state() {
      return state;
    },
    set state(next) {
      state = next;
    },
    get now() {
      return now;
    },
    /** @param {number} ms */
    wait: (ms) => advance(now + ms),
  };
}

/** The messages in `out` for one connection. */
const to = (/** @type {any} */ out, /** @type {string} */ key) =>
  out.replies
    .filter((/** @type {any} */ r) => r.to === key)
    .map((/** @type {any} */ r) => r.message);
const types = (/** @type {any} */ out, /** @type {string} */ key) =>
  to(out, key).map((/** @type {any} */ m) => m.type);
const codeOf = (/** @type {any} */ out) =>
  to(out, "a").find((/** @type {any} */ m) => m.type === "state").code;
const lobbyOf = (/** @type {any} */ w, /** @type {string} */ code) => w.state.lobbies[code];
const ready = (/** @type {boolean} */ on) => ({ type: "ready", ready: on });

/** A lobby of `n` members (keys a, b, c...) in the room, every member but the host ready. */
function room(/** @type {number} */ n, { all = true } = {}) {
  const w = world();
  const code = codeOf(w.send("a", create()));
  for (let i = 1; i < n; i++) {
    const key = "abcdefgh"[i];
    w.send(key, join(code, NAMES[i]));
    if (all) w.send(key, ready(true));
  }
  return { w, code };
}

/** The same, started and past the lights: the race is on. */
function racing(/** @type {number} */ n) {
  const r = room(n);
  const start = r.w.send("a", { type: "start" });
  r.w.advance(to(start, "a").find((/** @type {any} */ m) => m.type === "start").at);
  return r;
}

test("create: a 4-letter code, the creator is host and not ready", () => {
  const w = world();
  const out = w.send("a", create());
  const [state] = to(out, "a");
  assert.equal(out.replies.length, 1);
  assert.equal(state.type, "state");
  assert.match(state.code, /^[A-Z]{4}$/);
  assert.ok([...state.code].every((c) => CODE_LETTERS.includes(c)));
  assert.ok(!/[IOQ]/.test(CODE_LETTERS));
  assert.equal(state.host, state.you);
  assert.equal(state.phase, "room");
  assert.equal(state.laps, 3);
  assert.equal(state.track, CODE);
  assert.deepEqual(state.members, [
    { id: state.you, name: NAMES[0], ready: false, look: DEFAULT_LOOK, spectating: false },
  ]);
  assert.match(state.you, /^[a-z0-9]{8}$/);
  assert.equal(PROTOCOL, 2);
});

test("create: a bad track, a mode that is off or laps of 9 are refused and no lobby exists", () => {
  const w = world();
  const refused = (/** @type {object} */ over) => to(w.send("a", create(over)), "a")[0];
  const bad = { type: "refused", reason: "bad_track" };
  const laps = { type: "refused", reason: "bad_laps" };
  assert.deepEqual(refused({ track: "nope" }), bad);
  assert.deepEqual(refused({ track: 7 }), bad);
  assert.deepEqual(refused({ track: A_TO_B_CODE, mode: "aToB" }), bad);
  assert.deepEqual(refused({ mode: "aToB" }), bad);
  assert.deepEqual(refused({ laps: 9 }), laps);
  assert.deepEqual(refused({ laps: 0 }), laps);
  assert.deepEqual(refused({ laps: 2.5 }), laps);
  assert.deepEqual(w.state.lobbies, {});
});

test("create: the 11th lobby is busy, and so is a draw that finds no free code", () => {
  const w = world();
  for (let i = 0; i < MAX_LOBBIES; i++) {
    assert.equal(to(w.send(`k${i}`, create()), `k${i}`)[0].type, "state");
  }
  assert.deepEqual(to(w.send("late", create()), "late")[0], { type: "refused", reason: "busy" });
  assert.equal(Object.keys(w.state.lobbies).length, MAX_LOBBIES);

  const zero = () => 0;
  const first = handle(newLobby(), "a", create(), 1000, zero);
  const again = handle(first.state, "b", create(), 1000, zero);
  assert.deepEqual(to(again, "b")[0], { type: "refused", reason: "busy" });
});

test("join: both are told the member list and the joiner is not ready", () => {
  const w = world();
  const code = codeOf(w.send("a", create()));
  const out = w.send("b", join(code));
  const forA = to(out, "a")[0];
  const forB = to(out, "b")[0];
  assert.equal(forA.members.length, 2);
  assert.deepEqual(
    forA.members.map((/** @type {any} */ m) => m.ready),
    [false, false],
  );
  assert.equal(forB.code, code);
  assert.equal(forB.host, forA.host);
  assert.notEqual(forB.you, forA.you);
  assert.equal(forB.track, CODE);
  assert.equal(forB.laps, 3);
});

test("join: an unknown code and a badly formed one get the same refusal", () => {
  const w = world();
  w.send("a", create());
  const none = { type: "refused", reason: "none" };
  assert.deepEqual(to(w.send("b", join("ZZZZ")), "b")[0], none);
  assert.deepEqual(to(w.send("b", join("abc")), "b")[0], none);
  assert.deepEqual(to(w.send("b", join(/** @type {any} */ (7))), "b")[0], none);
});

test("join: a full lobby refuses the ninth and the others are not told", () => {
  const { w, code } = room(MAX_MEMBERS, { all: false });
  assert.equal(lobbyOf(w, code).members.length, 8);
  const out = w.send("z", join(code, NAMES[9]));
  assert.deepEqual(out.replies, [{ to: "z", message: { type: "refused", reason: "full" } }]);
});

test("join: a second create or join from one member is ignored", () => {
  const { w, code } = room(2, { all: false });
  const ignored = { type: "refused", reason: "ignored" };
  assert.deepEqual(to(w.send("a", create()), "a")[0], ignored);
  assert.deepEqual(to(w.send("b", join(code)), "b")[0], ignored);
  assert.equal(lobbyOf(w, code).members.length, 2);
});

test("ready gate: the host cannot start until every other member is ready", () => {
  const { w } = room(2, { all: false });
  assert.deepEqual(to(w.send("a", { type: "start" }), "a")[0], {
    type: "refused",
    reason: "not_ready",
  });
  w.send("b", ready(true));
  const out = w.send("a", { type: "start" });
  const startA = to(out, "a").find((/** @type {any} */ m) => m.type === "start");
  const startB = to(out, "b").find((/** @type {any} */ m) => m.type === "start");
  assert.deepEqual(startA, startB);
  assert.equal(startA.at, w.now + START_DELAY);
  assert.equal(startA.members.length, 2);
  assert.equal(to(out, "b").find((/** @type {any} */ m) => m.type === "state").phase, "countdown");
});

test("ready: the same value again changes nothing and says nothing", () => {
  const { w, code } = room(2, { all: false });
  assert.equal(w.send("b", ready(true)).replies.length, 2);
  assert.equal(w.send("b", ready(true)).replies.length, 0);
  assert.equal(w.send("b", /** @type {any} */ ({ type: "ready", ready: "yes" })).replies.length, 0);
  assert.deepEqual(
    lobbyOf(w, code).members.map((/** @type {any} */ m) => m.ready),
    [false, true],
  );
});

test("alone: a lobby of only the host cannot start", () => {
  const w = world();
  w.send("a", create());
  assert.deepEqual(to(w.send("a", { type: "start" }), "a")[0], {
    type: "refused",
    reason: "alone",
  });
});

test("only the host: another member cannot start", () => {
  const { w } = room(2);
  assert.deepEqual(to(w.send("b", { type: "start" }), "b")[0], {
    type: "refused",
    reason: "not_host",
  });
});

test("no late joins: after the start nobody joins and a repeated start is ignored", () => {
  const { w, code } = room(2);
  w.send("a", { type: "start" });
  assert.deepEqual(to(w.send("c", join(code, NAMES[2])), "c")[0], {
    type: "refused",
    reason: "started",
  });
  assert.deepEqual(to(w.send("a", { type: "start" }), "a")[0], {
    type: "refused",
    reason: "ignored",
  });
});

test("track change: the host's change clears everyone's ready; others' and bad ones are ignored", () => {
  const { w, code } = room(3);
  assert.equal(w.send("b", { type: "track", track: CODE, laps: 2 }).replies.length, 0);
  assert.equal(w.send("a", { type: "track", track: "bad", laps: 2 }).replies.length, 0);
  assert.equal(w.send("a", { type: "track", track: CODE, laps: 9 }).replies.length, 0);
  const out = w.send("a", { type: "track", track: CODE, laps: 2 });
  assert.equal(out.replies.length, 3);
  const [state] = to(out, "b");
  assert.equal(state.laps, 2);
  assert.deepEqual(
    state.members.map((/** @type {any} */ m) => m.ready),
    [false, false, false],
  );
  w.send("b", ready(true));
  w.send("c", ready(true));
  w.send("a", { type: "start" });
  assert.equal(w.send("a", { type: "track", track: CODE, laps: 4 }).replies.length, 0);
  assert.equal(lobbyOf(w, code).laps, 2);
});

test("a ready message outside the room is ignored", () => {
  const { w } = racing(2);
  assert.equal(w.send("b", ready(false)).replies.length, 0);
});

test("relay: a position goes to the others, tagged with the sender, never back", () => {
  const { w, code } = racing(3);
  const id = lobbyOf(w, code).members[1].id;
  const out = w.send("b", pos());
  assert.deepEqual(to(out, "b"), []);
  assert.deepEqual(to(out, "a"), [{ type: "pos", id, x: 400, y: 300, h: 250, f: 100, n: 60 }]);
  assert.deepEqual(to(out, "c"), to(out, "a"));
});

test("brake: b of exactly 1 is passed to every other member, never back to the sender", () => {
  const { w } = racing(3);
  const out = w.send("b", pos({ b: 1 }));
  assert.deepEqual(to(out, "b"), []);
  for (const who of ["a", "c"]) assert.equal(/** @type {any} */ (to(out, who)[0]).b, 1);
});

test("brake: any other b is dropped, and the position is still passed on", () => {
  const { w } = racing(2);
  for (const b of [undefined, 0, true, false, null, 2, "1"]) {
    const [got] = to(w.send("b", pos({ b }), w.now + SECOND), "a");
    assert.equal(/** @type {any} */ (got).x, 400, String(b));
    assert.equal("b" in /** @type {object} */ (got), false, String(b));
  }
});

test("relay: positions are accepted from the start of the countdown but not in the room", () => {
  const { w } = room(2);
  assert.equal(w.send("b", pos()).replies.length, 0);
  w.send("a", { type: "start" });
  assert.equal(w.send("b", pos()).replies.length, 1);
});

test("relay: a position after the member's own finish is dropped", () => {
  const { w } = racing(3);
  w.send("b", finish(700));
  assert.equal(w.send("b", pos()).replies.length, 0);
  assert.equal(w.send("c", pos()).replies.length, 2);
});

test("rate and size: more than 15 positions in a second and oversize ones are dropped", () => {
  const { w } = racing(2);
  let relayed = 0;
  for (let i = 0; i < 40; i++) relayed += w.send("b", pos({ n: i })).replies.length;
  assert.equal(relayed, 15);
  assert.equal(w.send("b", pos({ pad: "x".repeat(200) }), w.now + 2 * SECOND).replies.length, 0);
  assert.equal(w.send("b", pos(), w.now + 2 * SECOND).replies.length, 1);
});

test("bad values: a position or finish with a bad number is dropped and the lobby is unchanged", () => {
  const { w } = racing(2);
  let now = w.now;
  const bad = [
    { x: 1.5 },
    { x: -301 },
    { x: GRID.cols * 100 + 301 },
    { y: -301 },
    { y: GRID.rows * 100 + 301 },
    { h: 1000 },
    { h: -1 },
    { f: 301 },
    { n: -1 },
    { n: "3" },
    { x: Number.NaN },
    { x: Infinity },
  ];
  for (const over of bad) {
    now += 2 * SECOND;
    assert.equal(w.send("b", pos(over), now).replies.length, 0, JSON.stringify(over));
  }
  assert.equal(
    w.send("b", pos({ x: -300, y: GRID.rows * 100 + 300 }), now + 2 * SECOND).replies.length,
    1,
  );
  const before = JSON.stringify(w.state.lobbies);
  for (const steps of [216001, -1, 1.5, "10", null]) {
    assert.equal(w.send("b", finish(steps), w.now).replies.length, 0);
  }
  assert.equal(JSON.stringify(w.state.lobbies), before);
});

test("finish order: two of three finish and the third never does", () => {
  const { w, code } = racing(3);
  const done = w.send("c", finish(900));
  assert.deepEqual(types(done, "a"), ["finished"]);
  assert.equal(to(done, "a")[0].steps, 900);
  w.send("b", finish(800), w.now + 5 * SECOND);
  assert.equal(lobbyOf(w, code).phase, "race");
  const ids = lobbyOf(w, code).members.map((/** @type {any} */ m) => m.id);
  const out = w.advance(w.now + 56 * SECOND);
  const [results, room] = to(out, "a");
  assert.equal(results.type, "results");
  assert.deepEqual(
    results.results.map((/** @type {any} */ r) => [r.id, r.name, r.steps]),
    [
      [ids[1], NAMES[1], 800],
      [ids[2], NAMES[2], 900],
      [ids[0], NAMES[0], null],
    ],
  );
  assert.equal(room.phase, "room");
  assert.deepEqual(
    room.members.map((/** @type {any} */ m) => m.ready),
    [false, false, false],
  );
});

test("finish order: the race ends at once when everyone left has finished", () => {
  const { w } = racing(2);
  w.send("a", finish(700));
  const out = w.send("b", finish(650));
  assert.deepEqual(types(out, "a"), ["finished", "results", "state"]);
  assert.deepEqual(
    to(out, "a")[1].results.map((/** @type {any} */ r) => r.steps),
    [650, 700],
  );
});

test("finish order: a race with no finish ends an hour after the lights", () => {
  const { w, code } = racing(2);
  assert.equal(w.advance(w.now + 59 * MINUTE).replies.length, 0);
  const out = w.advance(w.now + 2 * MINUTE);
  const results = to(out, "a")[0];
  assert.equal(results.type, "results");
  assert.deepEqual(
    results.results.map((/** @type {any} */ r) => r.steps),
    [null, null],
  );
  assert.equal(lobbyOf(w, code).phase, "room");
});

test("finish order: a member who left is listed as did not finish, after the finished", () => {
  const { w } = racing(3);
  w.send("c", { type: "leave" });
  w.send("b", finish(500));
  const out = w.send("a", finish(600));
  const results = to(out, "a").find((/** @type {any} */ m) => m.type === "results").results;
  assert.deepEqual(
    results.map((/** @type {any} */ r) => [r.name, r.steps]),
    [
      [NAMES[1], 500],
      [NAMES[0], 600],
      [NAMES[2], null],
    ],
  );
});

test("one finish: a second finish, a bad time or a finish in the room changes nothing", () => {
  const { w } = racing(3);
  w.send("b", finish(800));
  const before = JSON.stringify(w.state.lobbies);
  assert.equal(w.send("b", finish(100)).replies.length, 0);
  assert.equal(w.send("c", finish(-5)).replies.length, 0);
  assert.equal(JSON.stringify(w.state.lobbies), before);
  assert.equal(room(2).w.send("a", finish(100)).replies.length, 0);
  const countdown = room(2);
  countdown.w.send("a", { type: "start" });
  assert.equal(countdown.w.send("b", finish(100)).replies.length, 0);
});

test("ties: equal finish times rank by who arrived first", () => {
  const { w } = racing(3);
  w.send("c", finish(700));
  w.send("b", finish(700));
  const out = w.send("a", finish(700));
  const names = to(out, "a")[1].results.map((/** @type {any} */ r) => r.name);
  assert.deepEqual(names, [NAMES[2], NAMES[1], NAMES[0]]);
});

test("host leaves: the member who joined first is host, and the last to leave closes the lobby", () => {
  const { w, code } = room(3, { all: false });
  const ids = lobbyOf(w, code).members.map((/** @type {any} */ m) => m.id);
  const out = w.send("a", { type: "leave" });
  assert.deepEqual(out.closed, []);
  assert.equal(to(out, "b")[0].host, ids[1]);
  assert.equal(to(out, "b")[0].members.length, 2);
  assert.equal(w.send("a", { type: "leave" }).replies.length, 0);
  w.send("b", { type: "leave" });
  const last = w.send("c", { type: "leave" });
  assert.deepEqual(last.closed, [code]);
  assert.deepEqual(w.state.lobbies, {});
  assert.deepEqual(to(w.send("d", join(code)), "d")[0], { type: "refused", reason: "none" });
  assert.ok(w.state.banned[code] > w.now);
  w.wait(9 * MINUTE);
  assert.ok(code in w.state.banned);
  w.wait(2 * MINUTE);
  assert.ok(!(code in w.state.banned));
});

test("codes: a closed lobby's code is not drawn again for 10 minutes", () => {
  const zero = () => 0;
  const open = handle(newLobby(), "a", create(), 0, zero);
  const code = to(open, "a")[0].code;
  const closed = handle(open.state, "a", { type: "leave" }, 1000, zero);
  const early = handle(closed.state, "b", create(), 2000, zero);
  assert.deepEqual(to(early, "b")[0], { type: "refused", reason: "busy" });
  const later = tick(early.state, 11 * MINUTE).state;
  assert.equal(to(handle(later, "b", create(), 11 * MINUTE, zero), "b")[0].code, code);
});

test("silent: a member quiet for 20 seconds is removed and the others are told", () => {
  const { w, code } = room(3, { all: false });
  const start = w.now;
  w.state = seen(w.state, "b", start + 15 * SECOND);
  w.state = seen(w.state, "nobody", start + 15 * SECOND);
  w.send("a", ready(false), start + 18 * SECOND);
  const out = w.advance(start + 21 * SECOND, false);
  assert.deepEqual(
    lobbyOf(w, code).members.map((/** @type {any} */ m) => m.name),
    [NAMES[0], NAMES[1]],
  );
  assert.equal(to(out, "a")[0].members.length, 2);
  assert.deepEqual(to(out, "c"), []);
  assert.equal(w.advance(start + 22 * SECOND, false).replies.length, 0);
});

test("silent: in a race the member is listed as did not finish", () => {
  const { w } = racing(3);
  w.state = seen(w.state, "a", w.now + 10 * SECOND);
  w.state = seen(w.state, "b", w.now + 10 * SECOND);
  w.advance(w.now + 25 * SECOND, false);
  w.send("a", finish(500));
  const out = w.send("b", finish(600));
  const names = to(out, "a")
    .find((/** @type {any} */ m) => m.type === "results")
    .results.map((/** @type {any} */ r) => r.name);
  assert.deepEqual(names, [NAMES[0], NAMES[1], NAMES[2]]);
});

test("timeouts: a room with no activity for 30 minutes closes", () => {
  const w = world();
  const code = codeOf(w.send("a", create()));
  assert.equal(w.wait(29 * MINUTE).replies.length, 0);
  const out = w.wait(2 * MINUTE);
  assert.deepEqual(out.closed, [code]);
  assert.deepEqual(to(out, "a")[0], { type: "closed", reason: "idle" });
  assert.deepEqual(w.state.lobbies, {});
  assert.ok(w.state.banned[code] > w.now);
});

test("timeouts: ready, start, finish and track changes count as activity, and any lobby ends after 2 hours", () => {
  const w = world();
  const t0 = w.now;
  const code = codeOf(w.send("a", create()));
  for (let i = 0; i < 5; i++) {
    w.send("a", ready(i % 2 === 0), w.now + 20 * MINUTE);
    w.advance(w.now);
  }
  assert.ok(lobbyOf(w, code), "still open after 100 minutes of activity");
  const out = w.advance(t0 + 2 * 60 * MINUTE + 1);
  assert.deepEqual(to(out, "a")[0], { type: "closed", reason: "expired" });
  assert.deepEqual(w.state.lobbies, {});
});

test("bad messages: wrong types, a repeated start and messages before create or join change nothing", () => {
  const { w } = room(2);
  const before = JSON.stringify(w.state.lobbies);
  for (const message of [null, 7, "x", [], {}, { type: 5 }, { type: "dance" }, { type: "pos" }]) {
    assert.equal(w.send("a", message).replies.length, 0, JSON.stringify(message));
  }
  assert.equal(w.send("stranger", ready(true)).replies.length, 0);
  assert.equal(w.send("stranger", pos()).replies.length, 0);
  assert.equal(w.send("stranger", { type: "leave" }).replies.length, 0);
  const circular = /** @type {any} */ ({});
  circular.type = circular;
  assert.equal(w.send("a", circular).replies.length, 0);
  assert.equal(w.send("a", { ...ready(true), pad: "x".repeat(1100) }).replies.length, 0);
  assert.equal(JSON.stringify(w.state.lobbies), before);
  assert.deepEqual(to(w.send("stranger", { type: "start" }), "stranger")[0], {
    type: "refused",
    reason: "ignored",
  });
  assert.equal(w.send("a", { ...ready(true), extra: 1 }).replies.length, 2);
});

test("an ID in a message is never trusted: the action is taken for the sender", () => {
  const { w, code } = racing(2);
  const target = lobbyOf(w, code).members[0].id;
  w.send("b", { ...finish(500), id: target });
  const members = lobbyOf(w, code).members;
  assert.equal(members[0].finished, null);
  assert.equal(members[1].finished, 500);
});

test("countdown: a member leaving cancels a 2-member start, a 3-member one goes on", () => {
  const two = room(2);
  two.w.send("a", { type: "start" });
  const [state] = to(two.w.send("b", { type: "leave" }), "a");
  assert.equal(state.phase, "room");
  assert.deepEqual(
    state.members.map((/** @type {any} */ m) => m.ready),
    [false],
  );
  assert.equal(two.w.advance(two.w.now + 10 * SECOND).replies.length, 0);
  assert.equal(lobbyOf(two.w, two.code).phase, "room");

  const three = room(3);
  three.w.send("a", { type: "start" });
  three.w.send("c", { type: "leave" });
  assert.equal(lobbyOf(three.w, three.code).phase, "countdown");
  assert.equal(three.w.advance(three.w.now + START_DELAY).replies.length, 0);
  assert.equal(lobbyOf(three.w, three.code).phase, "race");
  assert.equal(to(three.w.send("a", finish(400)), "a").length, 1);
});

test("names: cleaned, and anything but a racer name from the lists becomes Racer", () => {
  const w = world();
  const code = codeOf(w.send("a", create({ name: `  ${NAMES[0]}\u202E\u200B\u0007  ` })));
  assert.equal(lobbyOf(w, code).members[0].name, NAMES[0]);
  w.send("b", join(code, ""));
  w.send("c", join(code, "Totally Free Text"));
  w.send("d", join(code, 42));
  w.send("e", join(code, NAMES[1]));
  w.send("f", join(code, NAMES[1]));
  const members = lobbyOf(w, code).members;
  assert.deepEqual(
    members.map((/** @type {any} */ m) => m.name),
    [NAMES[0], "Racer", "Racer", "Racer", NAMES[1], NAMES[1]],
  );
  assert.equal(new Set(members.map((/** @type {any} */ m) => m.id)).size, members.length);
  const long = world();
  const c = codeOf(long.send("a", create({ name: `${NAMES[0]} ${"x".repeat(40)}` })));
  assert.equal(lobbyOf(long, c).members[0].name, "Racer");
});

test("ids: a clash inside a lobby is drawn again", () => {
  const zero = () => 0;
  const open = handle(newLobby(), "a", create(), 0, zero);
  const code = to(open, "a")[0].code;
  let calls = 0;
  const clash = () => (calls++ < 8 ? 0 : 0.5);
  const joined = handle(open.state, "b", join(code), 0, clash);
  const ids = joined.state.lobbies[code].members.map((/** @type {any} */ m) => m.id);
  assert.equal(ids[0], "aaaaaaaa");
  assert.equal(new Set(ids).size, 2);
  const stuck = handle(open.state, "b", join(code), 0, zero);
  const same = stuck.state.lobbies[code].members.map((/** @type {any} */ m) => m.id);
  assert.equal(new Set(same).size, 2);
});

test("clocks: two phones with clocks apart turn the server's start into the same moment", () => {
  const at = 5_000_000 + START_DELAY;
  /** @param {number} skew @param {number} up @param {number} down */
  const samples = (skew, up, down) =>
    [0, 1, 2].map((i) => {
      const sent = 100_000 + i * 10;
      return { sent, server: sent + up + skew, received: sent + up + down };
    });
  const a = toLocal(at, /** @type {number} */ (offsetFrom(samples(5000, 80, 80))));
  const b = toLocal(at, /** @type {number} */ (offsetFrom(samples(-1200, 80, 80))));
  assert.ok(Math.abs(a - (at - 5000)) <= 100);
  assert.ok(Math.abs(b - (at - -1200)) <= 100);
  assert.equal(offsetFrom([{ sent: 0, server: 5080, received: 160 }]), 5000);
  assert.equal(toLocal(9000, 5000), 4000);
});

test("clocks: the shortest round trip wins and a tie takes the earlier sample", () => {
  assert.equal(
    offsetFrom([
      { sent: 0, server: 1000, received: 400 },
      { sent: 1000, server: 2010, received: 1100 },
      { sent: 2000, server: 3300, received: 2200 },
    ]),
    960,
  );
  assert.equal(
    offsetFrom([
      { sent: 0, server: 100, received: 100 },
      { sent: 1000, server: 1300, received: 1100 },
    ]),
    50,
  );
  assert.equal(offsetFrom([{ sent: 0, server: 100, received: 2000 }]), -900);
});

test("no usable clock: replies that are negative, over 2 seconds or not numbers give null", () => {
  assert.equal(offsetFrom([]), null);
  assert.equal(offsetFrom(/** @type {any} */ (null)), null);
  assert.equal(offsetFrom(/** @type {any} */ ("x")), null);
  assert.equal(
    offsetFrom(
      /** @type {any} */ ([
        { sent: 500, server: 900, received: 400 },
        { sent: 0, server: 1500, received: 3000 },
        { sent: 0, server: 1500, received: 2001 },
        { sent: 0, server: Number.NaN, received: 10 },
        { sent: 0, server: 100, received: "x" },
        null,
      ]),
    ),
    null,
  );
});

test("pure: lobby.js reaches no browser, clock, chance or engine", () => {
  const text = readFileSync(new URL("../../src/game/lobby.js", import.meta.url), "utf8").replace(
    /\/\*[\s\S]*?\*\/|\/\/.*$/gm,
    "",
  );
  assert.ok(
    !/\b(document|window|navigator|localStorage|requestAnimationFrame|performance|setTimeout|setInterval|fetch)\b|Date\.now|new Date|Math\.random/.test(
      text,
    ),
  );
  for (const [, path] of text.matchAll(/from\s*["']([^"']+)["']/g)) {
    assert.ok(path.startsWith("./"), path);
  }
});

/** @param {string} secondary @param {string} [pattern] @param {string} [primary] */
const look = (secondary, pattern = "single", primary = "red") => ({ primary, secondary, pattern });
const RED = look("white");

/** Ana hosts with `first`, then each look joins; answers the looks the lobby gave, in join order. */
function looks(/** @type {unknown} */ first, /** @type {unknown[]} */ ...others) {
  const w = world();
  const code = codeOf(w.send("a", create({ look: first })));
  others.forEach((l, i) => w.send("bcdefgh"[i], { ...join(code, NAMES[i + 1]), look: l }));
  return lobbyOf(w, code).members.map((/** @type {any} */ m) => m.look);
}

test("looks: a clash changes the joiner's second colour, and never the host's", () => {
  assert.deepEqual(looks(RED, RED), [RED, look("yellow")]);
});

test("looks: the next free second colour, wrapping", () => {
  assert.deepEqual(looks(RED, RED, RED), [RED, look("yellow"), look("black")]);
});

test("looks: with all three colours taken the joiner gets the next pattern", () => {
  assert.deepEqual(
    looks(look("black"), look("white"), look("yellow"), look("black"))[3],
    look("black", "double"),
  );
});

test("looks: two plain cars of one body colour clash, and the joiner gets a stripe", () => {
  assert.deepEqual(looks(look("white", "none"), look("yellow", "none")), [
    look("white", "none"),
    look("yellow"),
  ]);
});

test("looks: a member who leaves frees the look", () => {
  const w = world();
  const code = codeOf(w.send("a", create({ look: RED })));
  w.send("b", { ...join(code), look: look("yellow") });
  w.send("b", { type: "leave" });
  const out = w.send("d", { ...join(code, NAMES[2]), look: look("yellow") });
  assert.deepEqual(to(out, "d")[0].members[1].look, look("yellow"));
});

test("looks: a missing or invalid look is the default, changed if taken, and only the three words are kept", () => {
  const extra = { ...look("yellow", "cross", "blue"), junk: "x" };
  assert.deepEqual(looks(undefined, { primary: "purple" }, extra), [
    DEFAULT_LOOK,
    look("yellow"),
    look("yellow", "cross", "blue"),
  ]);
});

test("looks: eight members of one look all look different", () => {
  for (const primary of PRIMARIES) {
    for (const pattern of PATTERNS) {
      for (const secondary of SECONDARIES) {
        const one = look(secondary, pattern, primary);
        const given = looks(one, ...Array(7).fill(one));
        const seenAs = given.map((/** @type {any} */ l) =>
          [l.primary, l.pattern, l.pattern === "none" ? "" : l.secondary].join(),
        );
        assert.equal(new Set(seenAs).size, 8, seenAs.join(" | "));
      }
    }
  }
});

test("looks: the longest create with a look fits in one frame", () => {
  const long = { ...create({ look: look("yellow", "double", "violet") }), name: "x".repeat(24) };
  assert.ok(JSON.stringify({ ...long, track: "x".repeat(MAX_CODE) }).length <= 1024);
});

// Map suggestions (spec 15-05): a guest suggests, only the host sees it and answers it.
const suggest = (over = {}) => ({ type: "suggest", track: CODE, laps: 2, ...over });
const answer = (/** @type {string} */ type, /** @type {unknown} */ id) => ({ type, id });
const CLEAR = {
  type: "suggestion",
  id: null,
  name: null,
  track: null,
  layers: "",
  surfaces: "",
  laps: null,
};

/** Ana (a, host), Ben (b) and Cleo (c), with Ben's suggestion pending under id 1. */
function suggesting(/** @type {number} */ n = 3) {
  const r = room(n);
  r.w.send("b", suggest());
  return r;
}
const back = (/** @type {unknown} */ id) => ({ type: "back", id });
/** One kind of message one connection got. @param {any} out @param {string} key @param {string} type */
const of = (out, key, type) => to(out, key).filter((/** @type {any} */ m) => m.type === type);
/** Today's message to the host. @param {any} out @param {string} key */
const old = (out, key) => of(out, key, "suggestion");
/** @param {any} out @param {string} key @returns {any[][]} the items of each list sent */
const lists = (out, key) => of(out, key, "suggestions").map((/** @type {any} */ m) => m.items);
/** @param {any} out @param {string} key */
const results = (out, key) => of(out, key, "suggested").map((/** @type {any} */ m) => m.result);
/** The last list sent, as id and count. @param {any} out @param {string} key */
const counts = (out, key) =>
  lists(out, key)
    .at(-1)
    ?.map((i) => [i.id, i.count]);

test("suggest: the host hears who and what, the guest hears pending, nobody else hears", () => {
  const { w } = room(3);
  const out = w.send("b", suggest());
  assert.deepEqual(old(out, "a"), [
    { type: "suggestion", id: 1, name: NAMES[1], track: CODE, layers: "", surfaces: "", laps: 2 },
  ]);
  assert.deepEqual(results(out, "b"), ["pending"]);
  assert.deepEqual(old(out, "b"), []);
  assert.deepEqual(results(out, "c"), []);
  const item = { id: 1, name: NAMES[1], track: CODE, layers: "", surfaces: "", laps: 2, count: 1 };
  assert.deepEqual(lists(out, "a"), [[{ ...item, yours: false }]]);
  assert.deepEqual(lists(out, "b"), [[{ ...item, yours: true }]]);
  assert.deepEqual(lists(out, "c"), [[{ ...item, yours: false }]]);
});

test("accept: the lobby takes the map and laps, nobody is ready, the guest hears accepted", () => {
  const { w, code } = suggesting();
  const out = w.send("a", answer("accept", 1));
  assert.equal(lobbyOf(w, code).laps, 2);
  const state = to(out, "c").find((/** @type {any} */ m) => m.type === "state");
  assert.equal(state.laps, 2);
  assert.ok(state.members.every((/** @type {any} */ m) => !m.ready));
  assert.deepEqual(results(out, "b"), ["accepted"]);
  assert.deepEqual(old(out, "a"), [CLEAR]);
  assert.deepEqual(results(out, "c"), []);
  assert.deepEqual(lists(out, "c"), [[]]);
  assert.equal(w.send("a", answer("accept", 1)).replies.length, 0, "nothing is pending");
});

test("decline: the guest hears declined, the host hears it is gone, the track stays", () => {
  const { w, code } = suggesting();
  const out = w.send("a", answer("decline", 1));
  assert.deepEqual(results(out, "b"), ["declined"]);
  assert.deepEqual(old(out, "a"), [CLEAR]);
  assert.equal(lobbyOf(w, code).laps, 3);
});

test("several: two guests with different maps make two items, each with one behind it", () => {
  const { w } = suggesting();
  const out = w.send("c", suggest({ laps: 4 }));
  assert.deepEqual(results(out, "c"), ["pending"]);
  assert.deepEqual(results(out, "b"), [], "nothing is replaced");
  for (const key of ["a", "b", "c"]) {
    assert.deepEqual(counts(out, key), [
      [1, 1],
      [2, 1],
    ]);
  }
  // Today's host sees the newest.
  assert.deepEqual(old(out, "a"), [
    { type: "suggestion", id: 2, name: NAMES[2], track: CODE, layers: "", surfaces: "", laps: 4 },
  ]);
});

test("back: the item gains one, the backer's own item goes, and today's host sees what is newest", () => {
  const { w } = suggesting();
  w.send("c", suggest({ laps: 4 }));
  w.wait(2 * SECOND);
  const out = w.send("c", back(1));
  assert.deepEqual(results(out, "c"), ["pending"]);
  assert.deepEqual(counts(out, "a"), [[1, 2]]);
  assert.deepEqual(lists(out, "c")[0][0].yours, true);
  assert.deepEqual(old(out, "a"), [
    { type: "suggestion", id: 1, name: NAMES[1], track: CODE, layers: "", surfaces: "", laps: 2 },
  ]);
});

test("back: an item stays while anyone is behind it, its first suggester moved on or gone", () => {
  const { w } = suggesting(4);
  w.send("c", back(1));
  w.wait(2 * SECOND);
  const moved = w.send("b", suggest({ laps: 4 }));
  assert.deepEqual(counts(moved, "a"), [
    [1, 1],
    [2, 1],
  ]);
  assert.equal(lists(moved, "a")[0][0].name, NAMES[1]);
});

test("same map: suggesting a pending track at the same laps backs it", () => {
  const { w } = suggesting();
  const out = w.send("c", suggest());
  assert.deepEqual(results(out, "c"), ["pending"]);
  assert.deepEqual(counts(out, "a"), [[1, 2]]);
  assert.deepEqual(old(out, "a"), [], "the newest is the same item");
});

test("order: by count, then oldest first", () => {
  const { w } = suggesting(4);
  w.send("c", suggest({ laps: 4 }));
  const out = w.send("d", back(2));
  assert.deepEqual(counts(out, "a"), [
    [2, 2],
    [1, 1],
  ]);
});

test("back: ignored from the host, for an unknown id, twice, or outside the room", () => {
  const { w, code } = suggesting();
  for (const [from, message] of /** @type {const} */ ([
    ["a", back(1)],
    ["c", back(7)],
    ["c", back("1")],
    ["b", back(1)],
  ])) {
    assert.equal(w.send(from, message).replies.length, 0, JSON.stringify(message));
  }
  // None of those started the 2 seconds.
  assert.deepEqual(results(w.send("c", back(1)), "c"), ["pending"]);
  w.send("a", { type: "start" });
  w.wait(2 * SECOND);
  assert.equal(w.send("c", suggest({ laps: 4 })).replies.length, 0);
  assert.deepEqual(lobbyOf(w, code).items, []);
});

test("repeat: suggesting one's own item again answers pending and changes nothing", () => {
  const { w } = suggesting();
  w.wait(2 * SECOND);
  const out = w.send("b", suggest());
  assert.deepEqual(to(out, "b"), [{ type: "suggested", result: "pending" }]);
  assert.equal(out.replies.length, 1);
  assert.equal(w.send("b", suggest({ laps: 5 })).replies.length, 0, "it started the 2 seconds");
});

test("answer: every member behind the item hears it, the others stay", () => {
  const { w, code } = suggesting(4);
  w.send("c", back(1));
  w.send("d", suggest({ laps: 4 }));
  const out = w.send("a", answer("accept", 1));
  assert.deepEqual(results(out, "b"), ["accepted"]);
  assert.deepEqual(results(out, "c"), ["accepted"]);
  assert.deepEqual(results(out, "d"), []);
  assert.deepEqual(counts(out, "d"), [[2, 1]]);
  assert.equal(lobbyOf(w, code).laps, 2);
  assert.deepEqual(types(out, "b").slice(0, 3), ["suggested", "suggestions", "state"]);
});

test("answer: declining the newest leaves today's host the one before", () => {
  const { w } = suggesting();
  w.send("c", suggest({ laps: 4 }));
  const out = w.send("a", answer("decline", 2));
  assert.deepEqual(results(out, "c"), ["declined"]);
  assert.deepEqual(old(out, "a"), [
    { type: "suggestion", id: 1, name: NAMES[1], track: CODE, layers: "", surfaces: "", laps: 2 },
  ]);
});

test("join: a member who joins is sent the pending items", () => {
  const { w, code } = suggesting();
  const out = w.send("d", { type: "join", code, name: "Zed" });
  assert.deepEqual(counts(out, "d"), [[1, 1]]);
});

test("too soon: back and suggest share the 2 seconds", () => {
  const { w } = suggesting();
  w.send("c", suggest({ laps: 4 }));
  assert.equal(w.send("c", back(1)).replies.length, 0);
});

test("suggest: the host's, a bad track, A to B, laps of 9 and outside the room are all ignored", () => {
  const { w, code } = room(3);
  for (const [from, message] of /** @type {const} */ ([
    ["a", suggest()],
    ["b", suggest({ track: "T1nonsense" })],
    ["b", suggest({ track: A_TO_B_CODE })],
    ["b", suggest({ laps: 9 })],
    ["b", suggest({ laps: 0 })],
  ])) {
    assert.equal(w.send(from, message).replies.length, 0, JSON.stringify(message));
  }
  w.send("a", { type: "start" });
  assert.equal(w.send("b", suggest()).replies.length, 0);
  assert.deepEqual(lobbyOf(w, code).items, []);
});

test("answers: only the host's count, and only for the pending id", () => {
  const { w, code } = suggesting();
  for (const [from, message] of /** @type {const} */ ([
    ["b", answer("accept", 1)],
    ["c", answer("decline", 1)],
    ["a", answer("accept", 7)],
    ["a", answer("accept", "1")],
    ["a", { type: "decline" }],
  ])) {
    assert.equal(w.send(from, message).replies.length, 0, JSON.stringify(message));
  }
  assert.equal(lobbyOf(w, code).items[0].id, 1);
});

test("too soon: one suggestion from a member each 2 seconds", () => {
  const { w, code } = suggesting();
  w.wait(2 * SECOND - 1);
  assert.equal(w.send("b", suggest({ laps: 5 })).replies.length, 0);
  assert.equal(lobbyOf(w, code).items[0].laps, 2);
  w.wait(1);
  assert.deepEqual(results(w.send("b", suggest({ laps: 5 })), "b"), ["pending"]);
  assert.equal(lobbyOf(w, code).items[0].laps, 5);
});

test("clear: the only backer leaving or going silent ends the item", () => {
  const { w } = suggesting();
  const out = w.send("b", { type: "leave" });
  assert.deepEqual(old(out, "a"), [CLEAR]);
  assert.deepEqual(lists(out, "c"), [[]]);
  const after = w.send("c", { type: "leave" });
  assert.deepEqual([old(after, "a"), lists(after, "a")], [[], []]);
});

test("clear: an accepted start ends it, a refused one leaves it", () => {
  const { w, code } = room(3, { all: false });
  w.send("b", suggest());
  w.send("a", { type: "start" });
  assert.equal(lobbyOf(w, code).items[0].id, 1, "refused: not everyone is ready");
  w.send("b", ready(true));
  w.send("c", ready(true));
  const out = w.send("a", { type: "start" });
  assert.deepEqual(old(out, "a"), [CLEAR]);
  assert.deepEqual(lists(out, "b"), [[]]);
  assert.deepEqual(results(out, "b"), []);
});

test("the host leaves: the pending suggestion goes to the new host", () => {
  const { w } = room(3);
  w.send("c", suggest());
  const out = w.send("a", { type: "leave" });
  assert.deepEqual(old(out, "b"), [
    { type: "suggestion", id: 1, name: NAMES[2], track: CODE, layers: "", surfaces: "", laps: 2 },
  ]);
  assert.deepEqual(old(out, "c"), []);
});

test("the host leaves: if the new host made it, it is dropped", () => {
  const { w, code } = suggesting();
  const out = w.send("a", { type: "leave" });
  assert.deepEqual(old(out, "b"), [CLEAR]);
  assert.deepEqual(lists(out, "c"), [[]]);
  assert.deepEqual(lobbyOf(w, code).items, []);
});

test("the host's own track change leaves a pending suggestion", () => {
  const { w, code } = suggesting();
  w.send("a", { type: "track", track: CODE, laps: 5 });
  assert.equal(lobbyOf(w, code).items[0].id, 1);
});

test("timers: only an accept counts against the 30-minute room timeout", () => {
  const { w, code } = room(2);
  w.wait(29 * MINUTE);
  w.send("b", suggest());
  w.send("a", answer("decline", 1));
  const out = w.wait(MINUTE);
  assert.equal(lobbyOf(w, code), undefined);
  assert.deepEqual(types(out, "a"), ["closed"]);
});

// Spectators (spec 15-08).
const spectate = (/** @type {unknown} */ on) => ({ type: "spectate", on });
const watch = (/** @type {string} */ code, /** @type {unknown} */ name = "") => ({
  ...join(code, name),
  spectate: true,
});
const membersOf = (/** @type {any} */ out, key = "a") =>
  to(out, key).findLast((/** @type {any} */ m) => m.type === "state").members;
const idOf = (/** @type {any} */ w, /** @type {string} */ code, /** @type {string} */ key) =>
  lobbyOf(w, code).members.find((/** @type {any} */ m) => m.key === key).id;
const nothing = (/** @type {any} */ out) => assert.deepEqual(out.replies, []);

/** Ana hosts, Ben races and is ready, Cleo (c) spectates. */
function watched() {
  const { w, code } = room(2);
  w.send("c", join(code, NAMES[2]));
  w.send("c", spectate(true));
  return { w, code };
}
/** The same, started and past the lights. */
function watchedRace() {
  const r = watched();
  const out = r.w.send("a", { type: "start" });
  r.w.advance(to(out, "a").find((/** @type {any} */ m) => m.type === "start").at);
  return r;
}

test("a spectator needs no ready: the race starts and lists the racers only", () => {
  const { w, code } = watched();
  const out = w.send("a", { type: "start" });
  const start = to(out, "c").find((/** @type {any} */ m) => m.type === "start");
  assert.deepEqual([...start.members].sort(), [idOf(w, code, "a"), idOf(w, code, "b")].sort());
});

// A screen that runs nothing (issue 564): the host spectates, and a racer takes the controls.
const hostOf = (/** @type {any} */ w, /** @type {string} */ code) => lobbyOf(w, code).host;

test("a host who spectates alone stays host until someone joins to race", () => {
  const { w, code } = room(1);
  w.send("a", spectate(true));
  assert.equal(hostOf(w, code), idOf(w, code, "a"));
  w.send("d", watch(code));
  assert.equal(hostOf(w, code), idOf(w, code, "a"));
  const out = w.send("b", join(code));
  assert.equal(hostOf(w, code), idOf(w, code, "b"));
  assert.equal(to(out, "a")[0].host, idOf(w, code, "b"));
});

test("a host who spectates gives the controls to the first racer in the room", () => {
  const { w, code } = room(3);
  const out = w.send("a", spectate(true));
  assert.equal(to(out, "c")[0].host, idOf(w, code, "b"));
  assert.equal(membersOf(out)[0].spectating, true);
  w.send("c", ready(true));
  const start = to(w.send("b", { type: "start" }), "a").find(
    (/** @type {any} */ m) => m.type === "start",
  );
  assert.deepEqual([...start.members].sort(), [idOf(w, code, "b"), idOf(w, code, "c")].sort());
  assert.equal(lobbyOf(w, code).racers.length, 2);
});

test("a watcher who turns racer takes the controls from a spectating host", () => {
  const { w, code } = room(1);
  w.send("a", spectate(true));
  w.send("c", watch(code));
  w.send("c", spectate(false));
  assert.equal(hostOf(w, code), idOf(w, code, "c"));
});

test("the screen keeps the room open when every racer leaves, until it leaves itself", () => {
  const { w, code } = room(2);
  w.send("a", spectate(true));
  w.send("b", { type: "leave" });
  assert.equal(hostOf(w, code), idOf(w, code, "a"));
  w.send("c", join(code, NAMES[2]));
  assert.equal(hostOf(w, code), idOf(w, code, "c"));
  w.send("c", { type: "leave" });
  w.send("d", watch(code));
  const out = w.send("a", { type: "leave" });
  assert.deepEqual(to(out, "d"), [{ type: "closed", reason: "empty" }]);
  assert.equal(lobbyOf(w, code), undefined);
});

test("when every racer leaves a race, the screen is back in the room", () => {
  const { w, code } = room(3);
  w.send("a", spectate(true));
  w.send("c", ready(true));
  const start = w.send("b", { type: "start" });
  w.advance(to(start, "a").find((/** @type {any} */ m) => m.type === "start").at);
  w.send("b", { type: "leave" });
  const out = w.send("c", { type: "leave" });
  assert.deepEqual(types(out, "a"), ["results", "state"]);
  assert.equal(lobbyOf(w, code).phase, "room");
  assert.equal(hostOf(w, code), idOf(w, code, "a"));
});

test("a screen that races again no longer keeps an empty room open", () => {
  const { w, code } = room(1);
  w.send("a", spectate(true));
  w.send("a", spectate(false));
  w.send("c", watch(code));
  w.send("a", { type: "leave" });
  assert.equal(lobbyOf(w, code), undefined);
});

test("spectate outside the room, or with on not a boolean, is ignored", () => {
  const { w } = room(3);
  nothing(w.send("b", spectate("yes")));
  nothing(w.send("b", { type: "spectate" }));
  nothing(w.send("z", spectate(true)));
  w.send("a", { type: "start" });
  nothing(w.send("c", spectate(true)));
});

test("becoming a spectator clears ready, ready is then ignored, and a repeat says nothing", () => {
  const { w, code } = room(3);
  const out = w.send("b", spectate(true));
  const ben = membersOf(out).find((/** @type {any} */ m) => m.id === idOf(w, code, "b"));
  assert.deepEqual([ben.spectating, ben.ready], [true, false]);
  assert.equal(
    membersOf(out).find((/** @type {any} */ m) => m.id === idOf(w, code, "c")).ready,
    true,
  );
  nothing(w.send("b", ready(true)));
  nothing(w.send("b", spectate(true)));
});

test("back to racing: not ready", () => {
  const { w, code } = watched();
  const out = w.send("c", spectate(false));
  const cleo = membersOf(out).find((/** @type {any} */ m) => m.id === idOf(w, code, "c"));
  assert.deepEqual([cleo.spectating, cleo.ready, cleo.name], [false, false, NAMES[2]]);
});

test("join to watch with no name: Spectator, and Racer once racing", () => {
  const { w } = room(1);
  const code = Object.keys(w.state.lobbies)[0];
  const out = w.send("c", watch(code));
  const cleo = membersOf(out, "c")[1];
  assert.deepEqual([cleo.name, cleo.spectating, cleo.ready], ["Spectator", true, false]);
  assert.equal(membersOf(w.send("c", spectate(false)))[1].name, "Racer");
});

test("a spectator's name that is not a racer name shows Spectator", () => {
  const { w, code } = room(1);
  assert.equal(membersOf(w.send("c", watch(code, "hello there")))[1].name, "Spectator");
});

test("join.spectate that is not true means a racer", () => {
  const { w, code } = room(1);
  const out = w.send("c", { ...join(code, NAMES[2]), spectate: "yes" });
  assert.equal(membersOf(out)[1].spectating, false);
});

test("a join to watch during a countdown is refused", () => {
  const { w, code } = room(2);
  w.send("a", { type: "start" });
  assert.deepEqual(to(w.send("c", watch(code)), "c"), [{ type: "refused", reason: "started" }]);
});

test("a host who leaves is followed by a racer, never a spectator", () => {
  const { w, code } = room(2);
  w.send("d", watch(code));
  w.send("c", join(code, NAMES[2]));
  w.send("a", { type: "leave" });
  assert.equal(lobbyOf(w, code).host, idOf(w, code, "b"));
  w.send("b", { type: "leave" });
  assert.equal(lobbyOf(w, code).host, idOf(w, code, "c"));
});

test("when the last racer leaves, the spectators are told empty and the lobby closes", () => {
  const { w, code } = room(1);
  w.send("c", watch(code));
  const out = w.send("a", { type: "leave" });
  assert.deepEqual(to(out, "c"), [{ type: "closed", reason: "empty" }]);
  assert.equal(lobbyOf(w, code), undefined);
});

test("a spectator who is silent but answering stays; a dead one goes after 2 minutes", () => {
  const { w, code } = watched();
  const lastHeard = w.now;
  const alive = (/** @type {number} */ at) => {
    w.state = seen(seen(w.state, "a", at), "b", at);
  };
  alive(lastHeard + 60 * SECOND);
  w.advance(lastHeard + 60 * SECOND, false);
  assert.equal(lobbyOf(w, code).members.length, 3);
  alive(lastHeard + 2 * MINUTE);
  w.advance(lastHeard + 2 * MINUTE, false);
  assert.equal(lobbyOf(w, code).members.length, 2);
});

test("with only spectators beside the host, start is refused as alone", () => {
  const { w, code } = room(1);
  w.send("c", watch(code));
  assert.deepEqual(to(w.send("a", { type: "start" }), "a"), [{ type: "refused", reason: "alone" }]);
});

test("a racer who is not ready still refuses start", () => {
  const { w, code } = room(2, { all: false });
  w.send("c", watch(code));
  assert.deepEqual(to(w.send("a", { type: "start" }), "a"), [
    { type: "refused", reason: "not_ready" },
  ]);
});

test("a spectator gets every racer's position and sends none", () => {
  const { w } = watchedRace();
  assert.deepEqual(types(w.send("a", pos()), "c"), ["pos"]);
  assert.deepEqual(types(w.send("b", pos()), "c"), ["pos"]);
  nothing(w.send("c", pos()));
  nothing(w.send("c", finish(100)));
});

test("spectating in the countdown is ignored", () => {
  const { w, code } = watched();
  w.send("a", { type: "start" });
  nothing(w.send("c", spectate(false)));
  assert.equal(lobbyOf(w, code).members[2].spectating, true);
});

test("the race ends with the racers, and the results list them only", () => {
  const { w, code } = watchedRace();
  w.send("a", finish(100));
  const out = w.send("b", finish(120));
  const { results } = to(out, "c").find((/** @type {any} */ m) => m.type === "results");
  assert.deepEqual(
    results.map((/** @type {any} */ r) => r.id),
    [idOf(w, code, "a"), idOf(w, code, "b")],
  );
  assert.equal(lobbyOf(w, code).members[2].spectating, true);
});

test("a countdown is cancelled when fewer than two racers remain", () => {
  const { w, code } = watched();
  w.send("a", { type: "start" });
  w.send("b", { type: "leave" });
  assert.equal(lobbyOf(w, code).phase, "room");
});

// Waypoints in a lobby (spec 21-04): the map's waypoints travel with its code.
const checked = checkTrack(SHORT_LOOP, "laps");
assert.ok(checked.ok);
/** A layout of Short loop's own, and its layers with two gates of its own. */
const OWN = {
  ...SHORT_LOOP,
  tiles: SHORT_LOOP.tiles.map((t) => (t.type === "startFinish" ? { ...t, rotation: 90 } : t)),
};
const OWN_CODE = /** @type {string} */ (writeCode(OWN, "laps"));
const own = checkTrack(OWN, "laps");
assert.ok(own.ok);
const CUT = /** @type {string} */ (writeLayers(withGates(OWN, own, [6, 9]), "laps"));
const stateOf = (/** @type {any} */ out, /** @type {string} */ key) =>
  to(out, key).find((/** @type {any} */ m) => m.type === "state");

test("waypoints: a guest's state has the host's, and a new map replaces them", () => {
  const w = world();
  const code = codeOf(w.send("a", create({ track: OWN_CODE, layers: CUT })));
  assert.equal(stateOf(w.send("b", join(code)), "b").layers, CUT);
  const changed = w.send("a", { type: "track", track: CODE, laps: 3 });
  assert.equal(stateOf(changed, "b").layers, "");
});

test("waypoints: layers that do not fit the track are bad_track", () => {
  const w = world();
  for (const layers of ["W1A", "O1AB", 5, null]) {
    assert.deepEqual(to(w.send("a", create({ track: OWN_CODE, layers })), "a"), [
      { type: "refused", reason: "bad_track" },
    ]);
  }
  // A built-in track has its default gates.
  assert.deepEqual(to(w.send("a", create({ layers: CUT })), "a"), [
    { type: "refused", reason: "bad_track" },
  ]);
  const code = codeOf(w.send("a", create({ track: OWN_CODE })));
  w.send("b", join(code));
  assert.equal(
    w.send("a", { type: "track", track: OWN_CODE, laps: 2, layers: "W1A" }).replies.length,
    0,
  );
  assert.equal(w.send("b", suggest({ track: OWN_CODE, layers: "W1A" })).replies.length, 0);
});

test("waypoints: a suggestion keeps them, and accepting applies them", () => {
  const { w } = room(3);
  const out = w.send("b", suggest({ track: OWN_CODE, layers: CUT }));
  assert.equal(old(out, "a")[0].layers, CUT);
  assert.equal(lists(out, "a")[0][0].layers, CUT);
  // The same track and laps is one item, with the first's waypoints.
  const second = w.send("c", suggest({ track: OWN_CODE }));
  assert.equal(lists(second, "a").at(-1)?.[0].layers, CUT);
  assert.equal(stateOf(w.send("a", answer("accept", 1)), "b").layers, CUT);
});

// Checkpoint gates in a lobby (spec 36-03): they travel as the waypoints did.
const GATES = /** @type {string} */ (writeLayers(withGates(OWN, own, [5, 12]), "laps"));

test("gates: create, track and an accepted suggestion carry them to every member", () => {
  assert.match(GATES, /^G1/);
  const w = world();
  const code = codeOf(w.send("a", create({ track: OWN_CODE, layers: GATES })));
  assert.equal(stateOf(w.send("b", join(code)), "b").layers, GATES);
  w.send("a", { type: "track", track: CODE, laps: 3 });
  const changed = w.send("a", { type: "track", track: OWN_CODE, laps: 3, layers: GATES });
  assert.equal(stateOf(changed, "b").layers, GATES);
  w.send("a", { type: "track", track: CODE, laps: 3 });
  w.send("b", suggest({ track: OWN_CODE, layers: GATES }));
  assert.equal(stateOf(w.send("a", answer("accept", 1)), "b").layers, GATES);
});

test("waypoints: the longest create still fits in one frame", () => {
  const long = {
    ...create({ look: look("yellow", "double", "violet") }),
    name: "x".repeat(24),
    track: "x".repeat(MAX_CODE),
    layers: "x".repeat(MAX_LAYERS),
  };
  assert.ok(JSON.stringify(long).length <= 1024, String(JSON.stringify(long).length));
});

test("the game reads a room's track with its gates; a built-in one ignores them (specs 21-07 and 36-03)", () => {
  const own = generateLap(3, emptyTrack(), { road: "skinny" });
  const code = String(writeCode(own, "laps"));
  const gates = String(
    writeLayers(withGates(own, /** @type {any} */ (checkTrack(own, "laps")), [5, 12]), "laps"),
  );
  const flagged = (/** @type {ReturnType<typeof roomTrack>} */ read) =>
    read?.track.tiles.filter((t) => t.gate).length;
  assert.equal(flagged(roomTrack(code, gates)), 2);
  assert.equal(flagged(roomTrack(code)), 0);
  assert.equal(roomTrack(code, "W1A"), null);
  assert.equal(roomTrack(code, "O1AB"), null);
  assert.equal(roomTrack("T2nonsense"), null);
  const builtIn = String(writeCode(SHORT_LOOP, "laps"));
  assert.equal(flagged(roomTrack(builtIn, "O1AB", "", TRACKS)), 0);
});

// The room's collision choice and the grid order (spec 23-03).
const lastState = (/** @type {any} */ out, key = "a") =>
  to(out, key).findLast((/** @type {any} */ m) => m.type === "state");
const choices = (/** @type {any} */ state) => [state.collision, state.hits, state.skid];
const ON = { type: "collision", on: true };
const STRONG = { type: "hits", hits: "strong" };
const LONG = { type: "skid", skid: "long" };

test("collision: a new lobby has it off, hits normal and no skid", () => {
  const w = world();
  assert.deepEqual(choices(lastState(w.send("a", create()))), [false, "normal", "none"]);
});

test("collision: each of the host's choices reaches everyone and clears ready", () => {
  for (const [message, expected] of /** @type {const} */ ([
    [ON, [true, "normal", "none"]],
    [STRONG, [false, "strong", "none"]],
    [LONG, [false, "normal", "long"]],
  ])) {
    const { w, code } = room(3);
    const out = w.send("a", message);
    for (const key of ["a", "b", "c"]) {
      assert.deepEqual(choices(lastState(out, key)), expected);
      assert.ok(lastState(out, key).members.every((/** @type {any} */ m) => !m.ready));
    }
    assert.equal(lobbyOf(w, code).active, w.now);
    // The same value again changes nothing.
    nothing(w.send("a", message));
  }
});

test("collision: a guest, a race under way or a value not listed changes nothing", () => {
  const { w } = room(2);
  for (const message of [ON, STRONG, LONG]) nothing(w.send("b", message));
  for (const message of [
    { type: "collision", on: "yes" },
    { type: "collision" },
    { type: "hits", hits: "toString" },
    { type: "hits", hits: ["strong"] },
    { type: "hits" },
    { type: "skid", skid: "forever" },
    { type: "skid", skid: "constructor" },
  ]) {
    nothing(w.send("a", message));
  }
  w.send("a", { type: "start" });
  for (const message of [ON, STRONG, LONG]) nothing(w.send("a", message));
});

test("collision: the choices stay through a race, a new map and a new host", () => {
  const { w, code } = room(3);
  for (const message of [ON, STRONG, LONG]) w.send("a", message);
  w.send("b", ready(true));
  w.send("c", ready(true));
  const out = w.send("a", { type: "start" });
  w.advance(to(out, "a").find((/** @type {any} */ m) => m.type === "start").at);
  for (const key of ["a", "b", "c"]) w.send(key, finish(100));
  assert.equal(lobbyOf(w, code).phase, "room");
  w.send("a", { type: "track", track: CODE, layers: "", laps: 1 });
  const left = w.send("a", { type: "leave" });
  assert.deepEqual(choices(lastState(left, "b")), [true, "strong", "long"]);
});

test("start: the racers are sent in a drawn order, the lobby keeps its own", () => {
  const { w, code } = room(4);
  w.send("d", { type: "spectate", on: true });
  w.send("b", ready(true));
  w.send("c", ready(true));
  const [a, b, c] = ["a", "b", "c"].map((key) => idOf(w, code, key));
  const drawn = (/** @type {number} */ value) => {
    const out = handle(w.state, "a", { type: "start" }, w.now, () => value);
    const sent = ["a", "b", "c", "d"].map(
      (key) => to(out, key).find((/** @type {any} */ m) => m.type === "start").members,
    );
    for (const members of sent) assert.deepEqual(members, sent[0]);
    const lobby = out.state.lobbies[code];
    assert.deepEqual(
      lobby.racers.map((/** @type {any} */ r) => r.id),
      [a, b, c],
    );
    return sent[0];
  };
  assert.deepEqual(drawn(0), [b, c, a]);
  assert.deepEqual(drawn(0.999), [a, b, c]);
});

// Surfaced tracks in a lobby (spec 27-08): the surfaces travel in their own field.
const HONEY_TRACK = {
  ...SHORT_LOOP,
  spots: [{ type: /** @type {const} */ ("honey-s"), x: 1, y: 1 }],
};
const HONEY = surfacesOf(String(writeLayers(HONEY_TRACK, "laps")));
/** Send as a game whose `hello` said it reads surfaces, or one that does not. */
const reading = (/** @type {ReturnType<typeof world>} */ w) => ({
  new: (/** @type {string} */ key, /** @type {unknown} */ message) =>
    w.send(key, message, w.now, 3),
  old: (/** @type {string} */ key, /** @type {unknown} */ message) =>
    w.send(key, message, w.now, 0),
});
const refused = [{ type: "refused", reason: "bad_track" }];

test("surfaces: create with a built-in code and honey, and state carries it back", () => {
  const w = world();
  const out = reading(w).new("a", create({ surfaces: HONEY }));
  assert.equal(stateOf(out, "a").surfaces, HONEY);
  assert.equal(stateOf(out, "a").layers, "");
  assert.equal(stateOf(w.send("a", { type: "track", track: CODE, laps: 2 }), "a").surfaces, "");
});

test("surfaces: a game that does not read them cannot make, join or be given a surfaced room", () => {
  const w = world();
  const { old, new: now } = reading(w);
  assert.deepEqual(to(old("x", create({ surfaces: HONEY })), "x"), refused);
  const code = codeOf(now("a", create()));
  now("b", join(code));
  old("c", join(code));
  const surfaced = { type: "track", track: CODE, laps: 3, surfaces: HONEY };
  assert.deepEqual(to(now("a", surfaced), "a"), refused);
  assert.deepEqual(to(now("b", suggest({ surfaces: HONEY })), "b"), refused);
  old("c", { type: "leave" });
  now("a", surfaced);
  assert.deepEqual(old("c", join(code)).outdated, ["c"]);
});

test("surfaces: a pending surfaced suggestion keeps an older game out too", () => {
  const w = world();
  const { old, new: now } = reading(w);
  const code = codeOf(now("a", create()));
  now("b", join(code));
  now("b", suggest({ surfaces: HONEY }));
  assert.deepEqual(old("c", join(code)).outdated, ["c"]);
});

test("surfaces: plain and honey suggestions of one layout and laps are two items", () => {
  const w = world();
  const { new: now } = reading(w);
  const code = codeOf(now("a", create()));
  now("b", join(code));
  now("c", join(code, NAMES[2]));
  now("b", suggest({ surfaces: HONEY }));
  const items = lists(now("c", suggest()), "a").at(-1) ?? [];
  assert.deepEqual(items.map((i) => i.surfaces).sort(), ["", HONEY]);
  const accepted = now("a", answer("accept", items.find((i) => i.surfaces)?.id));
  assert.equal(stateOf(accepted, "b").surfaces, HONEY);
});

test("surfaces: waypoints on a built-in code, or what does not read, is bad_track", () => {
  const w = world();
  const { new: now } = reading(w);
  for (const over of [
    { layers: CUT },
    { surfaces: "S1zz" },
    { surfaces: CUT },
    { surfaces: 1 },
    { track: OWN_CODE, layers: HONEY },
  ]) {
    assert.deepEqual(to(now("a", create(over)), "a"), refused, JSON.stringify(over));
  }
});

test("surfaces: the game reads a room's track with them, a built-in one too", () => {
  const read = roomTrack(CODE, "", HONEY);
  assert.equal(read?.track.spots?.length, 1);
  assert.equal(roomTrack(CODE, "", "S1zz"), null);
});

test("surfaces: the longest create still fits in one frame", () => {
  // The longest code, all waypoints off but one, a boost pad on every piece and 40 spots.
  const long = {
    ...create({ look: look("yellow", "double", "violet") }),
    name: "x".repeat(24),
    track: "x".repeat(MAX_CODE),
    layers: "x".repeat(18),
    surfaces: "x".repeat(MAX_LAYERS - 19),
  };
  assert.ok(JSON.stringify(long).length <= 1024, String(JSON.stringify(long).length));
});

test("level 3: an open table, random boosts or a spot is refused while a level 2 game is in", () => {
  for (const extra of [{ open: true }, { boosts: true }, { spots: HONEY_TRACK.spots }]) {
    const surfaces = surfacesOf(String(writeLayers({ ...SHORT_LOOP, ...extra }, "laps")));
    const w = world();
    const code = codeOf(w.send("a", create(), undefined, 3), "a");
    w.send("b", join(code), undefined, 2);
    const set = w.send("a", { type: "track", track: CODE, laps: 3, surfaces }, undefined, 3);
    assert.deepEqual(to(set, "a"), refused, surfaces);
    assert.equal(lobbyOf(w, code).surfaces, "");
  }
});

test("level 3: a level 2 game is kept out of a room with one, current or suggested", () => {
  const open = surfacesOf(String(writeLayers({ ...SHORT_LOOP, open: true }, "laps")));
  const current = world();
  const own = codeOf(current.send("a", create({ surfaces: open }), undefined, 3), "a");
  const pending = world();
  const room2 = codeOf(pending.send("a", create(), undefined, 3), "a");
  pending.send("b", join(room2), undefined, 3);
  pending.send("b", { ...suggest(), surfaces: open }, undefined, 3);
  for (const [w, code] of /** @type {const} */ ([
    [current, own],
    [pending, room2],
  ])) {
    for (const older of [join(code), { ...join(code), spectate: true }]) {
      assert.deepEqual(w.send("c", older, undefined, 2).outdated, ["c"]);
    }
  }
});

test("retired: a create with honey on a piece is bad_track; track and suggest get no reply", () => {
  const w = world();
  const { new: now } = reading(w);
  assert.deepEqual(to(now("x", create({ surfaces: "S1B" })), "x"), refused);
  const code = codeOf(now("a", create()));
  now("b", join(code));
  const track = { type: "track", track: CODE, laps: 3, surfaces: "S1B" };
  assert.deepEqual(to(now("a", track), "a"), []);
  assert.deepEqual(to(now("b", suggest({ surfaces: "S1B" })), "b"), []);
  assert.equal(lobbyOf(w, code).surfaces, "");
});

test("boost: a game below 2 is kept out of a boost track (spec 28-02)", () => {
  const boost = surfacesOf(
    String(
      writeLayers(
        {
          ...SHORT_LOOP,
          tiles: SHORT_LOOP.tiles.map((t, i) => (i === 2 ? { ...t, item: "boost" } : t)),
        },
        "laps",
      ),
    ),
  );
  const w = world();
  const code = codeOf(w.send("a", create(), undefined, 2), "a");
  w.send("b", join(code), undefined, 1);
  const track = (/** @type {string} */ surfaces) => ({
    type: "track",
    track: CODE,
    layers: "",
    surfaces,
    laps: 3,
  });
  const refused = w.send("a", track(boost), undefined, 2);
  assert.deepEqual(to(refused, "a"), [{ type: "refused", reason: "bad_track" }]);
  assert.equal(lobbyOf(w, code).surfaces, "");

  // All read it: the room takes it, and an older game cannot join, as a player or to watch.
  const other = world();
  const own = codeOf(other.send("a", create({ surfaces: boost }), undefined, 2), "a");
  assert.equal(lobbyOf(other, own).surfaces, boost);
  for (const older of [join(own), { ...join(own), spectate: true }]) {
    const out = other.send("b", older, undefined, 1);
    assert.deepEqual(out.outdated, ["b"]);
  }
  const state = to(other.send("c", join(own, NAMES[2]), undefined, 2), "c")[0];
  assert.equal(state.surfaces, boost);

  // An older member can neither create nor suggest one.
  const third = world();
  const made = third.send("a", create({ surfaces: boost }), undefined, 1);
  assert.deepEqual(to(made, "a"), [{ type: "refused", reason: "bad_track" }]);
  const room2 = codeOf(third.send("a", create(), undefined, 2), "a");
  third.send("b", join(room2), undefined, 1);
  const suggestion = { ...suggest(), surfaces: boost };
  const answered = third.send("b", suggestion, undefined, 1);
  assert.deepEqual(to(answered, "b"), [{ type: "refused", reason: "bad_track" }]);
});

test("boost: a pending boost suggestion keeps an older game out (spec 28-02)", () => {
  const track = {
    ...SHORT_LOOP,
    tiles: SHORT_LOOP.tiles.map((t, i) =>
      i === 2 ? { ...t, item: /** @type {const} */ ("boost") } : t,
    ),
  };
  const boost = surfacesOf(String(writeLayers(track, "laps")));
  const w = world();
  const code = codeOf(w.send("a", create(), undefined, 2), "a");
  w.send("b", join(code), undefined, 2);
  w.send("b", { ...suggest(), surfaces: boost }, undefined, 2);
  const out = w.send("c", join(code, NAMES[2]), undefined, 1);
  assert.deepEqual(out.outdated, ["c"]);
});

// Table sizes in a lobby (spec 34-02).
const readTrackOf = (/** @type {string} */ code) =>
  /** @type {{ track: Track }} */ (readCode(code)).track;
const SMALL = surfacesOf(
  String(writeLayers(/** @type {Track} */ (resize(readTrackOf(CODE), "small")), "laps")),
);

test("table sizes: a game that says surfaces 3 is refused a Small track, one that says 4 takes it", () => {
  const w = world();
  const old = w.send("a", create({ surfaces: SMALL }), w.now, 3);
  assert.deepEqual(to(old, "a"), refused);
  const made = w.send("b", create({ surfaces: SMALL }), w.now, 4);
  assert.equal(stateOf(made, "b").surfaces, SMALL);
  assert.deepEqual(w.send("c", join(stateOf(made, "b").code), w.now, 3).outdated, ["c"]);
});

// Car themes in a lobby (spec 37-01).
const themed = (/** @type {string} */ style, /** @type {any} */ base = look("white")) => ({
  ...base,
  style,
});

test("themes: members carry their theme; a Classic or unknown one is left out", () => {
  assert.deepEqual(looks(themed("pixel")), [themed("pixel")]);
  assert.deepEqual(looks(themed("classic")), [look("white")]);
  assert.deepEqual(looks(themed("gold", look("yellow", "cross", "blue"))), [
    look("yellow", "cross", "blue"),
  ]);
});

test("themes: the same colours in another theme are still taken, and the theme stays", () => {
  const [, joiner] = looks(look("white"), themed("pixel"));
  assert.equal(joiner.style, "pixel");
  assert.notDeepEqual(joiner, themed("pixel"));
});

test("themes: a theme draws one design, so single and double are the same themed car", () => {
  const [, second] = looks(themed("pixel"), look("white", "double"));
  assert.notEqual(second.secondary, "white");
});

test("themes: when every look of a body colour is taken, another body colour", () => {
  const red = themed("pixel");
  const given = looks(...Array(5).fill(red));
  assert.deepEqual(
    given.slice(0, 4).map((/** @type {any} */ l) => l.primary),
    Array(4).fill("red"),
  );
  assert.equal(given[4].primary, "green");
  assert.equal(given[4].style, "pixel");
});

// Solid objects (spec 39-01): a game that reads surfaces but not the objects is an old one.
test("surfaces: a game from before the objects cannot be given or join a track with one", () => {
  const w = world();
  const send = (/** @type {string} */ key, /** @type {unknown} */ message, level = 0) =>
    w.send(key, message, w.now, level);
  const mug = surfacesOf(
    String(writeLayers({ ...SHORT_LOOP, spots: [{ type: "mug", x: 1, y: 1 }] }, "laps")),
  );
  assert.ok(mug);
  assert.deepEqual(to(send("x", create({ surfaces: mug }), 4), "x"), refused);
  const code = codeOf(send("a", create({ surfaces: mug }), 5));
  assert.deepEqual(send("b", join(code), 4).outdated, ["b"]);
  assert.deepEqual(send("c", join(code), 5).outdated, []);
});

test("a built-in with objects is known by its id: a player's same road keeps its gates (spec 40-01)", () => {
  const own = generateLap(3, emptyTrack(), { road: "skinny" });
  const track = { ...own, spots: [{ type: /** @type {const} */ ("mug"), x: 1, y: 1 }] };
  const builtIns = [{ id: "x", name: "X", mode: /** @type {const} */ ("laps"), track }];
  const code = String(writeCode(own, "laps"));
  const surfaces = surfacesOf(String(writeLayers(track, "laps")));
  const gates = String(
    writeLayers(withGates(own, /** @type {any} */ (checkTrack(own, "laps")), [5, 12]), "laps"),
  );
  const flagged = (/** @type {ReturnType<typeof roomTrack>} */ read) =>
    read?.track.tiles.filter((t) => t.gate).length;
  assert.equal(flagged(roomTrack(code, gates, surfaces, builtIns)), 0);
  assert.equal(flagged(roomTrack(code, gates, "", builtIns)), 2);
  assert.equal(roomTrack(code, "", surfaces, builtIns)?.track.spots?.length, 1);

  const send = (/** @type {object} */ over) =>
    handle(newLobby(), "a", create({ track: code, ...over }), 0, () => 0.5, 0, 5, 0, builtIns);
  // Gates are refused on the built-in, and kept on the same road without its objects.
  assert.equal(to(send({ surfaces, layers: gates }), "a")[0].reason, "bad_track");
  assert.equal(to(send({ layers: gates }), "a")[0].type, "state");
});

// The flat cereal box (spec 39-06): level 6.
test("surfaces: a game from before the flat box cannot be given or join a track with one", () => {
  const w = world();
  const send = (/** @type {string} */ key, /** @type {unknown} */ message, level = 0) =>
    w.send(key, message, w.now, level);
  const flat = surfacesOf(
    String(writeLayers({ ...SHORT_LOOP, spots: [{ type: "flatbox-up", x: 1, y: 1 }] }, "laps")),
  );
  assert.ok(flat);
  assert.deepEqual(to(send("x", create({ surfaces: flat }), 5), "x"), refused);
  const code = codeOf(send("a", create({ surfaces: flat }), 6));
  assert.deepEqual(send("b", join(code), 5).outdated, ["b"]);
  assert.deepEqual(send("c", join(code), 6).outdated, []);
});
