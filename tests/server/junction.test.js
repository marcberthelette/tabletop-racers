// Spec 32-10: the server takes a split road, a `T6` code.
import assert from "node:assert/strict";
import test from "node:test";
import { fingerprintOfCode } from "../../server/boards.js";
import { writeCode } from "../../src/game/code.js";
import { SPLIT_LAP } from "../junctions.js";
import { start } from "./helpers.js";

const CODE = String(writeCode(SPLIT_LAP, "laps"));
const FP = fingerprintOfCode(CODE);

/** @param {import("node:test").TestContext} t */
const real = (t) =>
  start(t, {
    judge: undefined,
    flagLog: { add() {}, forget() {}, prune() {} },
    limits: { ipCalls: 100_000, ipNew: 1000, newPerDay: 1000 },
  });

test("publish: a T6 track is listed", async (t) => {
  assert.ok(CODE.startsWith("T6"));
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
