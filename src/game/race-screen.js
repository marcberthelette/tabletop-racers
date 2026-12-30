// The Race screen's rules (spec 19-02).
import { formatTime } from "./race.js";

export const MIN_LAPS = 1;
export const MAX_LAPS = 5;

/**
 * The last track raced, as the settings entry keeps it. `kept`: it was a saved track of this
 * phone, so it is gone once that track is deleted. `layers`: the waypoints an online track was
 * raced with, absent when it had every one (spec 21-06).
 * @typedef {{ code: string, mode: import("./track.js").Mode, laps: number, name: string,
 *   kept: boolean, layers?: string }} LastRaced
 *
 * @param {any} data @returns {LastRaced | null}
 */
export function readLast(data) {
  const { code, mode, laps, name, kept, layers } = data ?? {};
  if (typeof code !== "string" || !code || (mode !== "laps" && mode !== "aToB")) return null;
  if (!Number.isInteger(laps) || laps < MIN_LAPS || laps > MAX_LAPS) return null;
  if (typeof name !== "string" || !name.trim()) return null;
  const cut = typeof layers === "string" && layers !== "" ? { layers } : {};
  return { code, mode, laps, name, kept: kept === true, ...cut };
}

/** @param {number} laps @param {number} step */
export const stepLaps = (laps, step) => Math.min(MAX_LAPS, Math.max(MIN_LAPS, laps + step));

/** @param {number} laps */
export const lapsText = (laps) => `${laps} ${laps === 1 ? "lap" : "laps"}`;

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
