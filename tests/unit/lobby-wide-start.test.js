// Spec 25-03: a wide start track, a `T3` code, never reaches a game that does not read it.
import assert from "node:assert/strict";
import test from "node:test";
import { writeCode } from "../../src/game/code.js";
import { handle, newLobby } from "../../src/game/lobby.js";
import { mulberry32 } from "../../src/game/rng.js";
import { SHORT_LOOP } from "../../src/game/tracks.js";
import { WIDE_LAP, wideStartLoop } from "../wide.js";

const NARROW = String(writeCode(SHORT_LOOP, "laps"));
const T2 = String(writeCode(WIDE_LAP, "laps"));
const T3 = String(writeCode(wideStartLoop(0), "laps"));

function world() {
  let state = newLobby();
  let now = 1_000_000;
  const random = mulberry32(3);
  return {
    /** @param {string} from @param {Record<string, unknown>} message @param {number} [tracks] */
    send(from, message, tracks) {
      now += 3000;
      const out = handle(state, from, message, now, random, tracks);
      state = out.state;
      return out;
    },
    lobby: () => Object.values(state.lobbies)[0],
  };
}
const create = (/** @type {string} */ track) => ({
  type: "create",
  name: "Goofy Taco",
  track,
  laps: 1,
  mode: "laps",
});
const track = (/** @type {string} */ code) => ({ type: "track", track: code, laps: 1 });
const suggest = (/** @type {string} */ code) => ({ type: "suggest", track: code, laps: 1 });
const to = (/** @type {ReturnType<typeof handle>} */ out, /** @type {string} */ key) =>
  out.replies.filter((r) => r.to === key).map((r) => r.message);
const REFUSED = { type: "refused", reason: "bad_track" };

test("an old game creates, joins and races narrow and T2 tracks", () => {
  for (const code of [NARROW, T2]) {
    const w = world();
    w.send("a", create(code));
    const joined = w.send("b", { type: "join", code: w.lobby().code });
    assert.deepEqual(joined.outdated, []);
    w.send("b", { type: "ready", ready: true });
    const started = w.send("a", { type: "start" });
    assert.ok(to(started, "b").some((m) => m.type === "start"));
  }
});

test("a new game makes a T3 room; an old one cannot", () => {
  assert.deepEqual(to(world().send("a", create(T3)), "a"), [REFUSED]);
  assert.deepEqual(to(world().send("a", create(T3), 2), "a"), [REFUSED]);
  const w = world();
  w.send("a", create(T3), 3);
  assert.equal(w.lobby().track, T3);
});

test("an old member: T3 is refused to the host and to a guest, and the member stays", () => {
  for (const spectate of [false, true]) {
    const w = world();
    w.send("a", create(NARROW), 3);
    w.send("b", { type: "join", code: w.lobby().code }, 3);
    w.send("old", { type: "join", code: w.lobby().code, spectate });
    assert.deepEqual(to(w.send("a", track(T3)), "a"), [REFUSED]);
    assert.deepEqual(to(w.send("b", suggest(T3)), "b"), [REFUSED]);
    assert.equal(w.lobby().track, NARROW);
    assert.equal(w.lobby().items.length, 0);
    assert.equal(w.lobby().members.length, 3);
  }
});

test("a refused suggestion starts no cooldown", () => {
  const w = world();
  w.send("a", create(NARROW), 3);
  w.send("b", { type: "join", code: w.lobby().code }, 3);
  w.send("old", { type: "join", code: w.lobby().code });
  w.send("b", suggest(T3));
  assert.equal(w.lobby().members[1].suggestedAt, null);
});

test("an old joiner of a room with a T3 track or suggestion is turned away", () => {
  for (const how of ["track", "suggestion"]) {
    const w = world();
    w.send("a", create(how === "track" ? T3 : NARROW), 3);
    if (how === "suggestion") {
      w.send("b", { type: "join", code: w.lobby().code }, 3);
      w.send("b", suggest(T3));
    }
    const before = w.lobby().members.length;
    const out = w.send("old", { type: "join", code: w.lobby().code });
    assert.deepEqual(out.outdated, ["old"], how);
    assert.deepEqual(to(out, "old"), []);
    assert.equal(w.lobby().members.length, before);
  }
});
