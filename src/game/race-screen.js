// The Race screen's rules (spec 19-02).
import { formatTime } from "./race.js";

export const MIN_LAPS = 1;
export const MAX_LAPS = 5;

/**
 * The last track raced, as the settings entry keeps it. `kept`: it was a saved track of this
 * phone, so it is gone once that track is deleted.
 * @typedef {{ code: string, mode: import("./track.js").Mode, laps: number, name: string,
 *   kept: boolean }} LastRaced
 *
 * @param {any} data @returns {LastRaced | null}
 */
export function readLast(data) {
  const { code, mode, laps, name, kept } = data ?? {};
  if (typeof code !== "string" || !code || (mode !== "laps" && mode !== "aToB")) return null;
  if (!Number.isInteger(laps) || laps < MIN_LAPS || laps > MAX_LAPS) return null;
  if (typeof name !== "string" || !name.trim()) return null;
  return { code, mode, laps, name, kept: kept === true };
}

/** @param {number} laps @param {number} step */
export const stepLaps = (laps, step) => Math.min(MAX_LAPS, Math.max(MIN_LAPS, laps + step));

/** @typedef {{ time: string, holder: string }} RecordLine */

/** A dash, and why there is no record. @param {string} why @returns {RecordLine} */
export const noRecord = (why) => ({ time: "–", holder: why });

/**
 * A board as the screen shows it: its first row, or why not.
 * @param {{ ok: true, top: { name: string, time: number }[] } | { ok: false, reason: string }} board
 * @returns {RecordLine}
 */
export function recordText(board) {
  if (!board.ok)
    return noRecord(board.reason === "none" ? "Not published" : "Not available right now");
  const [first] = board.top;
  return first ? { time: formatTime(first.time), holder: first.name } : noRecord("No times yet");
}
