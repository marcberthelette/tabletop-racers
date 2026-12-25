// The track picker's rules (specs 17-02 and 19-01).
import { readTrackName } from "./track-names.js";

/**
 * @typedef {{ code: string, mode: string, laps: number, author: string | null, builtIn: boolean,
 *   tries: number, mine: boolean, name?: string | null }} FoundTrack
 */

/**
 * The authors whose name, or second word, starts with what was typed, ignoring case.
 * @param {string[]} names @param {string} typed
 */
export function suggestAuthors(names, typed) {
  const want = typed.trim().toLowerCase();
  if (!want) return [];
  return names.filter((name) => {
    const low = name.toLowerCase();
    return low.startsWith(want) || low.split(" ").some((word) => word.startsWith(want));
  });
}

/** Who made a row's track, in words. @param {{ author: string | null, builtIn: boolean }} row */
export const authorWords = (row) =>
  row.author ?? (row.builtIn ? "Tabletop Racers" : "former racer");

const key = (/** @type {FoundTrack} */ r) => `${r.code} ${r.mode} ${r.laps}`;

/**
 * The rows shown, with the next page's below: pages can repeat a row while tries change.
 * @param {FoundTrack[]} shown @param {FoundTrack[]} page
 */
export function addRows(shown, page) {
  const have = new Set(shown.map(key));
  return [...shown, ...page.filter((r) => !have.has(key(r)))];
}

/**
 * An online card's title: a built-in keeps its own name; else the published name (spec 20-03),
 * else the phone's own name for the track, else whose it is.
 * @param {{ author: string | null, builtIn: boolean, name?: string | null }} row @param {string} own
 */
export function cardTitle(row, own) {
  if (!row.builtIn && readTrackName(row.name)) return /** @type {string} */ (row.name).trim();
  if (own) return own;
  const who = authorWords(row);
  return `${who}${who.endsWith("s") ? "'" : "'s"} track`;
}

/**
 * The order of saved tracks, given by name: unfinished last, or in the builder's picker unfinished
 * first, then unpublished, then published.
 * @template {{ valid: boolean, code: string | null, retired?: boolean }} T
 * @param {T[]} saved by name
 * @param {boolean} builder
 * @param {(code: string) => boolean} isPublished
 */
export function mineOrder(saved, builder, isPublished) {
  const rank = (/** @type {T} */ t) => {
    // One with old items comes last (spec 30-08).
    if (t.retired) return 3;
    if (!builder) return t.valid ? 0 : 1;
    if (!t.valid) return 0;
    return t.code !== null && isPublished(t.code) ? 2 : 1;
  };
  return [...saved].sort((a, b) => rank(a) - rank(b));
}
