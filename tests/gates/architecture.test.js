// Gate: the rules of the game stay free of the browser, the clock, chance and the engine, so
// they can be tested fast and replayed. The engine is imported only by src/render.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const source = new URL("../../src", import.meta.url).pathname;
const files = (dir) =>
  readdirSync(join(source, dir), { recursive: true })
    .filter((name) => /\.(js|mjs)$/.test(name))
    .map((name) => ({
      name: `${dir}/${name}`,
      text: readFileSync(join(source, dir, name), "utf8"),
    }));
const code = (text) => text.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");

const IMPURE =
  /\b(document|window|navigator|location|localStorage|requestAnimationFrame|performance|setTimeout|setInterval|fetch)\b|Date\.now|new Date|Math\.random/;
const IMPORT = /(?:from|import)\s*\(?\s*["']([^"']+)["']/g;
const imports = (text) => [...code(text).matchAll(IMPORT)].map((m) => m[1]);
const ENGINES = /^(three|pixi\.js)(\/|$)/;

test("the rule catches what it should", () => {
  for (const line of ["document.title", "Math.random()", "Date.now()", "new Date()", "fetch(u)"]) {
    assert.ok(IMPURE.test(code(line)), line);
  }
  assert.ok(!IMPURE.test(code("// Math.random is not allowed")));
  assert.deepEqual(imports('import { A } from "three";\nimport("../render/x.js")'), [
    "three",
    "../render/x.js",
  ]);
});

test("src/game uses no browser, clock, chance or engine, and imports only itself", () => {
  const found = [];
  for (const { name, text } of files("game")) {
    if (IMPURE.test(code(text))) found.push(`${name}: ${IMPURE.exec(code(text))[0]}`);
    for (const path of imports(text)) {
      if (!path.startsWith("./")) found.push(`${name}: imports ${path}`);
    }
  }
  assert.deepEqual(found, []);
});

test("only src/render imports the engine", () => {
  // Every folder of src but render, so a new folder is covered without editing this gate.
  const found = [];
  for (const { name, text } of files(".").filter((f) => !f.name.startsWith("./render/"))) {
    found.push(
      ...imports(text)
        .filter((p) => ENGINES.test(p))
        .map((p) => `${name}: ${p}`),
    );
  }
  assert.deepEqual(found, []);
});
