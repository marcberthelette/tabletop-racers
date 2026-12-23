import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
  plainImports,
  urlVersion,
  versionModule,
  versionPage,
} from "../../scripts/version-urls.mjs";

test("unsafe stamps: only letters, digits and - are left", () => {
  assert.equal(urlVersion("ab12cd3"), "ab12cd3");
  assert.equal(urlVersion("ab12cd3 + local changes"), "ab12cd3---local-changes");
  assert.equal(urlVersion("unknown"), "unknown");
  assert.match(urlVersion("a/b?c&d=e#f é"), /^[A-Za-z0-9-]+$/);
});

test("every relative import, re-export and dynamic import gets the version", () => {
  const source = [
    'import { a } from "./a.js";',
    "import b from '../b.js';",
    'import "./side.js";',
    'export { c } from "./c.js";',
    'export * from "../d.js";',
    'const e = await import("./e.js");',
    'import { Application } from "pixi.js";',
    'import { f } from "https://example.com/f.js";',
  ].join("\n");
  const out = versionModule(source, "ab12cd3");
  assert.equal(
    out,
    [
      'import { a } from "./a.js?v=ab12cd3";',
      "import b from '../b.js?v=ab12cd3';",
      'import "./side.js?v=ab12cd3";',
      'export { c } from "./c.js?v=ab12cd3";',
      'export * from "../d.js?v=ab12cd3";',
      'const e = await import("./e.js?v=ab12cd3");',
      'import { Application } from "pixi.js";',
      'import { f } from "https://example.com/f.js";',
    ].join("\n"),
  );
  assert.deepEqual(plainImports(source), [
    "./a.js",
    "../b.js",
    "./side.js",
    "./c.js",
    "../d.js",
    "./e.js",
  ]);
  assert.deepEqual(plainImports(out), []);
});

test("the page's script tag, stylesheet and PixiJS import map entry get the version", () => {
  const html = `<link rel="stylesheet" href="./src/style.css" />
<script type="importmap">
  { "imports": { "pixi.js": "./vendor/pixi/pixi.min.mjs" } }
</script>
<script type="module" src="./src/main.js"></script>`;
  const out = versionPage(html, "ab12cd3");
  assert.match(out, /href="\.\/src\/style\.css\?v=ab12cd3"/);
  assert.throws(
    () => versionPage('<script type="module" src="./src/main.js"></script>', "x"),
    /stylesheet/,
  );
  assert.match(out, /"\.\/vendor\/pixi\/pixi\.min\.mjs\?v=ab12cd3"/);
  assert.match(out, /src="\.\/src\/main\.js\?v=ab12cd3"/);
  assert.throws(() => versionPage("<html></html>", "ab12cd3"), /script tag/);
  assert.throws(
    () =>
      versionPage(
        '<link rel="stylesheet" href="./src/style.css" /><script type="module" src="./src/main.js"></script>',
        "x",
      ),
    /import map/,
  );
});

const files = (dir) =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => join(e.parentPath, e.name))
    .sort();
const fingerprint = () =>
  createHash("sha256")
    .update(
      files("dist")
        .map((f) => `${f}\n${readFileSync(f, "utf8")}`)
        .join("\n"),
    )
    .digest("hex");

test("a build versions every file, and the same commit builds the same files twice", () => {
  const build = () => execFileSync("node", ["scripts/build.mjs"], { encoding: "utf8" });
  build();
  const first = fingerprint();
  const ref = JSON.parse(readFileSync("dist/version.json", "utf8")).ref;
  const v = urlVersion(ref);
  for (const file of files("dist/src").filter((f) => f.endsWith(".js"))) {
    const text = readFileSync(file, "utf8");
    assert.deepEqual(plainImports(text), [], file);
    for (const [, spec] of text.matchAll(/(?:from|import)\s*\(?\s*["'](\.{1,2}\/[^"']*)["']/g)) {
      assert.ok(spec.endsWith(`?v=${v}`), `${file}: ${spec}`);
    }
  }
  // Our own modules and stylesheet are sent minified: the download has a limit (scripts/budget.mjs).
  for (const file of ["dist/src/main.js", "dist/src/style.css"]) {
    const sent = readFileSync(file, "utf8");
    const source = readFileSync(file.replace("dist/", ""), "utf8");
    assert.ok(sent.split("\n").length < source.split("\n").length / 10, `${file} is not minified`);
    assert.ok(!sent.includes("/*"), `${file} keeps its comments`);
  }
  const page = readFileSync("dist/index.html", "utf8");
  assert.ok(page.includes(`src="./src/main.js?v=${v}"`));
  assert.ok(page.includes(`href="./src/style.css?v=${v}"`), "the stylesheet carries the version");
  assert.ok(page.includes(`"./vendor/pixi/pixi.min.mjs?v=${v}"`));
  // The source files stay plain.
  assert.ok(readFileSync("src/main.js", "utf8").includes('from "./game/tracks.js"'));
  build();
  assert.equal(fingerprint(), first);
});
