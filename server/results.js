// The tracks the server has seen and each player's results on them (spec 09-06, part a): finding
// or making a track by its fingerprint, keeping a time when it is the player's fastest, and taking
// a time away. A track is known by its fingerprint alone until it is published.

/** @param {import("node:sqlite").DatabaseSync} db */
export function createResults(db) {
  const sql = {
    make: db.prepare("INSERT OR IGNORE INTO tracks (fingerprint, mode, seen) VALUES (?, ?, ?)"),
    find: db.prepare("SELECT id, mode FROM tracks WHERE fingerprint = ?"),
    store: db.prepare(
      `INSERT INTO results (player, track, layer, laps, time, saved, entry, place)
        VALUES (?, ?, 0, ?, ?, ?, lower(hex(randomblob(16))), ?)
        ON CONFLICT (player, track, layer, laps) DO UPDATE
        SET time = excluded.time, saved = excluded.saved, entry = excluded.entry,
          place = excluded.place
        WHERE results.time IS NULL OR excluded.time < results.time`,
    ),
    ghost: db.prepare(
      "INSERT OR REPLACE INTO ghosts (player, track, layer, laps, ghost) VALUES (?, ?, 0, ?, ?)",
    ),
    noGhost: db.prepare(
      "DELETE FROM ghosts WHERE player = ? AND track = ? AND layer = 0 AND laps = ?",
    ),
    clear: db.prepare(
      `UPDATE results SET time = NULL, saved = NULL, entry = NULL, place = NULL
        WHERE player = ? AND track = ? AND layer = 0 AND laps = ?`,
    ),
    // Every result of a player, their ghosts with them (foreign key) and the tries, which are part
    // of a result: Delete my times, and the owner's reset.
    count: db.prepare("SELECT count(*) AS n FROM results WHERE player = ? AND time IS NOT NULL"),
    wipe: db.prepare("DELETE FROM results WHERE player = ?"),
    tries: db.prepare(
      `INSERT INTO results (player, track, layer, laps, tries) VALUES (?, ?, 0, ?, ?)
        ON CONFLICT (player, track, layer, laps) DO UPDATE SET tries = coalesce(tries, 0) + excluded.tries`,
    ),
  };

  return {
    /**
     * The track's row, made when it is new. Null when the fingerprint is held with another mode:
     * the mode is part of what a fingerprint is made from, so that is a lie.
     * @param {string} fingerprint @param {string} mode @param {number} now
     * @returns {number | null}
     */
    track(fingerprint, mode, now) {
      sql.make.run(fingerprint, mode, now);
      const row = sql.find.get(fingerprint);
      return row && row.mode === mode ? Number(row.id) : null;
    },

    /**
     * Keep a time unless the player already has a faster one. Answers whether it was kept.
     * @param {string} player @param {number} track
     * @param {{ laps: number, time: number, ghost: string | null, at: [number, number] | null, table?: [number, number] | null }} run
     * @param {number} saved
     */
    store(player, track, run, saved) {
      // Where the layout sat, and, with it, the table raced on: `[x, y]` or `[x, y, cols, rows]`.
      const place = run.at && JSON.stringify(run.table ? [...run.at, ...run.table] : run.at);
      const { changes } = sql.store.run(player, track, run.laps, run.time, saved, place);
      if (Number(changes) === 0) return false;
      if (run.ghost === null) sql.noGhost.run(player, track, run.laps);
      else sql.ghost.run(player, track, run.laps, run.ghost);
      return true;
    },

    /** Take a time and its ghost away, keeping the tries. @param {string} player @param {number} track @param {number} laps */
    drop(player, track, laps) {
      sql.noGhost.run(player, track, laps);
      sql.clear.run(player, track, laps);
    },

    /**
     * Delete all of a player's times, ghosts and tries, on every track: Delete my times and the
     * owner's reset. One transaction, so a send in flight sees all of them or none. Answers how
     * many times it deleted; the player and their name stay.
     * @param {string} player
     * @returns {number}
     */
    reset(player) {
      const own = !db.isTransaction;
      if (own) db.exec("BEGIN");
      try {
        const times = Number(sql.count.get(player)?.n);
        sql.wipe.run(player);
        if (own) db.exec("COMMIT");
        return times;
      } catch (error) {
        if (own && db.isTransaction) db.exec("ROLLBACK");
        throw error;
      }
    },

    /** Add tries. @param {string} player @param {number} track @param {number} laps @param {number} count */
    addTries(player, track, laps, count) {
      sql.tries.run(player, track, laps, count);
    },
  };
}
