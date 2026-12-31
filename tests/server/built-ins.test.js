// A built-in track with objects is known by its id (spec 40-01), tried with a track list of the
// tests' own.
import assert from "node:assert/strict";
import test from "node:test";
import { builtInsOf, fingerprintOfCode } from "../../server/boards.js";
import { openDatabase } from "../../server/db.js";
import { boxOf, writeCode } from "../../src/game/code.js";
import { writeSamples } from "../../src/game/ghost.js";
import { surfacesOf, trackId } from "../../src/game/layers.js";
import { SHORT_LOOP } from "../../src/game/tracks.js";
import { honest } from "../honest.js";
import { start } from "./helpers.js";

const OPEN = { limits: { ipCalls: 100_000, ipNew: 1000, newPerDay: 1000 } };
const MUG = { ...SHORT_LOOP, spots: [{ type: /** @type {const} */ ("mug"), x: 1, y: 1 }] };
const BUILT = [
  { id: "mug-loop", name: "Mug loop", mode: /** @type {const} */ ("laps"), track: MUG },
];
const CODE = String(writeCode(MUG, "laps"));
const ID = String(trackId(MUG, "laps"));
const SURFACES = surfacesOf(ID);
const FP = fingerprintOfCode(ID);
const PLAIN_FP = fingerprintOfCode(CODE);
const home = boxOf(MUG);

/** @typedef {Awaited<ReturnType<typeof start>>} Server */

test("a built-in with objects is named by its id, apart from its road alone", () => {
  const [built] = builtInsOf(BUILT);
  assert.equal(built.code, ID);
  assert.equal(built.fingerprint, FP);
  assert.notEqual(FP, PLAIN_FP);
  const [plain] = builtInsOf([{ ...BUILT[0], track: SHORT_LOOP }]);
  assert.equal(plain.fingerprint, PLAIN_FP);
});

test("board: a run on a built-in's id is checked and listed as built in", async (t) => {
  const s = await start(t, { judge: undefined, tracks: BUILT, ...OPEN });
  const me = await s.claim("Goofy Taco");
  const r = honest({ track: MUG, mode: "laps" }, 1, 1, 0);
  const run = (/** @type {number} */ time) => ({
    track: FP,
    mode: "laps",
    laps: 1,
    time,
    ghost: writeSamples(r.samples),
    at: [home.x, home.y],
    table: [MUG.cols, MUG.rows],
  });
  // A time its ghost does not fit is checked and kept off.
  for (const [time, rows] of /** @type {const} */ ([
    [r.time + 500, 0],
    [r.time, 1],
  ])) {
    s.wait(15_000);
    await s.call("POST", "/runs", { body: { id: me.id, runs: [run(time)] }, token: me.token });
    s.wait(15_000);
    const board = (await s.call("GET", `/boards/${FP}/1`)).body;
    assert.equal(board.top.length, rows);
    assert.equal(board.builtIn, true);
    assert.equal(board.name, null);
    assert.equal(board.author, null);
  }
  const listed = (await s.call("GET", "/tracks?surfaces=1", { id: me.id, token: me.token })).body;
  assert.equal(listed.tracks.length, 1);
  assert.equal(listed.tracks[0].code, CODE);
  assert.equal(listed.tracks[0].surfaces, SURFACES);
  assert.equal(listed.tracks[0].builtIn, true);
});

test("same road: a player's track without the objects is the player's own", async (t) => {
  const s = await start(t, { tracks: BUILT, ...OPEN });
  const me = await s.claim("Goofy Taco");
  const published = await s.call("PUT", `/tracks/${PLAIN_FP}`, {
    body: { id: me.id, code: CODE },
    token: me.token,
  });
  assert.equal(published.status, 201);
  assert.equal(published.body.builtIn, false);
  assert.equal(published.body.yours, true);
});

test("a track published before the server knew it as built in loses author, name and gates", async (t) => {
  const db = openDatabase(":memory:");
  const before = await start(t, { db, tracks: [], ...OPEN });
  const me = await before.claim("Goofy Taco");
  const published = await before.call("PUT", `/tracks/${FP}`, {
    body: { id: me.id, code: CODE, surfaces: SURFACES },
    token: me.token,
  });
  assert.equal(published.status, 201);
  db.prepare("UPDATE tracks SET layers = 'G1g' WHERE fingerprint = ?").run(FP);

  for (let starts = 0; starts < 2; starts++) await start(t, { db, tracks: BUILT, ...OPEN });
  const row = db.prepare("SELECT author, named, layers FROM tracks WHERE fingerprint = ?").get(FP);
  assert.deepEqual({ ...row }, { author: null, named: null, layers: "" });
  assert.equal(db.prepare("SELECT count(*) AS n FROM names").get()?.n, 0);
});

test("freeing a name keeps it for its other versions", async (t) => {
  const db = openDatabase(":memory:");
  const before = await start(t, { db, tracks: [], ...OPEN });
  const me = await before.claim("Goofy Taco");
  // Another version of one name: the same surfaces on the road raced the other way round.
  const other = {
    ...MUG,
    tiles: MUG.tiles.map((t) => (t.type === "startFinish" ? { ...t, rotation: 90 } : t)),
  };
  const otherCode = String(writeCode(other, "laps"));
  const otherFp = fingerprintOfCode(String(trackId(other, "laps")));
  const first = await before.call("PUT", `/tracks/${otherFp}`, {
    body: { id: me.id, code: otherCode, surfaces: surfacesOf(String(trackId(other, "laps"))) },
    token: me.token,
  });
  assert.equal(first.status, 201, JSON.stringify(first.body));
  before.wait(6000);
  const second = await before.call("PUT", `/tracks/${FP}`, {
    body: { id: me.id, code: CODE, surfaces: SURFACES, of: otherFp },
    token: me.token,
  });
  assert.equal(second.status, 201, JSON.stringify(second.body));

  await start(t, { db, tracks: BUILT, ...OPEN });
  const current = db
    .prepare("SELECT t.fingerprint FROM names n JOIN tracks t ON t.id = n.current")
    .all()
    .map((r) => r.fingerprint);
  assert.deepEqual(current, [otherFp]);
});
