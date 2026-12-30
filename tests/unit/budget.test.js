// The download limits (spec 37-02): the site without its themes, and each theme on its own.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { LIMITS_KB, budget } from "../../scripts/budget.mjs";

/** A built site of files of random bytes, which gzip cannot shrink. */
function site(
  /** @type {import("node:test").TestContext} */ t,
  /** @type {[string, number][]} */ files,
) {
  const dir = mkdtempSync(join(tmpdir(), "budget-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const [path, kb] of files) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), randomBytes(kb * 1024));
  }
  return budget(dir);
}

test("a theme is not counted in the site; today's car and table are", (t) => {
  const got = site(t, [
    ["src/assets/cars/toy/body.svg", 3],
    ["src/assets/worlds/breakfast/floor.svg", 4],
    ["src/assets/cars/pixel/body.svg", 5],
    ["src/assets/worlds/pixel/floor.svg", 50],
  ]);
  assert.equal(got.site, 7);
  assert.equal(got.themes, 2);
  assert.deepEqual(got.over, []);
});

test("each theme has its own limit, and the rest of the site its own", (t) => {
  const got = site(t, [
    ["src/main.js", LIMITS_KB.site + 1],
    ["src/assets/cars/pixel/body.svg", LIMITS_KB.cars + 1],
    ["src/assets/worlds/pixel/floor.svg", LIMITS_KB.worlds + 1],
  ]);
  assert.deepEqual(got.over.map((line) => line.split(":")[0]).sort(), [
    "cars/pixel",
    "site",
    "worlds/pixel",
  ]);
});
