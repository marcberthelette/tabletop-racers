// The owner's check of the box's release setup (spec 00-01). Every outside command but `git` is a
// stand-in, and so is the `git push --dry-run`.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

const script = new URL("../../scripts/release-check.sh", import.meta.url).pathname;
const SECRET = "do-not-print-me";

/** A home with a release clone and stand-ins, all set up right. */
function box() {
  const home = mkdtempSync(join(tmpdir(), "release-check-"));
  const bin = join(home, "bin");
  const clone = join(home, "tabletop-racers-release");
  mkdirSync(bin);
  const fake = (/** @type {string} */ name, /** @type {string} */ body) => {
    writeFileSync(join(bin, name), `#!/usr/bin/env bash\n${body}\n`);
    chmodSync(join(bin, name), 0o755);
  };
  const realGit = spawnSync("bash", ["-c", "command -v git"], { encoding: "utf8" }).stdout.trim();
  fake("git", `case " $* " in *" push "*) exit 0 ;; esac\nexec ${realGit} "$@"`);
  fake("id", `case "$1" in -un) echo owner ;; *) echo "owner docker" ;; esac`);
  fake("docker", "exit 0");
  fake("node", "echo v24.1.0");
  fake("make", "exit 0");
  fake("npm", "exit 0");
  fake("flock", "exit 0");
  fake(
    "curl",
    `case "$*" in *rulesets*) echo '[{"target": "tag", "enforcement": "active"}]' ;; esac`,
  );
  fake(
    "crontab",
    `echo "PATH=${bin}:/usr/bin:/bin"\necho "17 * * * * cd ~/tabletop-racers-release && bash scripts/release.sh"`,
  );
  // The stand-in for `node` cannot read JSON: the script reads it with grep.
  const git = (/** @type {string[]} */ ...args) => spawnSync(realGit, args, { cwd: clone });
  spawnSync(realGit, ["init", "-q", "-b", "main", clone]);
  git("remote", "add", "origin", "git@github.com:marcberthelette/tabletop-racers.git");
  git("config", "user.name", "release");
  git("config", "user.email", "release@example.com");
  mkdirSync(join(clone, "scripts"));
  writeFileSync(join(clone, "scripts/release.sh"), "");
  writeFileSync(join(clone, ".gitignore"), ".env\n");
  git("add", "-A");
  git("commit", "-q", "-m", "start");
  writeFileSync(join(clone, ".env"), `SERVER_UID=1\nSERVER_GID=1\nTUNNEL_TOKEN=${SECRET}\n`, {
    mode: 0o600,
  });
  mkdirSync(join(home, "tabletop-racers-data"), { mode: 0o700 });
  const run = () =>
    spawnSync("bash", [script], {
      cwd: home,
      env: { HOME: home, PATH: `${bin}:${process.env.PATH}` },
      encoding: "utf8",
    });
  return { home, clone, fake, run };
}

/** @param {string} name @param {(b: ReturnType<typeof box>) => void} body */
function boxTest(name, body) {
  test(name, () => {
    const b = box();
    try {
      body(b);
    } finally {
      rmSync(b.home, { recursive: true, force: true });
    }
  });
}

boxTest("a box set up right passes, and no secret is printed", (b) => {
  const run = b.run();
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.doesNotMatch(run.stdout, /FAIL/);
  assert.doesNotMatch(run.stdout + run.stderr, new RegExp(SECRET));
});

boxTest("every problem is named, not only the first", (b) => {
  b.fake("node", "echo v22.0.0");
  b.fake("crontab", "exit 1");
  b.fake("curl", `case "$*" in *rulesets*) echo '[]' ;; esac`);
  chmodSync(join(b.clone, ".env"), 0o644);
  const run = b.run();
  assert.equal(run.status, 1, run.stdout);
  for (const problem of [/FAIL.*Node 24/, /FAIL.*cron/, /FAIL.*\.env.*600/, /FAIL.*tag rule/]) {
    assert.match(run.stdout, problem);
  }
});

boxTest("a missing release clone is named", (b) => {
  rmSync(b.clone, { recursive: true });
  const run = b.run();
  assert.equal(run.status, 1);
  assert.match(run.stdout, /FAIL.*release clone/);
});
