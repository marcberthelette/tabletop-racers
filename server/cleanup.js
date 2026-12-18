// What the server forgets on its own (spec 09-01): a player with no call carrying their token for
// 12 months, a claimed name with no run after 7 days (owner answer #34), and locks on names that
// have had no failure for a week, and flagged runs after 30 days. Run at start and then hourly. Deleting a player deletes their
// token hashes and runs with them (foreign keys), and frees the name.
import { FORGET } from "./locks.js";

export const DAY = 24 * 60 * 60 * 1000;
/** A player who has made no call for this long is deleted. */
const QUIET = 365 * DAY;
/** A flagged run is kept this long (spec 09-02, owner answer #48). */
const FLAGGED = 30 * DAY;
/** A send ID is kept this long (spec 09-02). */
const SENDS = 30 * DAY;
/** A claimed name with no run in this long is deleted. */
const UNUSED = 7 * DAY;

/**
 * @param {import("node:sqlite").DatabaseSync} db @param {number} now
 * @returns {{ quiet: number, unused: number }}
 */
export function cleanup(db, now) {
  const unused = db
    .prepare(
      `DELETE FROM players WHERE created <= ? AND NOT EXISTS
        (SELECT 1 FROM results WHERE results.player = players.id AND results.time IS NOT NULL)`,
    )
    .run(now - UNUSED).changes;
  const quiet = db.prepare("DELETE FROM players WHERE active <= ?").run(now - QUIET).changes;
  db.prepare("DELETE FROM locks WHERE last < ?").run(now - FORGET);
  db.prepare("DELETE FROM flags WHERE at <= ?").run(now - FLAGGED);
  db.prepare("DELETE FROM sends WHERE at <= ?").run(now - SENDS);
  // A track never published and with no result left is forgotten (spec 09-06).
  db.exec(
    `DELETE FROM tracks WHERE published IS NULL
      AND NOT EXISTS (SELECT 1 FROM results WHERE results.track = tracks.id)`,
  );
  return { quiet: Number(quiet), unused: Number(unused) };
}
