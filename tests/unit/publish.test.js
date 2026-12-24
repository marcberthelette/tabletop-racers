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
  const publish = (/** @type {string[]} */ ...args) =>
    spawnSync("bash", [join(work, "scripts/publish.sh"), ...args], {
      cwd: work,
      env,
      encoding: "utf8",
    });
  return { dir, work, git, publish };
}

/** @param {(p: ReturnType<typeof project>) => void} arrange @param {RegExp} message @param {string[]} args */
function stopsBeforeBuilding(arrange, message, ...args) {
  const p = project();
  try {
    arrange(p);
    const run = p.publish(...args);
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

/** A stand-in build that writes `dist/index.html` with the given text. @param {string} work @param {string} text */
function fakeBuild(work, text) {
  writeFileSync(
    join(work, "scripts/build.mjs"),
    `import { mkdirSync, writeFileSync } from "node:fs";\n` +
      `mkdirSync("dist", { recursive: true });\nwriteFileSync("dist/index.html", ${JSON.stringify(text)});\n`,
  );
}

test("make publish says nothing new only when the build has not changed", () => {
  const p = project();
  try {
    fakeBuild(p.work, "same");
    p.git(p.work, "add", "-A");
    p.git(p.work, "commit", "-q", "-m", "build");
    p.git(p.work, "push", "-q");
    const first = p.publish();
    assert.equal(first.status, 0, first.stderr);
    assert.match(first.stdout, /published/);
    const again = p.publish();
    assert.equal(again.status, 0, again.stderr);
    assert.match(again.stdout, /nothing new to publish/);
  } finally {
    rmSync(p.dir, { recursive: true, force: true });
  }
});

test("make publish fails, and does not say nothing new, when the site commit fails", () => {
  const p = project();
  try {
    fakeBuild(p.work, "new");
    p.git(p.work, "add", "-A");
    p.git(p.work, "commit", "-q", "-m", "build");
    p.git(p.work, "push", "-q");
    // A hook that refuses every commit stands in for any reason git cannot commit.
    writeFileSync(join(p.work, ".git/hooks/pre-commit"), "#!/bin/sh\nexit 1\n", { mode: 0o755 });
    const run = p.publish();
    assert.notEqual(run.status, 0, run.stdout);
    assert.doesNotMatch(run.stdout, /nothing new to publish/);
  } finally {
    rmSync(p.dir, { recursive: true, force: true });
  }
});

/** Tag the clone's commit `v1` with a stand-in build, then let `main` move past it. */
function released(/** @type {ReturnType<typeof project>} */ { dir, work, git }) {
  fakeBuild(work, "v1");
  git(work, "add", "-A");
  git(work, "commit", "-q", "-m", "build");
  git(work, "tag", "v1");
  git(work, "push", "-q", "origin", "main", "v1");
  git(dir, "clone", "-q", "origin.git", "other");
  writeFileSync(join(dir, "other/src/main.js"), "// newer");
  git(join(dir, "other"), "commit", "-q", "-am", "newer");
  git(join(dir, "other"), "push", "-q", "origin", "main");
  git(work, "checkout", "-q", "--detach", "v1");
}

test("publishing a tag works when main has moved past it", () => {
  const p = project();
  try {
    released(p);
    const run = p.publish("v1");
    assert.equal(run.status, 0, run.stderr);
    assert.match(run.stdout, /published/);
  } finally {
    rmSync(p.dir, { recursive: true, force: true });
  }
});

test("publishing a tag stops when the clone is not at that tag", () => {
  stopsBeforeBuilding(
    (p) => {
      released(p);
      p.git(p.work, "checkout", "-q", "--detach", "v1~1");
    },
    /not at v1/,
    "v1",
  );
});

test("publishing a tag stops when its commit is not on main", () => {
  stopsBeforeBuilding(
    ({ work, git }) => {
      git(work, "checkout", "-q", "-b", "side");
      git(work, "commit", "-q", "--allow-empty", "-m", "side");
      git(work, "tag", "v2");
    },
    /not on main/,
    "v2",
  );
});
