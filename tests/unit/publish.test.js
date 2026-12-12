// The game's address lives in public/CNAME, so every `make publish` keeps it (spec 02-06).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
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

/**
 * A throwaway copy of the project: a bare `origin`, and a clone on `main` holding the publish
 * script and the domain file, pushed. Returns the clone and a way to run git in it.
 */
function project() {
  const dir = mkdtempSync(join(tmpdir(), "publish-"));
  const env = {
    ...process.env,
    GIT_AUTHOR_NAME: "test",
    GIT_AUTHOR_EMAIL: "test@example.com",
    GIT_COMMITTER_NAME: "test",
    GIT_COMMITTER_EMAIL: "test@example.com",
  };
  const git = (cwd, ...args) => {
    const run = spawnSync("git", args, { cwd, env, encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
  };
  const work = join(dir, "work");
  git(dir, "init", "-q", "--bare", "-b", "main", "origin.git");
  git(dir, "clone", "-q", "origin.git", "work");
  git(work, "checkout", "-q", "-b", "main");
  mkdirSync(join(work, "scripts"));
  mkdirSync(join(work, "public"));
  mkdirSync(join(work, "src"));
  copyFileSync(join(root, "scripts/publish.sh"), join(work, "scripts/publish.sh"));
  writeFileSync(join(work, "public/CNAME"), `${DOMAIN}\n`);
  writeFileSync(join(work, "src/main.js"), "");
  git(work, "add", "-A");
  git(work, "commit", "-q", "-m", "start");
  git(work, "push", "-q", "-u", "origin", "main");
  const publish = () =>
    spawnSync("bash", [join(work, "scripts/publish.sh")], { cwd: work, env, encoding: "utf8" });
  return { dir, work, git, publish };
}

/** @param {(p: ReturnType<typeof project>) => void} arrange @param {RegExp} message */
function stopsBeforeBuilding(arrange, message) {
  const p = project();
  try {
    arrange(p);
    const run = p.publish();
    assert.notEqual(run.status, 0, run.stdout);
    assert.match(run.stderr, message);
    assert.ok(!existsSync(join(p.work, "dist")), "it built anyway");
  } finally {
    rmSync(p.dir, { recursive: true, force: true });
  }
}

test("make publish stops on a branch other than main", () => {
  stopsBeforeBuilding(
    ({ work, git }) => git(work, "checkout", "-q", "-b", "feature"),
    /publish from main/,
  );
});

test("make publish stops when main is behind origin/main", () => {
  stopsBeforeBuilding(({ dir, git }) => {
    git(dir, "clone", "-q", "origin.git", "other");
    writeFileSync(join(dir, "other/src/main.js"), "// newer");
    git(join(dir, "other"), "commit", "-q", "-am", "newer");
    git(join(dir, "other"), "push", "-q", "origin", "main");
  }, /level with origin\/main/);
});

test("make publish stops when main is ahead of origin/main", () => {
  stopsBeforeBuilding(({ work, git }) => {
    writeFileSync(join(work, "src/main.js"), "// not pushed");
    git(work, "commit", "-q", "-am", "local");
  }, /level with origin\/main/);
});

test("make publish stops when src/ or public/ has untracked files", () => {
  stopsBeforeBuilding(({ work }) => writeFileSync(join(work, "src/stray.js"), ""), /untracked/);
});
