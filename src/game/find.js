// The Find a track screen's rules (spec 17-02).

/**
 * @typedef {{ code: string, mode: string, laps: number, author: string | null, builtIn: boolean,
 *   tries: number, mine: boolean }} FoundTrack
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

/** Who made a row's track, in words. @param {FoundTrack} row */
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
