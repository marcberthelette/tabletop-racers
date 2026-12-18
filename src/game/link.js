// The link to a track (spec 09-05): the game's address, `#t=` and the track's code. Pure: no
// browser. The code sits in the fragment, which is never sent to a host. Reading is strict: the
// fragment must be exactly `#t=` and one valid code, and nothing in it is ever run or shown.
import { readCode } from "./code.js?v=be22d88";

/** A fragment longer than this is refused before the code reader runs. */
const MAX_FRAGMENT = 2048;
/** What a code is made of: the URL-safe base64 alphabet. */
const CODE_CHARS = /^[A-Za-z0-9_-]+$/;

/** The link to a code from a page's address (`location.origin`). @param {string} origin @param {string} code */
export const makeLink = (origin, code) => `${origin}/#t=${code}`;

/**
 * What an address's fragment holds: null when it is no link at all, otherwise the track, or why it
 * does not work: "bad" for anything but exactly one valid code, "newer" for a code of a version of
 * the game this one does not know.
 * @param {string} hash `location.hash`
 * @returns {{ ok: true, code: string, mode: import("./track.js?v=be22d88").Mode, track: import("./track.js?v=be22d88").Track } | { ok: false, reason: "bad" | "newer" } | null}
 */
export function readLink(hash) {
  if (!hash.startsWith("#t=")) return null;
  if (hash.length > MAX_FRAGMENT) return { ok: false, reason: "bad" };
  const code = hash.slice(3);
  if (!CODE_CHARS.test(code)) return { ok: false, reason: "bad" };
  const read = readCode(code);
  if (read.ok) return { ok: true, code, mode: read.mode, track: read.track };
  // A version letter this game does not know: the code may be fine for a newer game.
  if (/^T[02-9]/.test(code)) return { ok: false, reason: "newer" };
  return { ok: false, reason: "bad" };
}
