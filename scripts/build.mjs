// Copy what the browser needs into dist/. No bundler: the site is plain files.
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { vendor } from "./vendor.mjs";

rmSync("dist", { recursive: true, force: true });
mkdirSync("dist/vendor/pixi", { recursive: true });
cpSync("index.html", "dist/index.html");
cpSync("src", "dist/src", { recursive: true });
if (existsSync("public")) cpSync("public", "dist", { recursive: true });
for (const file of vendor.files) cpSync(`${vendor.from}/${file}`, `dist/vendor/pixi/${file}`);
console.log("built dist/");
