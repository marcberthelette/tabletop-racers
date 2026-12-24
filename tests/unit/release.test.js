// The box's hourly release job (spec 00-01), against a throwaway `origin`. `curl`, `make` and `npm`
// are stand-ins, and `scripts/publish.sh` only writes down that it ran: no Docker, no GitHub.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import {
  chmodSync,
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

const FAKES = {
  // The latest release as GitHub answers it: the tag in $FAKE/tag, or 404 with none.
  curl: `out=/dev/stdout
while [ $# -gt 0 ]; do [ "$1" = -o ] && out=$2; shift; done
[ -f "$FAKE/down" ] && exit 6
if [ -f "$FAKE/tag" ]; then printf '{"tag_name": "%s"}' "$(cat "$FAKE/tag")" >"$out"; printf 200
else printf '{"message": "Not Found"}' >"$out"; printf 404; fi`,
  make: `echo "make $*" >>"$FAKE/calls"
[ ! -f "$FAKE/slow" ] || sleep 2
[ ! -f "$FAKE/make-fails" ]`,
  npm: `echo "npm $*" >>"$FAKE/calls"`,
};

/** A bare `origin` with one commit on `main`, the release clone, and the stand-ins. */
function box() {
  const dir = mkdtempSync(join(tmpdir(), "release-"));
  const fake = join(dir, "fake");
  const log = join(dir, "release.log");
  mkdirSync(fake);
  for (const [name, body] of Object.entries(FAKES)) {
    writeFileSync(join(fake, name), `#!/usr/bin/env bash\n${body}\n`);
    chmodSync(join(fake, name), 0o755);
  }
  const env = {
    ...process.env,
    PATH: `${fake}:${process.env.PATH}`,
    FAKE: fake,
    RELEASE_LOG: log,
    GIT_AUTHOR_NAME: "test",
    GIT_AUTHOR_EMAIL: "test@example.com",
    GIT_COMMITTER_NAME: "test",
    GIT_COMMITTER_EMAIL: "test@example.com",
  };
  /** @param {string} cwd @param {...string} args */
  const git = (cwd, ...args) => {
    const run = spawnSync("git", args, { cwd, env, encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    return run.stdout.trim();
  };
  const dev = join(dir, "dev");
  const work = join(dir, "work");
  git(dir, "init", "-q", "--bare", "-b", "main", "origin.git");
  git(dir, "clone", "-q", "origin.git", "dev");
  git(dev, "checkout", "-q", "-b", "main");
  mkdirSync(join(dev, "scripts"));
  copyFileSync(join(root, "scripts/release.sh"), join(dev, "scripts/release.sh"));
  writeFileSync(join(dev, "scripts/publish.sh"), `echo "publish $*" >>"$FAKE/calls"\n`);
  writeFileSync(join(dev, "file"), "0");
  git(dev, "add", "-A");
  git(dev, "commit", "-q", "-m", "start");
  git(dev, "push", "-q", "-u", "origin", "main");
  git(dir, "clone", "-q", "origin.git", "work");

  /** A new commit on `main`, tagged and released. @param {string} tag */
  const release = (tag) => {
    writeFileSync(join(dev, "file"), tag);
    git(dev, "commit", "-q", "-am", tag);
    git(dev, "tag", tag);
    git(dev, "push", "-q", "origin", "main", tag);
    writeFileSync(join(fake, "tag"), tag);
  };
  const args = ["scripts/release.sh"];
  const run = () => spawnSync("bash", args, { cwd: work, env, encoding: "utf8" });
  const start = () => spawn("bash", args, { cwd: work, env });
  const read = (/** @type {string} */ path) => (existsSync(path) ? readFileSync(path, "utf8") : "");
  return {
    dir,
    dev,
    work,
    git,
    release,
    run,
    start,
    set: (/** @type {string} */ flag, value = "") => writeFileSync(join(fake, flag), value),
    unset: (/** @type {string} */ flag) => rmSync(join(fake, flag)),
    calls: () => read(join(fake, "calls")).split("\n").filter(Boolean),
    log: () => read(log),
  };
}

/** @param {string} name @param {(b: ReturnType<typeof box>) => void | Promise<void>} body */
function boxTest(name, body) {
  test(name, async () => {
    const b = box();
    try {
      await body(b);
    } finally {
      rmSync(b.dir, { recursive: true, force: true });
    }
  });
}

const DEPLOY = ["npm ci --ignore-scripts", "make server", "publish v1"];

boxTest("a new release updates the server, then publishes the game, from its tag", (b) => {
  b.release("v1");
  // `main` moves on after the release: the tag is what is deployed.
  writeFileSync(join(b.dev, "file"), "later");
  b.git(b.dev, "commit", "-q", "-am", "later");
  b.git(b.dev, "push", "-q");
  const run = b.run();
  assert.equal(run.status, 0, b.log());
  assert.deepEqual(b.calls(), DEPLOY);
  assert.equal(b.git(b.work, "rev-parse", "HEAD"), b.git(b.dev, "rev-parse", "v1"));
  assert.match(b.log(), /released v1/);
});

boxTest("a release already deployed is left alone, and says nothing", (b) => {
  b.release("v1");
  b.run();
  const log = b.log();
  assert.equal(b.run().status, 0);
  assert.deepEqual(b.calls(), DEPLOY);
  assert.equal(b.log(), log);
});

boxTest("with no release at all it does nothing and says nothing", (b) => {
  assert.equal(b.run().status, 0, b.log());
  assert.deepEqual(b.calls(), []);
  assert.equal(b.log(), "");
});

boxTest("a GitHub that does not answer is logged and nothing runs", (b) => {
  b.release("v1");
  b.set("down");
  assert.notEqual(b.run().status, 0);
  assert.deepEqual(b.calls(), []);
  assert.match(b.log(), /could not read the latest release/);
});

boxTest("a failing make server publishes nothing, is logged and is tried again", (b) => {
  b.release("v1");
  b.set("make-fails");
  assert.notEqual(b.run().status, 0);
  assert.deepEqual(b.calls(), ["npm ci --ignore-scripts", "make server"]);
  assert.match(b.log(), /v1 failed/);
  b.unset("make-fails");
  assert.equal(b.run().status, 0, b.log());
  assert.deepEqual(b.calls().slice(2), DEPLOY);
});

boxTest("a tag that is not on main is refused and logged", (b) => {
  b.git(b.dev, "checkout", "-q", "-b", "side");
  writeFileSync(join(b.dev, "file"), "side");
  b.git(b.dev, "commit", "-q", "-am", "side");
  b.git(b.dev, "tag", "v9");
  b.git(b.dev, "push", "-q", "origin", "v9");
  b.set("tag", "v9");
  assert.notEqual(b.run().status, 0);
  assert.deepEqual(b.calls(), []);
  assert.match(b.log(), /v9 is not on main/);
});

boxTest("an older release than the one deployed is refused", (b) => {
  b.release("v1");
  b.release("v2");
  b.run();
  b.set("tag", "v1");
  assert.notEqual(b.run().status, 0);
  assert.equal(b.calls().length, 3);
  assert.match(b.log(), /v1 is older/);
});

boxTest("a tag name that does not start with v, or holds odd characters, is refused", (b) => {
  for (const tag of ["latest", "v1;rm", "-v1", "v1:refs/heads/x"]) {
    b.set("tag", tag);
    assert.notEqual(b.run().status, 0, tag);
  }
  assert.deepEqual(b.calls(), []);
  assert.match(b.log(), /not a release tag/);
});

boxTest("a clone with local changes is left as it is", (b) => {
  b.release("v1");
  writeFileSync(join(b.work, "file"), "mine");
  assert.notEqual(b.run().status, 0);
  assert.deepEqual(b.calls(), []);
  assert.equal(readFileSync(join(b.work, "file"), "utf8"), "mine");
  assert.match(b.log(), /local changes/);
});

boxTest("two runs never overlap", async (b) => {
  b.release("v1");
  b.set("slow");
  const first = b.start();
  const done = new Promise((resolve) => first.on("close", resolve));
  while (!b.calls().includes("make server")) await new Promise((r) => setTimeout(r, 50));
  assert.equal(b.run().status, 0, b.log());
  assert.equal(await done, 0, b.log());
  assert.deepEqual(b.calls(), DEPLOY);
});
