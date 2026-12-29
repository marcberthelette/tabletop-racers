// The link to a track (spec 09-05): the game's address, `#t=` and the track's code. Pure: no
// browser. The code sits in the fragment, which is never sent to a host. Reading is strict: the
// fragment must be exactly `#t=` and one valid code, and nothing in it is ever run or shown.
import { readCode } from "./code.js";
import { readLayers, sizeTrack } from "./layers.js";

/** A fragment longer than this is refused before the code reader runs. */
const MAX_FRAGMENT = 2048;
/** What a code is made of: the URL-safe base64 alphabet. */
const CODE_CHARS = /^[A-Za-z0-9_-]+$/;

/**
 * The link to a code from a page's address (`location.origin`), with its removed waypoints after a
 * dot (spec 21-05).
 * @param {string} origin @param {string} code @param {string} [layers]
 */
export const makeLink = (origin, code, layers = "") =>
  `${origin}/#t=${code}${layers === "" ? "" : `.${layers}`}`;

/**
 * What an address's fragment holds: null when it is no link at all, otherwise the track, or why it
 * does not work: "bad" for anything but exactly one valid code, with or without its waypoints,
 * "newer" for a code or layers of a version of the game this one does not know.
 * @param {string} hash `location.hash`
 * @returns {{ ok: true, code: string, layers: string, mode: import("./track.js").Mode, track: import("./track.js").Track } | { ok: false, reason: "bad" | "newer" | "retired" } | null}
 */
export function readLink(hash) {
  if (!hash.startsWith("#t=")) return null;
  if (hash.length > MAX_FRAGMENT) return { ok: false, reason: "bad" };
  const text = hash.slice(3);
  const dot = text.indexOf(".");
  const code = dot < 0 ? text : text.slice(0, dot);
  const layers = dot < 0 ? "" : text.slice(dot + 1);
  if (!CODE_CHARS.test(code) || (dot >= 0 && layers === "")) return { ok: false, reason: "bad" };
  const read = readCode(code);
  if (read.ok) {
    const sized = sizeTrack(code, read.track, layers);
    if (!sized) return { ok: false, reason: "bad" };
    const marked = readLayers(sized, read.mode, layers);
    if (!marked.ok) return marked;
    return { ok: true, code, layers, mode: read.mode, track: marked.track };
  }
  // A version letter this game does not know: the code may be fine for a newer game.
  if (/^T[089]/.test(code)) return { ok: false, reason: "newer" };
  return { ok: false, reason: "bad" };
}
