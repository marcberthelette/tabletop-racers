// Copy what the browser needs into dist/. No bundler: the site is plain files, each one minified
// on its own so the download stays small.
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { transformSync } from "esbuild";
import { stamp } from "./version.mjs";
import { plainImports, urlVersion, versionModule, versionPage } from "./version-urls.mjs";
import { vendor } from "./vendor.mjs";

rmSync("dist", { recursive: true, force: true });
mkdirSync("dist/vendor/pixi", { recursive: true });
cpSync("index.html", "dist/index.html");
cpSync("src", "dist/src", { recursive: true });
if (existsSync("public")) cpSync("public", "dist", { recursive: true });
for (const file of vendor.files) cpSync(`${vendor.from}/${file}`, `dist/vendor/pixi/${file}`);
// Which build this is: the module the running code reads, and the file the live site is asked for.
const { ref, built, changelog } = stamp();
// Every address carries the version, so a cache that holds an older build is never asked for it.
const v = urlVersion(ref);
/** @param {string} source @param {"js" | "css"} loader */
const minify = (source, loader) =>
  transformSync(source, { loader, minify: true, charset: "utf8" }).code;
for (const entry of readdirSync("dist/src", { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue;
  const file = join(entry.parentPath, entry.name);
  if (entry.name.endsWith(".css")) writeFileSync(file, minify(readFileSync(file, "utf8"), "css"));
  if (!entry.name.endsWith(".js")) continue;
  const text = minify(versionModule(readFileSync(file, "utf8"), v), "js");
  if (plainImports(text).length > 0) throw new Error(`${file} has an import without the version`);
  writeFileSync(file, text);
}
writeFileSync("dist/index.html", versionPage(readFileSync("dist/index.html", "utf8"), v));
writeFileSync(
  "dist/src/version.js",
  `// Written by scripts/build.mjs; never committed.\nexport const VERSION = ${JSON.stringify({ ref, built, changelog }, null, 2)};\n`,
);
writeFileSync("dist/version.json", JSON.stringify({ ref, built }));
console.log(`built dist/ (${ref})`);
