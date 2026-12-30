// Gate: the owner's box runs CI only for this repository's own branches, and a risky change waits
// for the owner before its code runs there (spec 11-04). Reads `.github/workflows/` as text.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const root = new URL("../..", import.meta.url).pathname;
const dir = join(root, ".github/workflows");
const BOX = "tabletop-lab";
const SAME_REPO =
  "github.event_name != 'pull_request' || github.event.pull_request.head.repo.full_name == github.repository";

/**
 * The jobs of a workflow written as this repository writes them: two-space job names under
 * `jobs:`, four-space keys. Each job keeps its own text, to search.
 * @param {string} text
 */
function jobs(text) {
  const start = text.search(/^jobs:\s*$/m);
  if (start < 0) return [];
  /** @type {{ name: string, text: string }[]} */
  const found = [];
  for (const line of text.slice(start).split("\n").slice(1)) {
    const name = /^ {2}([\w-]+):\s*$/.exec(line);
    if (/^\s*$/.test(line) || /^ {2}#/.test(line)) continue;
    if (name) found.push({ name: name[1], text: "" });
    else if (/^\S/.test(line)) break;
    else if (found.length) found[found.length - 1].text += `${line}\n`;
  }
  return found;
}
/** A job's four-space key, on one line. @param {string} job @param {string} key */
const key = (job, key) => new RegExp(`^ {4}${key}:\\s*(.*)$`, "m").exec(job)?.[1].trim();
/** A job's `permissions:` block. @param {string} job */
const permissions = (job) => /^ {4}permissions:\s*\n((?: {6}.*\n)*)/m.exec(job)?.[1].trim();

const workflows = readdirSync(dir)
  .filter((f) => /\.ya?ml$/.test(f))
  .map((f) => ({ file: f, text: readFileSync(join(dir, f), "utf8") }));
const check = /** @type {{ file: string, text: string }} */ (
  workflows.find((w) => w.file === "check.yml")
);
const boxJobs = jobs(check.text).filter((j) => key(j.text, "runs-on")?.includes(BOX));

test("the reader finds jobs and keys as written", () => {
  const sample =
    "on: push\njobs:\n  a:\n    runs-on: x\n    if: y\n  b:\n    runs-on: z\nother: 1\n";
  assert.deepEqual(
    jobs(sample).map((j) => [j.name, key(j.text, "runs-on"), key(j.text, "if")]),
    [
      ["a", "x", "y"],
      ["b", "z", undefined],
    ],
  );
});

test("a fork never reaches the box: every box job has the same-repository condition", () => {
  assert.ok(boxJobs.length >= 2, "check.yml has the box jobs");
  for (const job of boxJobs) {
    assert.ok(key(job.text, "if")?.includes(`(${SAME_REPO})`), `${job.name}: same-repository`);
    assert.equal(permissions(job.text), "contents: read", `${job.name}: permissions`);
    assert.equal(key(job.text, "timeout-minutes"), "45", `${job.name}: timeout`);
    assert.deepEqual(key(job.text, "runs-on"), `[self-hosted, linux, ${BOX}]`);
  }
});

test("only check.yml uses the box, never with pull_request_target, a schedule or a manual run", () => {
  for (const { file, text } of workflows) {
    const usesBox = text.includes(BOX);
    if (file !== "check.yml") assert.ok(!usesBox, `${file} must not use ${BOX}`);
    if (usesBox) {
      for (const trigger of ["pull_request_target", "workflow_dispatch", "schedule"]) {
        assert.ok(!new RegExp(`^\\s*${trigger}:`, "m").test(text), `${file}: ${trigger}`);
      }
    }
  }
});

test("a risky change waits: one box job has the lab environment, the other a path check", () => {
  const waiting = boxJobs.filter((j) => key(j.text, "environment") === "lab");
  const fast = boxJobs.filter((j) => key(j.text, "environment") === undefined);
  assert.equal(waiting.length, 1);
  assert.equal(fast.length, 1);
  assert.ok(key(waiting[0].text, "if")?.includes("needs.scope.outputs.risky == 'true'"));
  assert.ok(key(fast[0].text, "if")?.includes("needs.scope.outputs.risky == 'false'"));
  // The rest of the two jobs is the same.
  const steps = (/** @type {string} */ t) => t.slice(t.indexOf("    steps:"));
  assert.equal(steps(waiting[0].text), steps(fast[0].text));
});

test("check is hosted, needs no approval, always posts, and a newer push replaces a pull request's run", () => {
  const job = /** @type {{ text: string }} */ (jobs(check.text).find((j) => j.name === "check"));
  assert.equal(key(job.text, "runs-on"), "ubuntu-latest");
  assert.equal(key(job.text, "environment"), undefined);
  assert.equal(key(job.text, "if"), "${{ !cancelled() }}");
  assert.match(
    check.text,
    /^concurrency:\n {2}group: check-\$\{\{ github\.event\.pull_request\.number \|\| github\.sha \}\}\n {2}cancel-in-progress: \$\{\{ github\.event_name == 'pull_request' \}\}$/m,
  );
});

/** Run the check job's script with the given results. @param {Record<string, string>} env */
function verdict(env) {
  const job = /** @type {{ text: string }} */ (jobs(check.text).find((j) => j.name === "check"));
  const script = /run: \|\n((?: {10}.*\n?)+)/.exec(job.text)?.[1].replace(/^ {10}/gm, "") ?? "";
  return spawnSync("bash", ["-c", script], { env: { ...process.env, ...env } }).status;
}

test("a skipped box job is never a pass, and a failing one blocks", () => {
  const full = { FULL: "true", QUICK: "skipped", IPHONE: "success" };
  assert.equal(verdict({ ...full, LAB: "success", LAB_FAST: "skipped" }), 0);
  assert.equal(verdict({ ...full, LAB: "skipped", LAB_FAST: "success" }), 0);
  assert.notEqual(verdict({ ...full, LAB: "skipped", LAB_FAST: "skipped" }), 0, "a fork");
  assert.notEqual(verdict({ ...full, LAB: "skipped", LAB_FAST: "failure" }), 0);
  assert.notEqual(verdict({ ...full, LAB: "skipped", LAB_FAST: "cancelled" }), 0);
  assert.notEqual(verdict({ FULL: "", QUICK: "skipped", LAB: "skipped", LAB_FAST: "skipped" }), 0);
  // The iPhone job must pass too, even when the box passed.
  for (const iphone of ["failure", "skipped", "cancelled"]) {
    assert.notEqual(verdict({ ...full, IPHONE: iphone, LAB: "success", LAB_FAST: "skipped" }), 0);
  }
  // A docs-only change: the quick path on a hosted runner.
  const docs = { FULL: "false", LAB: "skipped", LAB_FAST: "skipped" };
  assert.equal(verdict({ ...docs, QUICK: "success" }), 0);
  assert.notEqual(verdict({ ...docs, QUICK: "failure" }), 0);
});

/** What the approval list says of these changed files. @param {string[]} files */
const risky = (files) =>
  execFileSync("python3", [join(root, ".github/approval.py")], { input: files.join("\n") })
    .toString()
    .trim();
/** Whether guard.py marks these files guarded. @param {string[]} files */
const guarded = (files) =>
  execFileSync(
    "python3",
    [
      "-c",
      "import sys; sys.path.insert(0, '.github'); import guard; " +
        "print(bool(guard.reasons([{'filename': f, 'patch': '+x'} for f in sys.argv[1:]], lambda *a: None, '', guard.load_project())))",
      ...files,
    ],
    { cwd: root },
  )
    .toString()
    .trim();

test("the approval list: guard.py's paths and the lockfile wait; src does not", () => {
  for (const files of [
    [".github/workflows/check.yml"],
    ["Makefile"],
    ["src/main.js", "scripts/build.mjs"],
    ["tests/gates/ci.test.js"],
    [".claude/skills/x/SKILL.md"],
    ["package-lock.json"],
  ]) {
    assert.equal(risky(files), "true", files.join(" "));
  }
  for (const files of [["src/main.js"], ["e2e/race.spec.js", "docs/current/ci.md"], []]) {
    assert.equal(risky(files), "false", files.join(" "));
  }
  assert.equal(guarded(["package-lock.json"]), "False", "a lockfile-only change is not guarded");
  assert.equal(guarded(["Makefile"]), "True");
});

test("the nightly audit runs hosted, needs no box, and only scans dependencies", () => {
  const nightly = workflows.find((w) => w.file === "nightly.yml");
  assert.ok(nightly, "nightly.yml exists");
  assert.match(nightly.text, /^ {2}schedule:\n {4}- cron: '\d{1,2} \d{1,2} \* \* \*'$/m);
  assert.ok(!/cron: '0 /.test(nightly.text), "a minute off the hour");
  for (const job of jobs(nightly.text)) assert.equal(key(job.text, "runs-on"), "ubuntu-latest");
  assert.match(nightly.text, /run: make deps-scan/);
});

test("CI covers all of `make check`: quality and Android on the box, iPhone hosted", () => {
  const make = readFileSync(join(root, "Makefile"), "utf8");
  assert.match(make, /^check: quality e2e$/m);
  assert.match(make, /^e2e-android:\n\t\$\(MAKE\) e2e E2E_ARGS=--project=pixel$/m);
  assert.match(make, /^e2e-iphone:\n\t\$\(MAKE\) e2e E2E_ARGS=--project=iphone$/m);
  const config = readFileSync(join(root, "playwright.config.js"), "utf8");
  assert.deepEqual(
    [...config.matchAll(/name: "(\w+)"/g)].map((m) => m[1]),
    ["pixel", "iphone"],
  );
  const all = jobs(check.text);
  for (const job of boxJobs) {
    const runs = [...job.text.matchAll(/- run: (.*)$/gm)].map((m) => m[1]);
    assert.ok(runs.includes("make quality"), `${job.name}: make quality`);
    assert.ok(runs.includes("make e2e-android"), `${job.name}: make e2e-android`);
    assert.ok(job.text.includes("PW_GPU: '1'"), `${job.name}: the GPU`);
    assert.ok(!runs.includes("make e2e-iphone"), `${job.name}: iPhone is hosted`);
  }
  const iphone = /** @type {{ text: string }} */ (all.find((j) => j.name === "iphone"));
  assert.equal(key(iphone.text, "runs-on"), "ubuntu-latest");
  assert.equal(key(iphone.text, "environment"), undefined);
  assert.equal(key(iphone.text, "timeout-minutes"), "45");
  assert.match(iphone.text, /- run: make e2e-iphone$/m);
  const checkJob = /** @type {{ text: string }} */ (all.find((j) => j.name === "check"));
  assert.match(key(checkJob.text, "needs") ?? "", /\biphone\b/);
});

test("the GPU flags are only on the Android phone and only when PW_GPU is set", () => {
  const config = readFileSync(join(root, "playwright.config.js"), "utf8");
  assert.match(config, /process\.env\.PW_GPU/);
  assert.match(config, /name: "pixel", use: \{ \.\.\.devices\["Pixel 7"\], \.\.\.gpu \}/);
  assert.match(config, /name: "iphone", use: \{ \.\.\.devices\["iPhone 14"\] \}/);
});
