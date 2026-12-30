// Fail when the site is bigger than it may be on a phone connection (gzip, in KB). A theme's art is
// downloaded only when it is picked (spec 37-02), so it has a limit of its own and is not counted in
// the site's.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";

/** What every player downloads, and what each car theme and each track theme may weigh. */
export const LIMITS_KB = { site: 500, cars: 15, worlds: 60 };
/** The art folders every player downloads: today's car and table. Every other one is a theme. */
const ALWAYS = new Set(["cars/toy", "worlds/breakfast"]);
const ART = /^src\/assets\/((?:cars|worlds)\/[^/]+)\//;

/**
 * The size of the built site and of each theme in it, and what is over its limit.
 * @param {string} dir
 */
export function budget(dir) {
  const bytes = { site: 0 };
  /** @type {Record<string, number>} */
  const themes = {};
  for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const file = join(entry.parentPath, entry.name);
    const size = gzipSync(readFileSync(file)).length;
    const folder = ART.exec(relative(dir, file).split(sep).join("/"))?.[1];
    if (folder && !ALWAYS.has(folder)) themes[folder] = (themes[folder] ?? 0) + size;
    else bytes.site += size;
  }
  const kb = (/** @type {number} */ n) => Math.round(n / 1024);
  const sizes = { site: kb(bytes.site), themes: Object.entries(themes) };
  const over = [
    ...(sizes.site > LIMITS_KB.site ? [`site: ${sizes.site} KB (limit ${LIMITS_KB.site} KB)`] : []),
    ...sizes.themes.flatMap(([folder, n]) => {
      const limit = folder.startsWith("cars/") ? LIMITS_KB.cars : LIMITS_KB.worlds;
      return n > limit * 1024 ? [`${folder}: ${kb(n)} KB (limit ${limit} KB)`] : [];
    }),
  ];
  return { site: sizes.site, themes: sizes.themes.length, over };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const dir = process.argv[2] ?? "dist";
  if (!existsSync(dir)) throw new Error(`${dir} is not built`);
  const { site, themes, over } = budget(dir);
  console.log(`dist/ is ${site} KB gzipped (limit ${LIMITS_KB.site} KB), and ${themes} themes`);
  for (const line of over) console.error(line);
  if (over.length > 0) process.exit(1);
}
