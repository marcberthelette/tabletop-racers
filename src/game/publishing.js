// What a saved track may do with the server's published tracks (specs 20-04 and 20-06). Pure:
// whose it is and what is published come in as arguments.

import { surfacesOf } from "./layers.js";

/**
 * `pub` is the code of the published layout the track is, or was before its tiles changed. `yours`
 * is null while the phone does not know.
 * @typedef {{ pub: string | null, code: string | null, yours: boolean | null, raceable: boolean,
 *   best: boolean, fromLink: boolean, published: boolean }} Shared `published` is the phone's mark
 *   on the track's code
 * @typedef {{ publish: "first" | "version" | null, publishAs: boolean, rename: boolean }} Actions
 */

/** What More offers a saved track with no unsaved changes. @param {Shared} t @returns {Actions} */
export function publishActions({ pub, code, yours, raceable, best, fromLink, published }) {
  const changed = code !== pub;
  // Other surfaces than the published ones make a track of its own, never a version (spec 27-09).
  const other = pub !== null && code !== null && surfacesOf(code) !== surfacesOf(pub);
  if (pub === null || other || (yours === false && changed)) {
    const first = !fromLink && raceable && best && code !== null && !published;
    return { publish: first ? "first" : null, publishAs: false, rename: false };
  }
  if (yours === false) return { publish: null, publishAs: false, rename: false };
  const version = changed && raceable && code !== null;
  return {
    publish: version ? "version" : null,
    // A first publish of a new track, so it needs a best time; offered once the phone knows.
    publishAs: version && yours === true && best,
    rename: true,
  };
}

/**
 * Match the player's published tracks on the server with the copies on this device (spec 20-06): a
 * copy matches a track when the fingerprint of its published layout, or of its own, is one of the
 * versions.
 * @template {{ versions: string[] }} T
 * @param {T[]} listed @param {{ id: string, prints: string[] }[]} saved
 * @returns {{ missing: T[], copies: Map<string, T> }} `copies` by saved track id
 */
export function matchMine(listed, saved) {
  /** @type {Map<string, T>} */
  const copies = new Map();
  const missing = listed.filter((row) => {
    const mine = saved.filter((t) => t.prints.some((p) => row.versions.includes(p)));
    for (const t of mine) copies.set(t.id, row);
    return mine.length === 0;
  });
  return { missing, copies };
}
