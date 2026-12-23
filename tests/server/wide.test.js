// Spec 22-03: the server takes a track with wide pieces, a `T2` code, and judges its runs.
import assert from "node:assert/strict";
import test from "node:test";
import { fingerprintOfCode } from "../../server/boards.js";
import { boxOf, writeCode } from "../../src/game/code.js";
import { FIELDS, writeSamples } from "../../src/game/ghost.js";
import { recorded } from "../recorded.js";
import { WIDE_LAP } from "../wide.js";
import { start } from "./helpers.js";

const TRACK = { ...WIDE_LAP, cols: 12 };
const CODE = String(writeCode(TRACK, "laps"));
const FP = fingerprintOfCode(CODE);
const home = boxOf(TRACK);

/** @param {import("node:test").TestContext} t */
const real = (t) =>
  start(t, {
    judge: undefined,
    flagLog: { add() {}, forget() {}, prune() {} },
    limits: { ipCalls: 100_000, ipNew: 1000, newPerDay: 1000 },
  });

test("publish and judge: a T2 track is listed, a good run is on its board and a cut one is not", async (t) => {
  assert.ok(CODE.startsWith("T2"));
  const s = await real(t);
  const good = await s.claim("Goofy Taco");
  const cheat = await s.claim("Wacky Narwhal");
  const published = await s.call("PUT", `/tracks/${FP}`, {
    body: { id: good.id, code: CODE },
    token: good.token,
  });
  assert.equal(published.status, 201);
  const found = await s.call("GET", "/tracks", { id: good.id, token: good.token });
  assert.ok(JSON.stringify(found.body).includes(CODE), JSON.stringify(found.body));

  const run = recorded(TRACK, "laps", 1);
  const cut = run.samples.slice();
  // Half way round, the car is somewhere else.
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
