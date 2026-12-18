// The version in every address of the built game (spec 08-02), so a new publish never loads a
// cached file of an older one. Only dist/ is rewritten; the sources stay plain.

/** A relative import, re-export or dynamic import: `from "./a.js"`, `import "./a.js"`, `import("./a.js")`. */
const RELATIVE = /(\b(?:from|import)\s*\(?\s*)(["'])(\.{1,2}\/[^"']*)\2/g;

/**
 * The version as it goes in an address: letters, digits and `-` only.
 * @param {string} ref the stamp, such as "ab12cd3" or "ab12cd3 + local changes"
 */
export const urlVersion = (ref) => ref.replace(/[^A-Za-z0-9]/g, "-");

/** @param {string} source a built module @param {string} v from urlVersion */
export const versionModule = (source, v) =>
  source.replace(RELATIVE, (_, before, quote, spec) => `${before}${quote}${spec}?v=${v}${quote}`);

/** Relative imports with no version, for the build to refuse. @param {string} source */
export const plainImports = (source) =>
  [...source.matchAll(RELATIVE)].map((m) => m[3]).filter((spec) => !spec.includes("?v="));

/**
 * The page's script tag, its stylesheet and the import map entry for PixiJS. Throws if any is not
 * found, so a change to the page cannot silently drop the version. An older stylesheet beside a
 * newer page would break the layout until the cache expires.
 * @param {string} html @param {string} v from urlVersion
 */
export function versionPage(html, v) {
  const script = 'src="./src/main.js"';
  const style = 'href="./src/style.css"';
  const pixi = '"./vendor/pixi/pixi.min.mjs"';
  if (!html.includes(script)) throw new Error("the page's script tag was not found");
  if (!html.includes(style)) throw new Error("the page's stylesheet link was not found");
  if (!html.includes(pixi)) throw new Error("the PixiJS import map entry was not found");
  return html
    .replace(script, `src="./src/main.js?v=${v}"`)
    .replace(style, `href="./src/style.css?v=${v}"`)
    .replace(pixi, `"./vendor/pixi/pixi.min.mjs?v=${v}"`);
}
