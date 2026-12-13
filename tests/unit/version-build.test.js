import assert from "node:assert/strict";
import test from "node:test";
import { buildChangelog } from "../../scripts/changelog.mjs";
import { refLabel } from "../../scripts/version.mjs";

const epic = (n, title, kind, specs) => ({
  file: `docs/epic-${n}/epic-${n}.md`,
  text: `---\ntype: epic\n---\n# ${title}\n\n**Status:** Built — 2026-12-01\n**Kind:** ${kind}\n`,
  specs: specs.map((status, i) => ({
    file: `docs/epic-${n}/spec-${n}-0${i + 1}.md`,
    text: `# Spec\n\n**Status:** ${status}\n**Epic:** [[epic-${n}]]\n`,
  })),
});

test("one line per feature epic with a built spec, named without Epic NN, newest first", () => {
  const lines = buildChangelog([
    epic("03", "Epic 03: controls, settings and the table edge", "Feature", [
      "Complete — 2026-12-12",
    ]),
    epic("05", "Epic 05 — drifting", "Feature", [
      "Complete — 2026-12-10",
      "Built — owner's drive on a real phone — 2026-12-13",
      "Specified — 2026-12-13",
    ]),
    epic("06", "Epic 06: ghosts", "Feature", ["Specified — 2026-12-13"]),
    epic("01", "Epic 01 — Scaffolding", "Operations", ["Complete — 2026-12-14"]),
  ]);
  assert.deepEqual(lines, [
    "Drifting · 2026-12-13",
    "Controls, settings and the table edge · 2026-12-12",
  ]);
});

test("equal dates put the higher epic first", () => {
  const lines = buildChangelog([
    epic("03", "Epic 03: aaa", "Feature", ["Complete — 2026-12-12"]),
    epic("04", "Epic 04: bbb", "Feature", ["Complete — 2026-12-12"]),
  ]);
  assert.deepEqual(lines, ["Bbb · 2026-12-12", "Aaa · 2026-12-12"]);
});

test("a built spec with no date, or an epic with no kind, fails with the file name", () => {
  assert.throws(
    () => buildChangelog([epic("03", "Epic 03: aaa", "Feature", ["Built — soon"])]),
    /docs\/epic-03\/spec-03-01\.md/,
  );
  const noKind = epic("03", "Epic 03: aaa", "Feature", ["Complete — 2026-12-12"]);
  noKind.text = "# Epic 03: aaa\n";
  assert.throws(() => buildChangelog([noKind]), /docs\/epic-03\/epic-03\.md/);
});

test("the ref says when the build has local changes or no git", () => {
  assert.equal(refLabel("a1b2c3d", false), "a1b2c3d");
  assert.equal(refLabel("a1b2c3d", true), "a1b2c3d + local changes");
  assert.equal(refLabel("", false), "unknown");
  assert.equal(refLabel(undefined, true), "unknown");
});
