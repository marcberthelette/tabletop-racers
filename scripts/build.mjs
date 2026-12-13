// Copy what the browser needs into dist/. No bundler: the site is plain files.
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { stamp } from "./version.mjs";
import { vendor } from "./vendor.mjs";

rmSync("dist", { recursive: true, force: true });
mkdirSync("dist/vendor/pixi", { recursive: true });
cpSync("index.html", "dist/index.html");
cpSync("src", "dist/src", { recursive: true });
if (existsSync("public")) cpSync("public", "dist", { recursive: true });
for (const file of vendor.files) cpSync(`${vendor.from}/${file}`, `dist/vendor/pixi/${file}`);
// Which build this is: the module the running code reads, and the file the live site is asked for.
const { ref, built, changelog } = stamp();
writeFileSync(
  "dist/src/version.js",
  `// Written by scripts/build.mjs; never committed.\nexport const VERSION = ${JSON.stringify({ ref, built, changelog }, null, 2)};\n`,
);
writeFileSync("dist/version.json", JSON.stringify({ ref, built }));
console.log(`built dist/ (${ref})`);
