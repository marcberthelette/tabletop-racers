// The leaderboard of the built-in tracks (spec 09-02): who is on a board and in what order, a
// player's own rank, and one board entry's ghost. Only a valid run is an entry (spec 09-07). The top 10 is cached for 10 seconds; a player's own rank never is.
import { createHash } from "node:crypto";
import { plainCode, surfacesOf, trackId } from "../src/game/layers.js";
import { TRACKS } from "../src/game/tracks.js";

/** How long a board's top 10 is kept before it is read again. */
const CACHE = 10_000;
/** Rows of the list a page, and the most laps it shows: what the menu offers. */
const PAGE = 20;
const LISTED_LAPS = 5;
/** The most views of the list kept at once. */
const VIEWS = 100;
const SHOWN = 10;

/** The fingerprint of a track: the SHA-256 of its code in URL-safe base64. @param {string} code */
export const fingerprintOfCode = (code) => createHash("sha256").update(code).digest("base64url");

/**
 * The built-in tracks as the server knows them: `code` is the track's id (spec 40-01), its code and
 * its surfaces when it has any, and the fingerprint is that id's.
 * @param {typeof TRACKS} tracks
 */
export const builtInsOf = (tracks) =>
  tracks.map((t) => {
    const code = trackId(t.track, t.mode);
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
/** Those of `src/game/tracks.js`. */
export const BUILT_IN = builtInsOf(TRACKS);

/**
 * `tries` is null for a time with no count on record, such as an imported best.
 * @typedef {{ rank: number, name: string, time: number, tries: number | null, ghost: string }} Row
 * `author` is the author's current racer name, null for a built-in track or an author who has left.
 * `name` is the published name, null for a built-in track.
 * @typedef {{ top: Row[], you: Row | null, author: string | null, builtIn: boolean, name: string | null,
 *   layers: string }} Board
 */

/**
 * A row of the list of published tracks (spec 17-01). `surfaces` is only on a surfaced one.
 * @typedef {{ code: string, mode: string, laps: number, author: string | null, builtIn: boolean, name: string | null,
 *   layers: string, tries: number, surfaces?: string }} Listed
 */

/**
 * The code of a stored row as the calls answer it: the plain code, and the surfaces of a surfaced
 * track apart (spec 27-07), so the stored id never leaves the server.
 * @param {unknown} stored
 */
export const codeFields = (stored) => {
  const id = String(stored);
  const surfaces = surfacesOf(id);
  return { code: plainCode(id), ...(surfaces !== "" && { surfaces }) };
};

/** A stored ghost as the calls answer it. @param {Record<string, unknown> | undefined} row */
const ghostOf = (row) =>
  row
    ? {
        time: Number(row.time),
        ghost: String(row.ghost),
        at: row.place
          ? /** @type {[number, number]} */ (JSON.parse(String(row.place)).slice(0, 2))
          : null,
      }
    : null;

/**
 * Take the author, name and gates from the rows of built-in tracks a player published before the
 * server knew them (spec 40-01). A name with other versions stays theirs, at the newest of them.
 * @param {import("node:sqlite").DatabaseSync} db @param {ReturnType<typeof builtInsOf>} builtIns
 */
function disown(db, builtIns) {
  const row = db.prepare("SELECT id, named FROM tracks WHERE fingerprint = ?");
  const clear = db.prepare(
    "UPDATE tracks SET author = NULL, named = NULL, layers = '' WHERE id = ?",
  );
  const current = db.prepare("SELECT id FROM names WHERE id = ? AND current = ?");
  const newest = db.prepare(
    "SELECT id FROM tracks WHERE named = ? ORDER BY published DESC, id DESC LIMIT 1",
  );
  const move = db.prepare("UPDATE names SET current = ? WHERE id = ?");
  const free = db.prepare("DELETE FROM names WHERE id = ?");
  for (const b of builtIns) {
    const found = row.get(b.fingerprint);
    if (!found) continue;
    clear.run(found.id);
    if (found.named === null || !current.get(found.named, found.id)) continue;
    const next = newest.get(found.named);
    if (next) move.run(next.id, found.named);
    else free.run(found.named);
  }
}

/**
 * @param {import("node:sqlite").DatabaseSync} db @param {() => number} now
 * @param {ReturnType<typeof builtInsOf>} [builtIns]
 */
export function createBoards(db, now, builtIns = BUILT_IN) {
  const BY_FINGERPRINT = new Map(builtIns.map((b) => [b.fingerprint, b]));
  /** A built-in keeps its own name, which the game knows. */
  const nameOf = (/** @type {string} */ fingerprint, /** @type {unknown} */ name) =>
    BY_FINGERPRINT.has(fingerprint) || typeof name !== "string" ? null : name;

  // The built-in tracks are rows of the tracks table, published, with their code and no author: a
  // row made earlier from a run's fingerprint gains its code.
  const at = now();
  const known = db.prepare(
    `INSERT INTO tracks (fingerprint, code, mode, published, seen) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT (fingerprint) DO UPDATE SET code = excluded.code,
        published = coalesce(tracks.published, excluded.published)`,
  );
  db.exec("BEGIN IMMEDIATE");
  try {
    for (const b of builtIns) known.run(b.fingerprint, b.code, b.mode, at, at);
    disown(db, builtIns);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }

  // A board reads the results with a time and a ghost on a track and laps.
  const FROM = `FROM results r
    JOIN tracks t ON t.id = r.track
    JOIN ghosts g ON g.player = r.player AND g.track = r.track AND g.layer = r.layer
      AND g.laps = r.laps`;
  // The author of a named track is its name's (spec 20-02), else the track's own.
  const AUTHOR = "CASE WHEN n.id IS NULL THEN t.author ELSE n.author END";
  // The list's rows: one per published track and laps the menu offers with a time or tries, only
  // the newest version of a named track; and one for a newest version nobody has raced yet.
  const LISTED = `WITH listed AS (
    SELECT t.id, t.fingerprint, t.code, t.mode, t.published, r.laps, p.name AS author,
        n.name, t.layers, sum(coalesce(r.tries, 0)) AS tries
      FROM tracks t
      JOIN results r ON r.track = t.id AND r.layer = 0
      LEFT JOIN names n ON n.id = t.named
      LEFT JOIN players p ON p.id = ${AUTHOR}
      WHERE t.published IS NOT NULL AND (n.id IS NULL OR n.current = t.id)
        AND r.laps BETWEEN 1 AND ${LISTED_LAPS}
        AND (r.time IS NOT NULL OR r.tries IS NOT NULL)
      GROUP BY t.id, r.laps
    UNION ALL
    SELECT t.id, t.fingerprint, t.code, t.mode, t.published,
        CASE t.mode WHEN 'aToB' THEN 1 ELSE 3 END, p.name, n.name, t.layers, 0
      FROM names n
      JOIN tracks t ON t.id = n.current
      LEFT JOIN players p ON p.id = n.author
      WHERE NOT EXISTS (SELECT 1 FROM results r WHERE r.track = t.id AND r.layer = 0
        AND r.laps BETWEEN 1 AND ${LISTED_LAPS} AND (r.time IS NOT NULL OR r.tries IS NOT NULL))
  )`;
  const sql = {
    // A published track: its mode, its name and the author's current racer name.
    track: db.prepare(
      `SELECT t.mode, t.layers, n.name, p.name AS author FROM tracks t
        LEFT JOIN names n ON n.id = t.named
        LEFT JOIN players p ON p.id = ${AUTHOR}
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
    // The player's own, on any track, published or not (spec 18-01).
    ownGhost: db.prepare(
      `SELECT r.time, g.ghost, r.place ${FROM}
        WHERE r.player = ? AND t.fingerprint = ? AND r.layer = 0 AND r.laps = ?
          AND r.time IS NOT NULL`,
    ),
    // Most tried first. One page only, one row more to know whether there is another: loading the
    // whole list to show 20 rows took longer than the call may.
    listed: db.prepare(
      `${LISTED} SELECT * FROM listed
        WHERE (:laps IS NULL OR laps = :laps)
          AND (:mode IS NULL OR mode = :mode)
          AND (:author IS NULL OR author = :author COLLATE NOCASE)
          AND (:surfaced = 1 OR instr(code, '.') = 0)
        ORDER BY tries DESC, published, fingerprint, laps
        LIMIT ${PAGE + 1} OFFSET :skip`,
    ),
    authors: db.prepare(
      `${LISTED} SELECT DISTINCT author FROM listed
        WHERE author IS NOT NULL AND (:surfaced = 1 OR instr(code, '.') = 0) ORDER BY author`,
    ),
    timed: db.prepare(
      "SELECT track, laps FROM results WHERE player = ? AND layer = 0 AND time IS NOT NULL",
    ),
  };

  /** Pages of the list and the authors' names, each read at most every 10 seconds. */
  /** @type {Map<string, { at: number, value: any }>} */
  const views = new Map();
  /** @template T @param {string} key @param {() => T} read @returns {T} */
  function view(key, read) {
    const held = views.get(key);
    if (held && now() - held.at < CACHE) return held.value;
    // A caller can ask for any page or name: what is kept stays small.
    if (views.size >= VIEWS) views.clear();
    const value = read();
    views.set(key, { at: now(), value });
    return value;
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
        name: nameOf(fingerprint, found.name),
        layers: String(found.layers),
      };
    },

    /**
     * One entry's ghost, as the phone sent it, with where its layout sat; null when there is none.
     * @param {string} entry
     */
    ghost: (entry) => ghostOf(sql.ghost.get(entry)),

    /**
     * The same for a player's own time there, on any track; null when there is none.
     * @param {string} player @param {string} fingerprint @param {number} laps
     */
    ownGhost: (player, fingerprint, laps) => ghostOf(sql.ownGhost.get(player, fingerprint, laps)),

    /**
     * A page of the published tracks, with whether this player has a time on each.
     * @param {string} player
     * @param {{ laps: number | null, mode: string | null, author: string | null, page: number,
     *   surfaced?: boolean }} query `surfaced` lists surfaced tracks too
     */
    tracks(player, { laps, mode, author, page, surfaced = false }) {
      const wanted = author?.toLowerCase() ?? null;
      const skip = (page - 1) * PAGE;
      const rows = view(JSON.stringify([laps, mode, wanted, page, surfaced]), () =>
        sql.listed.all({ laps, mode, author: wanted, skip, surfaced: Number(surfaced) }),
      );
      const mine = new Set(sql.timed.all(player).map((r) => `${r.track}:${r.laps}`));
      return {
        tracks: rows.slice(0, PAGE).map((r) => ({
          ...codeFields(r.code),
          mode: String(r.mode),
          laps: Number(r.laps),
          author: r.author === null ? null : String(r.author),
          builtIn: BY_FINGERPRINT.has(String(r.fingerprint)),
          name: nameOf(String(r.fingerprint), r.name),
          layers: String(r.layers),
          tries: Number(r.tries),
          mine: mine.has(`${r.id}:${r.laps}`),
        })),
        page,
        more: rows.length > PAGE,
      };
    },

    /** The names of the authors in the list, each once, in alphabetical order. */
    authors: (surfaced = false) =>
      view(`authors ${surfaced}`, () =>
        sql.authors.all({ surfaced: Number(surfaced) }).map((r) => String(r.author)),
      ),

    /** Forget every cached board and the list: after a publish or a player's times are deleted. */
    clear: () => {
      cache.clear();
      views.clear();
    },
  };
}
