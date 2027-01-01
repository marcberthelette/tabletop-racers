// The owner's reset of a player (spec 09-07): all of their times, ghosts and tries, on every
// track, deleted through the writer Delete my times uses. The player, their name and PIN stay and
// they may race and send again; nothing blocks them. Cheating is handled by people, and this is
// the one command that handles it.
import { RETIRED_CODES } from "../src/game/tracks.js";
import { createResults } from "./results.js";

/**
 * Delete everything a player has raced, found by their racer name exactly as a board shows it.
 * Null when no player has the name; nothing is changed then.
 * @param {import("node:sqlite").DatabaseSync} db @param {string} name
 * @returns {{ id: string, name: string, deleted: number } | null} how many times it deleted
 */
export function resetPlayer(db, name) {
  const row = db.prepare("SELECT id, name FROM players WHERE name = ?").get(name);
  if (!row) return null;
  const id = String(row.id);
  return { id, name: String(row.name), deleted: createResults(db).reset(id) };
}

/**
 * The owner's reset of the leaderboard (spec 40-03), in one transaction: every time, ghost and try,
 * and the rows of the old built-in tracks (a retired code with no name, so a track a player
 * published on that road stays). Players, names, PINs, tokens and published tracks stay, and who
 * had a time or tries is marked `kept`, so the 7-day cleanup leaves them. Unless `confirmed`,
 * nothing changes: the counts are what it would delete.
 * @param {import("node:sqlite").DatabaseSync} db @param {boolean} confirmed
 * @returns {{ times: number, tracks: number }}
 */
export function resetBoards(db, confirmed) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const times = Number(
      db.prepare("SELECT count(*) AS n FROM results WHERE time IS NOT NULL").get()?.n,
    );
    db.exec("UPDATE players SET kept = 1 WHERE id IN (SELECT player FROM results)");
    // The ghosts go with their results.
    db.exec("DELETE FROM results");
    const old = db.prepare("DELETE FROM tracks WHERE code = ? AND named IS NULL");
    const tracks = RETIRED_CODES.reduce((n, code) => n + Number(old.run(code).changes), 0);
    db.exec(confirmed ? "COMMIT" : "ROLLBACK");
    return { times, tracks };
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
