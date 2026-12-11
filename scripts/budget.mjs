// Fail when the site is bigger than it may be on a phone connection (gzip, in KB).
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const LIMIT_KB = 400;
const size = readdirSync("dist", { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .reduce(
    (sum, entry) => sum + gzipSync(readFileSync(join(entry.parentPath, entry.name))).length,
    0,
  );
const kb = Math.round(size / 1024);
console.log(`dist/ is ${kb} KB gzipped (limit ${LIMIT_KB} KB)`);
if (kb > LIMIT_KB) process.exit(1);
