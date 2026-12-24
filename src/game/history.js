// The builder's undo and redo (spec 26-01): whole states of the grid, in memory only. Pure.
import { sameEdit } from "./builder.js";

/** @typedef {{ mode: import("./track.js").Mode, track: import("./track.js").Track }} State */
/** @typedef {{ past: State[], future: State[] }} History */

/** How many steps are kept. */
export const STEPS = 100;

/** @returns {History} nothing to undo or redo */
export const emptyHistory = () => ({ past: [], future: [] });

/**
 * The history after a player's action took the grid from one state to another. An action that
 * changed nothing is no step; any other drops what could be redone.
 * @param {History} history @param {State} before @param {State} after @returns {History}
 */
export function record(history, before, after) {
  if (before.mode === after.mode && sameEdit(before.track, after.track)) return history;
  return { past: [...history.past, before].slice(-STEPS), future: [] };
}

/**
 * One step back from the state on the grid, or null when there is none.
 * @param {History} history @param {State} now
 * @returns {{ history: History, state: State } | null}
 */
export function undo(history, now) {
  const state = history.past.at(-1);
  if (!state) return null;
  return {
    history: { past: history.past.slice(0, -1), future: [...history.future, now] },
    state,
  };
}

/**
 * The step last undone, taken again, or null when there is none.
 * @param {History} history @param {State} now
 * @returns {{ history: History, state: State } | null}
 */
export function redo(history, now) {
  const state = history.future.at(-1);
  if (!state) return null;
  return {
    history: { past: [...history.past, now], future: history.future.slice(0, -1) },
    state,
  };
}
