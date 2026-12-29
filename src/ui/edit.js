// The track in edit (spec 34-04), one for every builder screen: what it is, its history, whether
// it differs from what was saved, and what Generate and Generate obstacles last laid. No page
// elements: the screens read it and are told when it changes.
import { emptyTrack, sameEdit, uncover } from "../game/builder.js";
import { emptyHistory, record, redo as redoStep, undo as undoStep } from "../game/history.js";
import { extrasOf } from "../game/spots.js";
import { TABLES, tableSize } from "../game/track.js";

/**
 * @typedef {import("../game/track.js").Track} Track
 * @typedef {import("../game/track.js").Mode} Mode
 * @typedef {{ id?: string, name: string, mode: Mode, track: Track }} Entry
 * @typedef {{ generated?: true, obstacles?: true }} Laid what a step laid at random
 */

/**
 * A track on one of the tables: a built-in one's own smaller grid grows to Medium, its pieces
 * staying where they are.
 * @param {Track} track
 */
export const onTable = (track) => {
  if (tableSize(track)) return track;
  const [cols, rows] = TABLES.medium;
  return { ...track, cols, rows };
};

export function createEdit() {
  /** @type {string | undefined} */
  let id;
  let name = "";
  /** @type {Mode} */
  let mode = "laps";
  /** @type {Track} */
  let track = emptyTrack();
  /** What was last saved, to tell unsaved changes. @type {{ mode: Mode, track: Track } | null} */
  let saved = null;
  /** The player's steps, gone when another track is opened (spec 26-01). */
  let history = emptyHistory();
  /** @type {Track | null} */
  let generated = null;
  let obstacles = "";
  /** Changes with every track opened and every edit, so a late answer can tell. */
  let edits = 0;
  /** @type {(() => void)[]} */
  const listeners = [];
  const changed = () => {
    for (const listener of listeners) listener();
  };
  /** A grid with no pieces, spots or switches, whatever its size. */
  const bare = () =>
    track.tiles.length === 0 && !track.spots && track.open !== true && track.boosts !== true;
  const unsaved = () => (saved ? saved.mode !== mode || !sameEdit(saved.track, track) : !bare());

  /** @param {typeof undoStep} go */
  const travel = (go) => () => {
    const taken = go(history, { mode, track });
    if (!taken) return false;
    history = taken.history;
    ({ mode, track } = taken.state);
    edits++;
    changed();
    return true;
  };

  return {
    current: () => ({
      track,
      mode,
      savedId: id,
      name,
      unsaved: unsaved(),
      canUndo: history.past.length > 0,
      canRedo: history.future.length > 0,
      generated,
      obstacles,
    }),
    saved: () => saved,
    edits: () => edits,
    bare,
    /** The track in edit with nothing on it: its table and switches stay. */
    cleared() {
      const { open, boosts } = track;
      const size = tableSize(track);
      return { ...emptyTrack(size), ...extrasOf({ open, boosts }) };
    },
    /** Whether the tiles or the obstacles are still just what was last laid, or there are none. */
    untouched: {
      tiles: () => bare() || (generated !== null && sameEdit(generated, track)),
      obstacles: () => !track.spots || JSON.stringify(track.spots) === obstacles,
    },
    /**
     * Load a track: a saved one, a copy with no id (offered under its name), or an empty grid of
     * a size. `keepHistory` is for a late answer that redraws the same track.
     * @param {Entry | null} entry @param {import("../game/track.js").TableSize} [size]
     * @param {{ keepHistory?: boolean }} [options]
     */
    open(entry, size, { keepHistory = false } = {}) {
      id = entry?.id;
      name = entry?.name ?? "";
      mode = entry?.mode ?? "laps";
      track = entry ? onTable(entry.track) : emptyTrack(size);
      saved = entry ? { mode, track } : null;
      generated = null;
      obstacles = "";
      if (!keepHistory) history = emptyHistory();
      edits++;
      changed();
    },
    /**
     * A player's action, one Undo step. A cup or cereal a line piece has come to lie on goes in the
     * same step.
     * @param {Track} next @param {Mode} [nextMode] @param {Laid} [laid]
     * @returns {boolean} whether a cup or cereal was removed from the start
     */
    apply(next, nextMode = mode, laid = {}) {
      const covered = uncover(track, next, nextMode);
      history = record(history, { mode, track }, { mode: nextMode, track: covered.track });
      track = covered.track;
      mode = nextMode;
      if (laid.generated) generated = track;
      if (laid.obstacles) obstacles = JSON.stringify(track.spots);
      edits++;
      changed();
      return covered.removed;
    },
    /** A change the builder makes itself: no step, and nothing before it can come back. @param {Track} next */
    reset(next) {
      track = next;
      history = emptyHistory();
      edits++;
      changed();
    },
    undo: travel(undoStep),
    redo: travel(redoStep),
    clearHistory() {
      history = emptyHistory();
      changed();
    },
    /** The track is saved under an id and a name. @param {string} savedId @param {string} savedName */
    wasSaved(savedId, savedName) {
      id = savedId;
      name = savedName;
      saved = { mode, track };
      changed();
    },
    /** What the phone holds for it now, after a change it made itself. @param {{ mode: Mode, track: Track }} now */
    setSaved(now) {
      saved = { mode: now.mode, track: onTable(now.track) };
      changed();
    },
    /** @param {string} next */
    rename(next) {
      name = next;
      changed();
    },
    /** @param {() => void} listener */
    onChange(listener) {
      listeners.push(listener);
    },
  };
}
