// The leaderboard of the built-in tracks (spec 09-02): who is on a board and in what order, a
// player's own rank, and one board entry's ghost. Only a valid run is an entry (spec 09-07). The top 10 is cached for 10 seconds; a player's own rank never is.
import { createHash } from "node:crypto";
import { writeCode } from "../src/game/code.js";
import { TRACKS } from "../src/game/tracks.js";

/** How long a board's top 10 is kept before it is read again. */
const CACHE = 10_000;
/** Rows of the list a page, and the most laps it shows: what the menu offers. */
const PAGE = 20;
const LISTED_LAPS = 5;
const SHOWN = 10;

/** The fingerprint of a track: the SHA-256 of its code in URL-safe base64. @param {string} code */
export const fingerprintOfCode = (code) => createHash("sha256").update(code).digest("base64url");

/** The built-in tracks and the fingerprint of each one's code, made from `src/game/tracks.js`. */
export const BUILT_IN = TRACKS.map((t) => {
  const code = writeCode(t.track, t.mode);
  if (code === null) throw new Error(`the built-in track ${t.name} has no code`);
  return {
    id: t.id,
    name: t.name,
    code,
    mode: t.mode,
    track: t.track,
    fingerprint: fingerprintOfCode(code),
  };
});
const BY_FINGERPRINT = new Map(BUILT_IN.map((b) => [b.fingerprint, b]));

/**
 * `tries` is null for a time with no count on record, such as an imported best.
 * @typedef {{ rank: number, name: string, time: number, tries: number | null, ghost: string }} Row
 * `author` is the author's current racer name, null for a built-in track or an author who has left.
 * @typedef {{ top: Row[], you: Row | null, author: string | null, builtIn: boolean }} Board
 */

/**
 * A row of the list of published tracks (spec 17-01).
 * @typedef {{ code: string, mode: string, laps: number, author: string | null, builtIn: boolean, tries: number }} Listed
 */

/** @param {import("node:sqlite").DatabaseSync} db @param {() => number} now */
export function createBoards(db, now) {
  // The built-in tracks are rows of the tracks table, published, with their code and no author: a
  // row made earlier from a run's fingerprint gains its code.
  const at = now();
  const known = db.prepare(
    `INSERT INTO tracks (fingerprint, code, mode, published, seen) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT (fingerprint) DO UPDATE SET code = excluded.code,
        published = coalesce(tracks.published, excluded.published)`,
  );
  for (const b of BUILT_IN) known.run(b.fingerprint, b.code, b.mode, at, at);

  // A board reads the results with a time and a ghost on a track and laps.
  const FROM = `FROM results r
    JOIN tracks t ON t.id = r.track
    JOIN ghosts g ON g.player = r.player AND g.track = r.track AND g.layer = r.layer
      AND g.laps = r.laps`;
  const sql = {
    // A published track: its mode and the author's current racer name.
    track: db.prepare(
      `SELECT t.mode, p.name AS author FROM tracks t LEFT JOIN players p ON p.id = t.author
        WHERE t.fingerprint = ? AND t.published IS NOT NULL`,
    ),
    top: db.prepare(
      `SELECT r.entry AS ghost, p.name, r.time, r.tries ${FROM}
        JOIN players p ON p.id = r.player
        WHERE t.fingerprint = ? AND r.layer = 0 AND r.laps = ? AND r.time IS NOT NULL
        ORDER BY r.time ASC, r.saved ASC, r.entry ASC LIMIT ${SHOWN}`,
    ),
    mine: db.prepare(
      `SELECT r.entry AS ghost, p.name, r.time, r.saved, r.tries ${FROM}
        JOIN players p ON p.id = r.player
        WHERE r.player = ? AND t.fingerprint = ? AND r.layer = 0 AND r.laps = ?
          AND r.time IS NOT NULL`,
    ),
    ahead: db.prepare(
      `SELECT count(*) AS n ${FROM}
        WHERE t.fingerprint = ? AND r.layer = 0 AND r.laps = ? AND r.time IS NOT NULL
          AND (r.time < ? OR (r.time = ? AND r.saved < ?))`,
    ),
    // Only a published track's ghost is readable.
    ghost: db.prepare(
      `SELECT r.time, g.ghost, r.place ${FROM}
        WHERE r.entry = ? AND r.time IS NOT NULL AND t.published IS NOT NULL`,
    ),
    // One row per published track and laps that has a time or tries, most tried first.
    listed: db.prepare(
      `SELECT t.id, t.fingerprint, t.code, t.mode, r.laps, p.name AS author,
          sum(coalesce(r.tries, 0)) AS tries
        FROM tracks t
        JOIN results r ON r.track = t.id AND r.layer = 0
        LEFT JOIN players p ON p.id = t.author
        WHERE t.published IS NOT NULL AND r.laps BETWEEN 1 AND ${LISTED_LAPS}
          AND (r.time IS NOT NULL OR r.tries IS NOT NULL)
        GROUP BY t.id, r.laps
        ORDER BY tries DESC, t.published, t.fingerprint, r.laps`,
    ),
    timed: db.prepare(
      "SELECT track, laps FROM results WHERE player = ? AND layer = 0 AND time IS NOT NULL",
    ),
  };

  /** @type {{ at: number, rows: (Listed & { key: string })[], authors: string[] } | null} */
  let list = null;
  /** The whole list and its authors' names, read at most every 10 seconds. */
  function listed() {
    if (list && now() - list.at < CACHE) return list;
    const rows = sql.listed.all().map((r) => ({
      key: `${r.id}:${r.laps}`,
      code: String(r.code),
      mode: String(r.mode),
      laps: Number(r.laps),
      author: r.author === null ? null : String(r.author),
      builtIn: BY_FINGERPRINT.has(String(r.fingerprint)),
      tries: Number(r.tries),
    }));
    const names = new Set(rows.flatMap((r) => (r.author === null ? [] : [r.author])));
    list = { at: now(), rows, authors: [...names].sort() };
    return list;
  }

  /** @type {Map<string, { at: number, top: Row[] }>} */
  const cache = new Map();

  return {
    /**
     * A board: the top 10 and, for a known player ID, their own row with its rank. Null when the
     * track is not published (it answers like an unknown one), or A to B is asked in more than one lap.
     * @param {string} fingerprint @param {number} laps @param {string | null} [player]
     * @returns {Board | null}
     */
    read(fingerprint, laps, player = null) {
      const found = sql.track.get(fingerprint);
      if (!found || (found.mode === "aToB" && laps !== 1)) return null;
      const key = `${fingerprint}/${laps}`;
      let held = cache.get(key);
      if (!held || now() - held.at >= CACHE) {
        const rows = sql.top.all(fingerprint, laps);
        held = {
          at: now(),
          top: rows.map((r, i) => ({
            rank: i + 1,
            name: String(r.name),
            time: Number(r.time),
            tries: r.tries === null ? null : Number(r.tries),
            ghost: String(r.ghost),
          })),
        };
        cache.set(key, held);
      }
      /** @type {Row | null} */
      let you = null;
      const mine = player ? sql.mine.get(player, fingerprint, laps) : undefined;
      if (mine) {
        const ahead = sql.ahead.get(fingerprint, laps, mine.time, mine.time, mine.saved);
        you = {
          rank: Number(ahead?.n) + 1,
          name: String(mine.name),
          time: Number(mine.time),
          tries: mine.tries === null ? null : Number(mine.tries),
          ghost: String(mine.ghost),
        };
      }
      // The player's own row is never cached, so it also replaces its copy in the cached top.
      const top = you ? held.top.map((r) => (r.ghost === you?.ghost ? you : r)) : held.top;
      return {
        top,
        you,
        author: found.author === null ? null : String(found.author),
        builtIn: BY_FINGERPRINT.has(fingerprint),
      };
    },

    /**
     * One entry's ghost, as the phone sent it, with where its layout sat; null when there is none.
     * @param {string} entry
     */
    ghost(entry) {
      const row = sql.ghost.get(entry);
      if (!row) return null;
      return {
        time: Number(row.time),
        ghost: String(row.ghost),
        at: row.place
          ? /** @type {[number, number]} */ (JSON.parse(String(row.place)).slice(0, 2))
          : null,
      };
    },

    /**
     * A page of the published tracks, with whether this player has a time on each.
     * @param {string} player
     * @param {{ laps: number | null, mode: string | null, author: string | null, page: number }} query
     */
    tracks(player, { laps, mode, author, page }) {
      const wanted = author?.toLowerCase();
      const rows = listed().rows.filter(
        (r) =>
          (laps === null || r.laps === laps) &&
          (mode === null || r.mode === mode) &&
          (wanted === undefined || r.author?.toLowerCase() === wanted),
      );
      const from = (page - 1) * PAGE;
      const mine = new Set(sql.timed.all(player).map((r) => `${r.track}:${r.laps}`));
      return {
        tracks: rows.slice(from, from + PAGE).map(({ key, ...row }) => ({
          ...row,
          mine: mine.has(key),
        })),
        page,
        more: rows.length > from + PAGE,
      };
    },

    /** The names of the authors in the list, each once, in alphabetical order. */
    authors: () => listed().authors,

    /** Forget every cached board and the list: after a publish or a player's times are deleted. */
    clear: () => {
      cache.clear();
      list = null;
    },
  };
}
