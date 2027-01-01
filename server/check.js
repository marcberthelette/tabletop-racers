// The light check of a run on the server (spec 09-07). A run on a built-in or published track is
// valid when its ghost passes every tile in order and is as long as its time (`src/game/check.js`);
// one that is not is logged to the flag log, kept off the boards and never replaces an honest
// entry. The player is told nothing different. This file knows the built-in tracks and reads a
// published one from its code; the rules are the game's. Nothing else is tested: not speed,
// turning, falls, nor copies of another player's ghost.
import { checkRun } from "../src/game/check.js";
import { boxOf } from "../src/game/code.js";
import { joinLayers, readLayers, readTrackId } from "../src/game/layers.js";
import { readSamples, shiftSamples } from "../src/game/ghost.js";
import { BUILT_IN } from "./boards.js";
import { createResults } from "./results.js";

/**
 * @typedef {{ track: string, mode: string, laps: number, time: number, ghost: string | null,
 *   at: [number, number] | null, table?: [number, number] | null }} Sent
 * @typedef {{ ok: true } | { ok: false, reason: string }} Verdict
 * @typedef {(run: Sent) => Verdict | null} Judge
 */

/**
 * The samples of a run in the built-in track's own coordinates: a run raced with its layout
 * elsewhere on the grid is moved back.
 * @param {Int16Array} samples @param {[number, number] | null} at @param {{ x: number, y: number }} home
 */
function inPlace(samples, at, home) {
  if (!at || (at[0] === home.x && at[1] === home.y)) return samples;
  return shiftSamples(samples, home.x - at[0], home.y - at[1]);
}

/**
 * The judge of a run: null for a track that is neither built in nor published (nothing to check it
 * against), or the verdict of the game's light check. A published track is read from its code, as
 * a built-in one is from the game's list. The reasons are `mode`, `tiles` and `length`, and `laps`.
 * @param {import("node:sqlite").DatabaseSync} db @param {typeof BUILT_IN} [builtIns]
 * @returns {Judge}
 */
export function createJudge(db, builtIns = BUILT_IN) {
  const BY_FINGERPRINT = new Map(
    builtIns.map((b) => [b.fingerprint, { ...b, at: boxOf(b.track) }]),
  );
  // Read at every run: an author may remove a gate at any time (spec 36-03).
  const published = db.prepare(
    "SELECT code, layers FROM tracks WHERE fingerprint = ? AND code IS NOT NULL AND published IS NOT NULL",
  );
  /**
   * The track a run was raced on. A built-in track is the game's own. A published one is made from
   * its id, on the table the id says, with its layout where the run says it sat or else in the
   * middle; `home` is where its layout sits by default, the common place ghosts are compared in. A
   * layout that does not fit the table the run says is refused (spec 34-02).
   * @param {Sent} run
   */
  const known = (run) => {
    const built = BY_FINGERPRINT.get(run.track);
    if (built) return { mode: built.mode, track: built.track, home: built.at, own: false };
    const row = published.get(run.track);
    if (!row) return null;
    const text = String(row.code);
    const at = run.at ? { x: run.at[0], y: run.at[1] } : undefined;
    // A surfaced track's code is its id: its surfaces come with it (spec 27-07).
    const read = readTrackId(text, at);
    const middle = readTrackId(text);
    if (!middle.ok) return null;
    const outside = () => {
      if (!run.table || !at || !read.ok) return false;
      const box = boxOf(read.track);
      return at.x + box.cols > run.table[0] || at.y + box.rows > run.table[1];
    };
    const marked =
      read.ok && !outside()
        ? readLayers(read.track, middle.mode, joinLayers(String(row.layers), text))
        : null;
    return {
      mode: middle.mode,
      track: marked?.ok ? marked.track : null,
      home: boxOf(middle.track),
      own: true,
    };
  };
  return (run) => {
    const built = known(run);
    if (!built || run.ghost === null) return null;
    if (run.mode !== built.mode) return { ok: false, reason: "mode" };
    // The layout does not fit the table the run says it was raced on: its tiles cannot be walked.
    if (!built.track) return { ok: false, reason: "tiles" };
    const raw = readSamples(run.ghost, run.time);
    if (!raw) return { ok: false, reason: "length" };
    // A built-in track is checked in its own coordinates; a published one where it was raced.
    const samples = built.own ? raw : inPlace(raw, run.at, built.home);
    return checkRun({
      track: built.track,
      mode: built.mode,
      laps: run.laps,
      time: run.time,
      samples,
    });
  };
}

/**
 * Log a run that is not valid: one line in the flag log, nothing else. It is not an entry and never
 * replaces one.
 * @param {import("./flags.js").FlagLog} flagLog
 * @param {string} player @param {Sent} run @param {string} reason
 */
export function refuse(flagLog, player, run, reason) {
  flagLog.add(`${player} ${run.track.slice(0, 8)} ${run.mode} ${run.laps} ${run.time} ${reason}`);
}

/**
 * The runs of one track stored before it was published or known, checked once, when it is
 * published: a valid one stays on the board, one that is not is taken away and logged.
 * @param {import("node:sqlite").DatabaseSync} db @param {Judge} judge
 * @param {import("./flags.js").FlagLog} flagLog @param {string} fingerprint
 * @returns {{ checked: number, refused: number }}
 */
export function checkStored(db, judge, flagLog, fingerprint) {
  const done = { checked: 0, refused: 0 };
  const results = createResults(db);
  const stored = db
    .prepare(
      `SELECT r.player, r.track AS id, t.fingerprint AS track, t.mode, r.laps, r.time, g.ghost, r.place
        FROM results r
        JOIN tracks t ON t.id = r.track
        JOIN ghosts g ON g.player = r.player AND g.track = r.track AND g.layer = r.layer
          AND g.laps = r.laps
        WHERE r.layer = 0 AND r.time IS NOT NULL AND t.fingerprint = ?`,
    )
    .all(fingerprint);
  for (const row of stored) {
    const run = asSent(row);
    const verdict = judge(run);
    if (!verdict) continue;
    done.checked++;
    if (verdict.ok) continue;
    results.drop(String(row.player), Number(row.id), run.laps);
    refuse(flagLog, String(row.player), run, verdict.reason);
    done.refused++;
  }
  return done;
}

/** Where the layout sat and the table raced on, from a stored place. @param {unknown} place */
function placeOf(place) {
  const held = place ? JSON.parse(String(place)) : null;
  return {
    at: /** @type {[number, number] | null} */ (held ? [held[0], held[1]] : null),
    table: /** @type {[number, number] | null} */ (
      held && held.length === 4 ? [held[2], held[3]] : null
    ),
  };
}

/** @param {Record<string, import("node:sqlite").SQLOutputValue>} row @returns {Sent} */
function asSent(row) {
  return {
    track: String(row.track),
    mode: String(row.mode),
    laps: Number(row.laps),
    time: Number(row.time),
    ghost: row.ghost === null ? null : String(row.ghost),
    ...placeOf(row.place),
  };
}
