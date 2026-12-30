// Published gates on the server (spec 36-03): stored at the first publish, the runs checked
// against them, answered to other phones, and only ever removed.
import assert from "node:assert/strict";
import { rmSync } from "node:fs";
import test from "node:test";
import { BUILT_IN, fingerprintOfCode } from "../../server/boards.js";
import { openDatabase } from "../../server/db.js";
import { boxOf, writeCode } from "../../src/game/code.js";
import { writeSamples } from "../../src/game/ghost.js";
import { withGates } from "../../src/game/gates.js";
import { writeLayers } from "../../src/game/layers.js";
import { checkTrack } from "../../src/game/track.js";
import { SHORT_LOOP } from "../../src/game/tracks.js";
import { honest } from "../honest.js";
import { newId, start } from "./helpers.js";

const OPEN = { limits: { ipCalls: 100_000, ipNew: 1000, newPerDay: 1000 } };
/** Short loop raced the other way round: a track no built-in track has. */
const OWN = {
  ...SHORT_LOOP,
  tiles: SHORT_LOOP.tiles.map((t) => (t.type === "startFinish" ? { ...t, rotation: 90 } : t)),
};
const CODE = String(writeCode(OWN, "laps"));
const FP = fingerprintOfCode(CODE);
const home = boxOf(OWN);

const checked = checkTrack(OWN, "laps");
assert.ok(checked.ok);
/** OWN with gates at these places of the race order. */
const gated = (/** @type {number[]} */ places) => withGates(OWN, checked, places);
const layers = (/** @type {number[]} */ ...places) => String(writeLayers(gated(places), "laps"));
/** Gates on the near side of the table only: the far side may be cut. */
const CORNER = layers(4, 8);
const MORE = layers(8);

/** A car that runs straight from point to point, two tenths of a tile a sample. */
const ghost = (/** @type {number[][]} */ points) => {
  const list = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const [[ax, ay], [bx, by]] = [points[i - 1], points[i]];
    const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 0.2);
    for (let k = 1; k <= n; k++) list.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n]);
  }
  const samples = new Int16Array(
    list.flatMap(([x, y]) => [Math.round(x * 100), Math.round(y * 100), 250, 100]),
  );
  return { time: (list.length - 1) * 2, samples };
};
/** Round the near side and back through the middle: past none of the gates at places 12 and 16. */
const SHORT = [
  [3.6, 4.5],
  [7.5, 4.5],
  [7.5, 0.5],
  [5.5, 0.5],
  [3.5, 1.5],
  [2.7, 4.5],
  [3.7, 4.5],
];

/** @typedef {Awaited<ReturnType<typeof start>>} Server */
/** @typedef {{ id: string, token: string }} Who */

/** @param {import("node:test").TestContext} t */
const two = async (t) => {
  const s = await start(t, { judge: undefined, ...OPEN });
  return { s, me: await s.claim("Goofy Taco"), other: await s.claim("Silly Walrus") };
};
/** @param {Server} s @param {Who} who @param {Record<string, unknown>} [extra] */
const publish = (s, who, extra = {}) => {
  s.wait(6000);
  return s.call("PUT", `/tracks/${FP}`, {
    body: { id: who.id, code: CODE, ...extra },
    token: who.token,
  });
};
/** @param {Server} s @param {Who} who @param {unknown} value */
const remove = (s, who, value, fp = FP) => {
  s.wait(6000);
  return s.call("PUT", `/tracks/${fp}/layers`, {
    body: { id: who.id, layers: value },
    token: who.token,
  });
};
/** A run through the shortcut, as the phone sends it; `ms` makes one time differ from another. */
const shortcut = (/** @type {number} */ ms) => {
  const r = ghost(SHORT);
  return {
    track: FP,
    mode: "laps",
    laps: 1,
    time: r.time + (ms % 2),
    ghost: writeSamples(r.samples),
    at: [home.x, home.y],
    table: [OWN.cols, OWN.rows],
  };
};
/** @param {Server} s @param {Who} who @param {ReturnType<typeof shortcut>} sent */
const send = (s, who, sent) => {
  s.wait(6000);
  return s.call("POST", "/runs", { body: { id: who.id, runs: [sent] }, token: who.token });
};
const board = async (/** @type {Server} */ s) => {
  s.wait(15_000);
  return (await s.call("GET", `/boards/${FP}/1`)).body;
};
const stored = (/** @type {Server} */ s) =>
  s.db.prepare("SELECT layers FROM tracks WHERE fingerprint = ?").get(FP)?.layers;

test("a published track's gates are on its board, the list and my tracks", async (t) => {
  const { s, me } = await two(t);
  const answer = await publish(s, me, { layers: CORNER });
  assert.deepEqual([answer.status, answer.body.layers], [201, CORNER]);
  assert.equal((await board(s)).layers, CORNER);
  s.wait(15_000);
  const list = await s.call("GET", "/tracks", { id: me.id, token: me.token });
  assert.equal(list.body.tracks.find((r) => r.code === CODE)?.layers, CORNER);
  const mine = await s.call("GET", `/players/${me.id}/tracks`, { token: me.token });
  assert.equal(mine.body.tracks[0].layers, CORNER);
  const asked = await publish(s, me, { ask: true, layers: "nonsense" });
  assert.deepEqual([asked.status, asked.body.layers], [200, CORNER]);
});

test("the first publish wins: later ones change nothing and are answered the stored", async (t) => {
  const { s, me, other } = await two(t);
  await publish(s, me, { layers: CORNER });
  const second = await publish(s, other, { layers: MORE });
  assert.deepEqual([second.status, second.body.layers], [200, CORNER]);
  assert.equal(stored(s), CORNER);
});

test("layers that do not read are refused and nothing is stored", async (t) => {
  const { s, me } = await two(t);
  for (const bad of ["W1A", "G1A", "O1AB", 5, "x".repeat(98)]) {
    const answer = await publish(s, me, { layers: bad });
    assert.deepEqual([answer.status, answer.body], [400, { error: "bad layers" }], String(bad));
  }
  assert.equal(stored(s), undefined);
  // A built-in track has its default gates and no layers of its own.
  const short = BUILT_IN[0];
  s.wait(6000);
  const built = await s.call("PUT", `/tracks/${short.fingerprint}`, {
    body: { id: me.id, code: short.code, layers: "" },
    token: me.token,
  });
  assert.equal(built.body.layers, "");
});

test("runs are checked against the gates, those stored before the publish too", async (t) => {
  const { s, me, other } = await two(t);
  await send(s, other, shortcut(1));
  await publish(s, me, { layers: CORNER });
  await send(s, me, shortcut(2));
  assert.equal((await board(s)).top.length, 2);
});

test("a run that misses a gate is not on the board", async (t) => {
  const { s, me, other } = await two(t);
  await send(s, other, shortcut(1));
  await publish(s, me);
  await send(s, me, shortcut(2));
  assert.equal((await board(s)).top.length, 0);
});

test("the author removes a gate: entries stay and runs are judged by the gates left", async (t) => {
  const { s, me, other } = await two(t);
  await publish(s, me);
  const honestRun = honest({ track: OWN, mode: "laps" }, 1, 1, 0);
  await send(s, me, {
    ...shortcut(0),
    time: honestRun.time,
    ghost: writeSamples(honestRun.samples),
  });
  await send(s, other, shortcut(2));
  assert.equal((await board(s)).top.length, 1);
  const answer = await remove(s, me, CORNER);
  assert.deepEqual([answer.status, answer.body], [200, { layers: CORNER }]);
  assert.equal((await board(s)).layers, CORNER);
  await send(s, other, shortcut(3));
  assert.equal((await board(s)).top.length, 2);
  const again = await remove(s, me, CORNER);
  assert.deepEqual([again.status, again.body], [200, { layers: CORNER }]);
});

test("a gate is never added back, and only the author may change them", async (t) => {
  const { s, me, other } = await two(t);
  await publish(s, me, { layers: CORNER });
  const added = await remove(s, me, "");
  assert.deepEqual([added.status, added.body], [409, { error: "adds waypoint", layers: CORNER }]);
  // An older game knows no gates: its "W1" alone would bring the default ones back.
  const old = await remove(s, me, "W1g");
  assert.deepEqual([old.status, old.body], [409, { error: "adds waypoint", layers: CORNER }]);
  const theirs = await remove(s, other, MORE);
  assert.deepEqual([theirs.status, theirs.body], [403, { error: "not author" }]);
  const bad = await remove(s, me, "W1A");
  assert.deepEqual([bad.status, bad.body], [400, { error: "bad layers" }]);
  assert.equal(stored(s), CORNER);
  for (const fp of [BUILT_IN[0].fingerprint, "A".repeat(43), "nonsense"]) {
    const none = await remove(s, me, "", fp);
    assert.deepEqual([none.status, none.body], [404, { error: "no track" }], fp);
  }
  const who = await remove(s, { id: newId(), token: me.token }, MORE);
  assert.equal(who.status, 404);
  s.wait(6000);
  const extra = await s.call("PUT", `/tracks/${FP}/layers`, {
    body: { id: me.id, layers: MORE, code: CODE },
    token: me.token,
  });
  assert.equal(extra.status, 400);
  s.wait(6000);
  assert.equal((await s.call("GET", `/tracks/${FP}/layers`)).status, 405);
});

test("a track published with the old W1 reads as the default gates", async (t) => {
  const { s, me, other } = await two(t);
  assert.equal((await publish(s, me, { layers: "W1g" })).body.layers, "W1g");
  await send(s, other, shortcut(1));
  assert.equal((await board(s)).top.length, 0);
  const cleared = await remove(s, me, "");
  assert.deepEqual([cleared.status, cleared.body], [200, { layers: "" }]);
  assert.equal((await remove(s, me, CORNER)).status, 200);
});

test("removals share the publish limit; a call that changes nothing does not count", async (t) => {
  const s = await start(t, { judge: undefined, limits: { ...OPEN.limits, publishesPerHour: 2 } });
  const me = await s.claim("Goofy Taco");
  await publish(s, me);
  for (let i = 0; i < 3; i++) assert.equal((await remove(s, me, "")).status, 200);
  assert.equal((await remove(s, me, CORNER)).status, 200);
  assert.equal((await remove(s, me, MORE)).status, 429);
});

test("a format 9 database gains empty layers and loses nothing", (t) => {
  const file = `${process.env.TMPDIR ?? "/tmp"}/racers-f10-${process.pid}-${Date.now()}.sqlite`;
  t.after(() => rmSync(file, { force: true }));
  openDatabase(file).close();
  const { DatabaseSync } = /** @type {typeof import("node:sqlite")} */ (
    globalThis.process.getBuiltinModule("node:sqlite")
  );
  const old = new DatabaseSync(file);
  old.exec("ALTER TABLE tracks DROP COLUMN layers");
  old.exec(
    "INSERT INTO tracks (fingerprint, code, mode, published, seen) VALUES ('f', 'c', 'laps', 1, 1)",
  );
  old.exec("UPDATE meta SET value = '9' WHERE key = 'version'");
  old.close();
  const db = openDatabase(file);
  const row = db.prepare("SELECT code, layers FROM tracks WHERE fingerprint = 'f'").get();
  assert.deepEqual({ ...row }, { code: "c", layers: "" });
  assert.equal(db.prepare("SELECT value FROM meta WHERE key = 'version'").get()?.value, "11");
  db.close();
});
