// The check of a run on the server (spec 09-02, part b). A run on a built-in track is replayed
// against the game's rules by `src/game/check.js` before it counts; a run that fails is flagged,
// kept off the boards and never replaces an honest entry. The player is told nothing different.
// This file knows the built-in tracks, finds a ghost that copies another player's, and keeps the
// flags; the rules are the game's.
import { CHECK_VERSION, checkRun } from "../src/game/check.js";
import { boxOf, readCode } from "../src/game/code.js";
import { MAX_COLS, MAX_ROWS } from "../src/game/track.js";
import { readSamples, shiftSamples } from "../src/game/ghost.js";
import { BUILT_IN } from "./boards.js";
import { createResults } from "./results.js";

/** Two ghosts this close, sample by sample, are one: the rounding, and a little. */
const SAME = 2;
const BY_FINGERPRINT = new Map(BUILT_IN.map((b) => [b.fingerprint, { ...b, at: boxOf(b.track) }]));

/**
 * @typedef {{ track: string, mode: string, laps: number, time: number, ghost: string | null,
 *   at: [number, number] | null, table?: [number, number] | null }} Sent
 * @typedef {{ ok: true } | { ok: false, reason: string }} Verdict
 * @typedef {(run: Sent, player: string) => Verdict | null} Judge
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

/** Whether two recordings of the same length are the same ghost, within the rounding. @param {Int16Array} a @param {Int16Array} b */
function alike(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const d = Math.abs(a[i] - b[i]);
    // A heading wraps round at a thousand.
    if ((i % 4 === 2 ? Math.min(d, 1000 - d) : d) > SAME) return false;
  }
  return true;
}

/**
 * The judge of a run: null for a track that is neither built in nor published (nothing to check it
 * against), or the verdict of the game's rules and of a search for a copy among the other players'
 * entries. A published track is read from its code, as a built-in one is from the game's list.
 * @param {import("node:sqlite").DatabaseSync} db
 * @returns {Judge}
 */
export function createJudge(db) {
  const others = db.prepare(
    `SELECT g.ghost, r.place FROM results r
      JOIN tracks t ON t.id = r.track
      JOIN ghosts g ON g.player = r.player AND g.track = r.track AND g.layer = r.layer
        AND g.laps = r.laps
      WHERE t.fingerprint = ? AND r.layer = 0 AND r.laps = ? AND r.player <> ?
        AND r.checked IS NOT NULL AND r.time BETWEEN ? AND ?`,
  );
  const code = db.prepare(
    "SELECT code FROM tracks WHERE fingerprint = ? AND code IS NOT NULL AND published IS NOT NULL",
  );
  /** @type {Map<string, string>} the code of each published track found; it never changes */
  const published = new Map();
  /**
   * The track a run was raced on. A built-in track is the game's own. A published one is made from
   * its code on the table the run says (its size and where the layout sat), in the middle of the
   * full table when it says nothing; `home` is where its layout sits by default, the common place
   * ghosts are compared in.
   * @param {Sent} run
   */
  const known = (run) => {
    const built = BY_FINGERPRINT.get(run.track);
    if (built)
      return { mode: built.mode, track: built.track, home: built.at, here: built.at, own: false };
    let text = published.get(run.track);
    if (text === undefined) {
      const row = code.get(run.track);
      if (!row) return null;
      text = String(row.code);
      published.set(run.track, text);
    }
    const at = run.at
      ? {
          cols: run.table?.[0] ?? MAX_COLS,
          rows: run.table?.[1] ?? MAX_ROWS,
          x: run.at[0],
          y: run.at[1],
        }
      : undefined;
    const read = readCode(text, at);
    const middle = readCode(text);
    if (!middle.ok) return null;
    return {
      mode: middle.mode,
      track: read.ok ? read.track : null,
      home: boxOf(middle.track),
      here: read.ok ? boxOf(read.track) : boxOf(middle.track),
      own: true,
    };
  };
  return (run, player) => {
    const built = known(run);
    if (!built || run.ghost === null) return null;
    if (run.mode !== built.mode) return { ok: false, reason: "mode" };
    // The layout does not fit the table the run says it was raced on.
    if (!built.track) return { ok: false, reason: "table" };
    const raw = readSamples(run.ghost, run.time);
    if (!raw) return { ok: false, reason: "ghost" };
    // A built-in track is checked in its own coordinates; a published one where it was raced.
    const common = inPlace(raw, run.at, built.home);
    const samples = built.own ? raw : common;
    const verdict = checkRun({
      track: built.track,
      mode: built.mode,
      laps: run.laps,
      time: run.time,
      samples,
    });
    if (!verdict.ok) return verdict;
    for (const other of others.all(run.track, run.laps, player, run.time - 1, run.time + 1)) {
      const theirs = readSamples(String(other.ghost), run.time);
      const at = other.place
        ? /** @type {[number, number]} */ (JSON.parse(String(other.place)).slice(0, 2))
        : null;
      if (theirs && alike(common, inPlace(theirs, at, built.home))) {
        return { ok: false, reason: "copied" };
      }
    }
    return { ok: true };
  };
}

/** The most flags one player's rows hold, as many as there are runs they may hold. */
const MOST = 2000;

/**
 * Keep a flagged run: a row in the database (the latest for that track, mode and laps) and a line
 * in the flag log. Never replaces an honest entry: it is not written to `runs`.
 * @param {import("node:sqlite").DatabaseSync} db
 * @param {import("./flags.js").FlagLog} flagLog
 * @param {string} player @param {Sent} run @param {string} reason @param {number} now
 */
export function flag(db, flagLog, player, run, reason, now) {
  const held = db.prepare("SELECT count(*) AS n FROM flags WHERE player = ?").get(player);
  const has = db
    .prepare("SELECT 1 FROM flags WHERE player = ? AND track = ? AND mode = ? AND laps = ?")
    .get(player, run.track, run.mode, run.laps);
  if (has || Number(held?.n) < MOST) {
    db.prepare(
      `INSERT INTO flags (player, track, mode, laps, time, ghost, place, reason, version, at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT (player, track, mode, laps) DO UPDATE SET time = excluded.time,
          ghost = excluded.ghost, place = excluded.place, reason = excluded.reason,
          version = excluded.version, at = excluded.at`,
    ).run(
      player,
      run.track,
      run.mode,
      run.laps,
      run.time,
      run.ghost,
      run.at && JSON.stringify(run.table ? [...run.at, ...run.table] : run.at),
      reason,
      CHECK_VERSION,
      now,
    );
  }
  flagLog.add(`${player} ${run.track.slice(0, 8)} ${run.mode} ${run.laps} ${run.time} ${reason}`);
}

/**
 * At start: check each entry stored before the check, or by an older one, once; and check flags
 * of an older check again, so a wrong flag clears itself and the run is back on the board.
 * With a fingerprint, only that track's entries: what a publish does for the runs stored before.
 * @param {import("node:sqlite").DatabaseSync} db @param {Judge} judge
 * @param {import("./flags.js").FlagLog} flagLog @param {number} now
 * @param {string | null} [only]
 * @returns {{ checked: number, flagged: number, cleared: number }}
 */
export function recheck(db, judge, flagLog, now, only = null) {
  const done = { checked: 0, flagged: 0, cleared: 0 };
  const results = createResults(db);
  const stale = db
    .prepare(
      `SELECT r.player, r.track AS id, t.fingerprint AS track, t.mode, r.laps, r.time, g.ghost, r.place
        FROM results r
        JOIN tracks t ON t.id = r.track
        JOIN ghosts g ON g.player = r.player AND g.track = r.track AND g.layer = r.layer
          AND g.laps = r.laps
        WHERE r.layer = 0 AND r.time IS NOT NULL AND (r.checked IS NULL OR r.checked < ?)
          AND (? IS NULL OR t.fingerprint = ?)`,
    )
    .all(CHECK_VERSION, only, only);
  for (const row of stale) {
    const run = asSent(row);
    const verdict = judge(run, String(row.player));
    if (!verdict) continue;
    done.checked++;
    if (verdict.ok) results.pass(String(row.player), Number(row.id), run.laps, CHECK_VERSION);
    else {
      results.drop(String(row.player), Number(row.id), run.laps);
      flag(db, flagLog, String(row.player), run, verdict.reason, now);
      done.flagged++;
    }
  }
  const old = only
    ? []
    : db
        .prepare(
          `SELECT player, track, mode, laps, time, ghost, place FROM flags WHERE version < ?`,
        )
        .all(CHECK_VERSION);
  for (const row of old) {
    const run = asSent(row);
    const verdict = judge(run, String(row.player));
    const key = [row.player, row.track, row.mode, row.laps];
    if (verdict?.ok) {
      db.prepare("DELETE FROM flags WHERE player = ? AND track = ? AND mode = ? AND laps = ?").run(
        ...key,
      );
      const track = results.track(run.track, run.mode, now);
      if (track !== null) results.store(String(row.player), track, run, now, CHECK_VERSION);
      done.cleared++;
    } else if (verdict) {
      db.prepare(
        "UPDATE flags SET version = ?, reason = ? WHERE player = ? AND track = ? AND mode = ? AND laps = ?",
      ).run(CHECK_VERSION, verdict.reason, ...key);
    }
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
