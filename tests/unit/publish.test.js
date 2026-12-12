// The game's address lives in public/CNAME, so every `make publish` keeps it (spec 02-06).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

const root = new URL("../..", import.meta.url).pathname;
const DOMAIN = "tabletop-racers.marcberthelette.com";

test("a build puts the custom domain in dist/CNAME", () => {
  const build = spawnSync("node", ["scripts/build.mjs"], { cwd: root, encoding: "utf8" });
  assert.equal(build.status, 0, build.stderr);
  assert.equal(readFileSync(join(root, "dist/CNAME"), "utf8").trim(), DOMAIN);
});

test("make publish stops before anything else when public/CNAME is missing", () => {
  // A copy of the script in an empty folder: no public/, no git, nothing to push.
  const dir = mkdtempSync(join(tmpdir(), "publish-"));
  try {
    mkdirSync(join(dir, "scripts"));
    copyFileSync(join(root, "scripts/publish.sh"), join(dir, "scripts/publish.sh"));
    const run = spawnSync("bash", [join(dir, "scripts/publish.sh")], { encoding: "utf8" });
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /public\/CNAME/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
