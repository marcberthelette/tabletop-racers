// The check of a run on the server (spec 09-02, part b). A run on a built-in track is replayed
// against the game's rules by `src/game/check.js` before it counts; a run that fails is flagged,
// kept off the boards and never replaces an honest entry. The player is told nothing different.
// This file knows the built-in tracks, finds a ghost that copies another player's, and keeps the
// flags; the rules are the game's.
import { CHECK_VERSION, checkRun } from "../src/game/check.js";
import { boxOf } from "../src/game/code.js";
import { readSamples, shiftSamples } from "../src/game/ghost.js";
import { BUILT_IN } from "./boards.js";

/** Two ghosts this close, sample by sample, are one: the rounding, and a little. */
const SAME = 2;
const BY_FINGERPRINT = new Map(BUILT_IN.map((b) => [b.fingerprint, { ...b, at: boxOf(b.track) }]));

/**
 * @typedef {{ track: string, mode: string, laps: number, time: number, ghost: string | null,
 *   at: [number, number] | null }} Sent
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
 * The judge of a run: null for a track that is not built in (nothing to check it against), or the
 * verdict of the game's rules and of a search for a copy among the other players' entries.
 * @param {import("node:sqlite").DatabaseSync} db
 * @returns {Judge}
 */
export function createJudge(db) {
  const others = db.prepare(
    `SELECT ghost, place FROM runs WHERE track = ? AND mode = ? AND laps = ? AND player <> ?
      AND checked IS NOT NULL AND ghost IS NOT NULL AND time BETWEEN ? AND ?`,
  );
  return (run, player) => {
    const built = BY_FINGERPRINT.get(run.track);
    if (!built || run.ghost === null) return null;
    if (run.mode !== built.mode) return { ok: false, reason: "mode" };
    const raw = readSamples(run.ghost, run.time);
    if (!raw) return { ok: false, reason: "ghost" };
    const samples = inPlace(raw, run.at, built.at);
    const verdict = checkRun({
      track: built.track,
      mode: built.mode,
      laps: run.laps,
      time: run.time,
      samples,
    });
    if (!verdict.ok) return verdict;
    for (const other of others.all(
      run.track,
      run.mode,
      run.laps,
      player,
      run.time - 1,
      run.time + 1,
    )) {
      const theirs = readSamples(String(other.ghost), run.time);
      const at = other.place
        ? /** @type {[number, number]} */ (JSON.parse(String(other.place)))
        : null;
      if (theirs && alike(samples, inPlace(theirs, at, built.at))) {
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
      run.at && JSON.stringify(run.at),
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
 * @param {import("node:sqlite").DatabaseSync} db @param {Judge} judge
 * @param {import("./flags.js").FlagLog} flagLog @param {number} now
 * @returns {{ checked: number, flagged: number, cleared: number }}
 */
export function recheck(db, judge, flagLog, now) {
  const done = { checked: 0, flagged: 0, cleared: 0 };
  const stale = db
    .prepare(
      `SELECT player, track, mode, laps, time, ghost, place FROM runs
        WHERE ghost IS NOT NULL AND (checked IS NULL OR checked < ?)`,
    )
    .all(CHECK_VERSION);
  const pass = db.prepare(
    "UPDATE runs SET checked = ? WHERE player = ? AND track = ? AND mode = ? AND laps = ?",
  );
  const drop = db.prepare(
    "DELETE FROM runs WHERE player = ? AND track = ? AND mode = ? AND laps = ?",
  );
  for (const row of stale) {
    const run = asSent(row);
    const verdict = judge(run, String(row.player));
    if (!verdict) continue;
    done.checked++;
    if (verdict.ok) pass.run(CHECK_VERSION, row.player, row.track, row.mode, row.laps);
    else {
      drop.run(row.player, row.track, row.mode, row.laps);
      flag(db, flagLog, String(row.player), run, verdict.reason, now);
      done.flagged++;
    }
  }
  const old = db
    .prepare(`SELECT player, track, mode, laps, time, ghost, place FROM flags WHERE version < ?`)
    .all(CHECK_VERSION);
  for (const row of old) {
    const run = asSent(row);
    const verdict = judge(run, String(row.player));
    const key = [row.player, row.track, row.mode, row.laps];
    if (verdict?.ok) {
      db.prepare("DELETE FROM flags WHERE player = ? AND track = ? AND mode = ? AND laps = ?").run(
        ...key,
      );
      db.prepare(
        `INSERT INTO runs (player, track, mode, laps, time, ghost, saved, entry, place, checked)
          VALUES (?, ?, ?, ?, ?, ?, ?, lower(hex(randomblob(16))), ?, ?)
          ON CONFLICT (player, track, mode, laps) DO UPDATE
          SET time = excluded.time, ghost = excluded.ghost, saved = excluded.saved,
            entry = excluded.entry, place = excluded.place, checked = excluded.checked
          WHERE excluded.time < runs.time`,
      ).run(...key, row.time, row.ghost, now, row.place, CHECK_VERSION);
      done.cleared++;
    } else if (verdict) {
      db.prepare(
        "UPDATE flags SET version = ?, reason = ? WHERE player = ? AND track = ? AND mode = ? AND laps = ?",
      ).run(CHECK_VERSION, verdict.reason, ...key);
    }
  }
  return done;
}

/** @param {Record<string, import("node:sqlite").SQLOutputValue>} row @returns {Sent} */
function asSent(row) {
  return {
    track: String(row.track),
    mode: String(row.mode),
    laps: Number(row.laps),
    time: Number(row.time),
    ghost: row.ghost === null ? null : String(row.ghost),
    at: row.place ? /** @type {[number, number]} */ (JSON.parse(String(row.place))) : null,
  };
}
