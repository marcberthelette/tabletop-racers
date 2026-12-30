// Spec 31-03: the tournament in the lobby's rules.
import { withGates } from "../../src/game/gates.js";
import { writeLayers } from "../../src/game/layers.js";
import { checkTrack } from "../../src/game/track.js";
import { SHORT_LOOP } from "../../src/game/tracks.js";
import assert from "node:assert/strict";
import test from "node:test";
import { writeCode } from "../../src/game/code.js";
import { handle, newLobby, seen, tick } from "../../src/game/lobby.js";
import { ADJECTIVES, NOUNS, makeName } from "../../src/game/names.js";
import { mulberry32 } from "../../src/game/rng.js";
import { TRACKS } from "../../src/game/tracks.js";

const CODES = TRACKS.filter((t) => t.mode === "laps").map(
  (t) => /** @type {string} */ (writeCode(t.track, t.mode)),
);
const NAMES = ADJECTIVES.slice(0, 8).map((a, i) => makeName(a, NOUNS[i], false));
const KEYS = "abcdefgh";

/** A lobby driven message by message; `reads` says which keys' games read tournaments. */
function world(old = "") {
  let state = newLobby();
  let now = 1_000_000;
  const random = mulberry32(7);
  const keys = new Set();
  /** @param {string} from @param {any} message */
  const send = (from, message) => {
    keys.add(from);
    const out = handle(state, from, message, now, random, 3, 3, old.includes(from) ? 0 : 1);
    state = out.state;
    return out;
  };
  /** @param {number} at */
  const advance = (at) => {
    now = at;
    for (const key of keys) state = seen(state, key, now);
    const out = tick(state, now);
    state = out.state;
    return out;
  };
  return {
    send,
    advance,
    get now() {
      return now;
    },
    get lobby() {
      return Object.values(state.lobbies)[0];
    },
  };
}

/** @param {any} out @param {string} key */
const to = (out, key) =>
  out.replies
    .filter((/** @type {any} */ r) => r.to === key)
    .map((/** @type {any} */ r) => r.message);
/** @param {any} out @param {string} key @param {string} type */
const last = (out, key, type) => to(out, key).findLast((/** @type {any} */ m) => m.type === type);

/** A room of `n`, everyone but the host ready. @param {number} n @param {string} [old] */
function room(n, old = "") {
  const w = world(old);
  const first = w.send("a", {
    type: "create",
    name: NAMES[0],
    track: CODES[0],
    layers: "",
    laps: 3,
    mode: "laps",
  });
  const code = last(first, "a", "state").code;
  for (let i = 1; i < n; i++) {
    w.send(KEYS[i], { type: "join", code, name: NAMES[i] });
  }
  return { w, code };
}

/** @param {ReturnType<typeof world>} w @param {number} n @param {number} [from] */
function legs(w, n, from = 1) {
  for (let i = 0; i < n; i++)
    w.send("a", { type: "leg", i, track: CODES[(i + from) % CODES.length] });
}
const set = (/** @type {object} */ over = {}) => ({
  type: "tournament",
  races: 4,
  laps: 2,
  order: "reverse",
  ...over,
});

/** A tournament set in a room of `n`. @param {number} n @param {object} [over] */
function tournament(n, over) {
  const r = room(n);
  legs(r.w, 4);
  r.w.send("a", set(over));
  return r;
}

/**
 * Start a race and drive it: `order` finishes first first; the others do not.
 * @param {ReturnType<typeof world>} w @param {string} order
 */
function race(w, order) {
  const members = w.lobby.members;
  for (const m of members)
    if (m.key !== members[0].key) w.send(m.key, { type: "ready", ready: true });
  const host = members.find((m) => m.id === w.lobby.host)?.key ?? "a";
  const started = w.send(host, { type: "start" });
  w.advance(last(started, host, "start").at);
  let out = started;
  for (const [i, key] of [...order].entries()) {
    out = w.send(key, { type: "finish", steps: 1000 + i });
  }
  if (w.lobby && w.lobby.phase === "race") out = w.advance(w.now + 61_000);
  return { started, out };
}
const idOf = (/** @type {ReturnType<typeof world>} */ w, /** @type {string} */ key) =>
  /** @type {any} */ (w.lobby.members.find((m) => m.key === key)).id;

test("set: everyone's state shows race 1 of 4 on leg 0's track, ready cleared", () => {
  const { w } = room(2);
  w.send("b", { type: "ready", ready: true });
  legs(w, 4);
  const out = w.send("a", set());
  for (const key of "ab") {
    const state = last(out, key, "state");
    assert.deepEqual(state.tournament, {
      races: 4,
      race: 1,
      order: "reverse",
      done: false,
      standings: [],
    });
    assert.equal(state.track, CODES[1]);
    assert.equal(state.laps, 2);
    assert.ok(state.members.every((/** @type {any} */ m) => !m.ready));
  }
});

test("a missing leg, a bad choice and a non-host change nothing", () => {
  const { w } = room(2);
  legs(w, 3);
  assert.deepEqual(w.send("a", set()).replies, []);
  for (const over of [{ laps: 9 }, { order: "x" }, { races: 5 }]) {
    legs(w, 4);
    assert.deepEqual(w.send("a", set(over)).replies, []);
  }
  legs(w, 4);
  assert.deepEqual(w.send("b", set()).replies, []);
  assert.equal(w.lobby.tournament, null);
});

test("old legs: every tournament message uses up the held ones", () => {
  const { w } = room(2);
  legs(w, 4);
  w.send("a", set());
  legs(w, 3);
  w.send("a", set());
  assert.equal(w.lobby.tournament?.legs.length, 4);
  assert.equal(w.lobby.track, CODES[1]);
  // A refused one too.
  legs(w, 3);
  w.send("a", set({ laps: 9 }));
  legs(w, 1);
  assert.deepEqual(w.send("a", set()).replies, []);
});

test("a leg carries its gates to the race", () => {
  const own = {
    ...SHORT_LOOP,
    tiles: SHORT_LOOP.tiles.map((t) => (t.type === "startFinish" ? { ...t, rotation: 90 } : t)),
  };
  const check = checkTrack(own, "laps");
  assert.ok(check.ok);
  const gates = String(writeLayers(withGates(own, check, [5, 12]), "laps"));
  const { w } = room(2);
  legs(w, 4);
  w.send("a", { type: "leg", i: 0, track: String(writeCode(own, "laps")), layers: gates });
  w.send("a", set());
  assert.equal(w.lobby.tournament?.legs[0].layers, gates);
});

test("a leg that does not read is refused bad_track and empties its slot", () => {
  const { w } = room(2);
  legs(w, 4);
  const out = w.send("a", { type: "leg", i: 2, track: "nope" });
  assert.deepEqual(to(out, "a"), [{ type: "refused", reason: "bad_track" }]);
  assert.deepEqual(w.send("a", set()).replies, []);
});

test("an old game: the host gets old_game; a set tournament closes it on join", () => {
  const { w } = room(2, "b");
  legs(w, 4);
  assert.deepEqual(to(w.send("a", set()), "a"), [{ type: "refused", reason: "old_game" }]);
  assert.equal(w.lobby.tournament, null);
  const two = world("c");
  const first = two.send("a", {
    type: "create",
    name: NAMES[0],
    track: CODES[0],
    layers: "",
    laps: 3,
    mode: "laps",
  });
  legs(two, 4);
  two.send("a", set());
  const out = two.send("c", { type: "join", code: last(first, "a", "state").code, name: NAMES[2] });
  assert.deepEqual(out.outdated, ["c"]);
  assert.equal(two.lobby.members.length, 1);
});

test("run: 4 races give the right points and next track, and the last is done", () => {
  const { w } = tournament(2);
  for (let n = 1; n <= 4; n++) {
    const { out } = race(w, "ab");
    const state = last(out, "a", "state");
    assert.equal(state.tournament.race, n < 4 ? n + 1 : 4);
    assert.equal(state.tournament.done, n === 4);
    assert.equal(state.track, CODES[n < 4 ? n + 1 : 4]);
    assert.deepEqual(state.tournament.standings, [
      { id: idOf(w, "a"), name: NAMES[0], points: n, last: 1, gone: false },
      { id: idOf(w, "b"), name: NAMES[1], points: 0, last: 2, gone: false },
    ]);
    const types = to(out, "a").map((/** @type {any} */ m) => m.type);
    assert.ok(types.indexOf("results") < types.indexOf("state"));
  }
});

test("grid: with reverse the leader after race 1 starts race 2 last", () => {
  const { w } = tournament(3);
  race(w, "bac");
  const { started } = race(w, "abc");
  const grid = last(started, "a", "start").members;
  assert.deepEqual(grid, [idOf(w, "c"), idOf(w, "a"), idOf(w, "b")]);
});

test("leave: a racer who leaves stays as gone and scores 0 for the rest", () => {
  const { w } = tournament(3);
  race(w, "abc");
  const id = idOf(w, "c");
  w.send("c", { type: "leave" });
  const { out } = race(w, "ab");
  const row = last(out, "a", "state").tournament.standings.find(
    (/** @type {any} */ s) => s.id === id,
  );
  assert.deepEqual(row, { id, name: NAMES[2], points: 0, last: null, gone: true });
});

test("a finisher who then leaves keeps the place", () => {
  const { w } = tournament(3);
  for (const key of "bc") w.send(key, { type: "ready", ready: true });
  const started = w.send("a", { type: "start" });
  w.advance(last(started, "a", "start").at);
  const id = idOf(w, "c");
  w.send("c", { type: "finish", steps: 900 });
  w.send("c", { type: "leave" });
  w.send("a", { type: "finish", steps: 1000 });
  const out = w.send("b", { type: "finish", steps: 1100 });
  const [first] = last(out, "a", "state").tournament.standings;
  assert.deepEqual([first.id, first.points, first.gone], [id, 2, true]);
});

test("last one: with fewer than two racers left after race 1 it is done, between races too", () => {
  const { w } = tournament(2);
  race(w, "ab");
  const out = w.send("b", { type: "leave" });
  const state = last(out, "a", "state").tournament;
  assert.deepEqual([state.done, state.race], [true, 4]);
});

test("host leaves: the new host can start the next race on the right track", () => {
  const { w } = tournament(3);
  race(w, "abc");
  w.send("a", { type: "leave" });
  assert.equal(w.lobby.track, CODES[2]);
  w.send("c", { type: "ready", ready: true });
  const out = w.send("b", { type: "start" });
  assert.ok(last(out, "b", "start"));
});

test("locked: track and suggestions ignored, a join to race refused, to watch taken", () => {
  const { w, code } = tournament(2);
  // Before it starts a member may suggest nothing and the host may not change the track.
  assert.deepEqual(w.send("b", { type: "suggest", track: CODES[3], laps: 2 }).replies, []);
  race(w, "ab");
  assert.deepEqual(w.send("a", { type: "track", track: CODES[0], laps: 1 }).replies, []);
  const refused = w.send("c", { type: "join", code, name: NAMES[2] });
  assert.deepEqual(to(refused, "c"), [{ type: "refused", reason: "started" }]);
  const taken = w.send("c", { type: "join", code, name: NAMES[2], spectate: true });
  assert.equal(last(taken, "c", "state").tournament.standings.length, 2);
  assert.deepEqual(w.send("c", { type: "spectate", on: false }).replies, []);
});

test("before it starts anyone may join, and a dropped first countdown undoes the start", () => {
  const { w, code } = tournament(2);
  w.send("c", { type: "join", code, name: NAMES[2] });
  w.send("c", { type: "leave" });
  w.send("b", { type: "ready", ready: true });
  w.send("a", { type: "start" });
  assert.equal(w.lobby.tournament?.standings.length, 2);
  const out = w.send("b", { type: "leave" });
  const state = last(out, "a", "state").tournament;
  assert.deepEqual([state.done, state.race, state.standings], [false, 1, []]);
});

test("done: the room is ordinary with the final standings until the next pick or start", () => {
  const { w, code } = tournament(2);
  for (let n = 0; n < 4; n++) race(w, "ab");
  const joined = w.send("c", { type: "join", code, name: NAMES[2] });
  assert.equal(last(joined, "c", "state").tournament.done, true);
  const picked = w.send("a", { type: "track", track: CODES[0], laps: 1 });
  assert.equal(last(picked, "a", "state").tournament, null);
});

test("end: races 0 drops it and leaves the room's track; a new one replaces it", () => {
  const { w } = tournament(2);
  race(w, "ab");
  legs(w, 4, 0);
  const replaced = last(w.send("a", set({ order: "standings" })), "a", "state");
  assert.deepEqual(
    [replaced.tournament.race, replaced.tournament.standings, replaced.track],
    [1, [], CODES[0]],
  );
  const out = w.send("a", { type: "tournament", races: 0 });
  assert.equal(last(out, "a", "state").tournament, null);
  assert.equal(w.lobby.track, CODES[0]);
});

test("no tournament: state says null", () => {
  const { w } = room(2);
  const out = w.send("b", { type: "ready", ready: true });
  assert.equal(last(out, "a", "state").tournament, null);
});
