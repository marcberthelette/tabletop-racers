// The unique names of published tracks (spec 20-02): what a publish or a rename would do, asked
// first so a refusal writes nothing, then the writes. Calls are synchronous, so nothing comes
// between asking and writing; the caller holds the transaction.
import { surfacesOf } from "../src/game/layers.js";
import { freeName, readTrackName } from "../src/game/track-names.js";
import { codeFields } from "./boards.js";

/**
 * @typedef {[status: number, error: string, extra?: Record<string, unknown>]} Refused
 * `change` is false when the call would change nothing.
 * @typedef {{ refused: Refused } | { change: false }
 *   | { change: true, name: string | null, named: number | null }} Plan
 */

/** @param {import("node:sqlite").DatabaseSync} db @param {() => number} random */
export function createNames(db, random) {
  const sql = {
    layout: db.prepare(
      `SELECT t.id, t.published, t.named, t.code, t.layers, n.name, n.name_key, n.current,
          CASE WHEN n.id IS NULL THEN t.author ELSE n.author END AS author,
          p.name AS authorName
        FROM tracks t LEFT JOIN names n ON n.id = t.named
          LEFT JOIN players p ON p.id = CASE WHEN n.id IS NULL THEN t.author ELSE n.author END
        WHERE t.fingerprint = ?`,
    ),
    holder: db.prepare("SELECT id FROM names WHERE name_key = ?"),
    taken: db.prepare("SELECT name_key FROM names"),
    add: db.prepare("INSERT INTO names (name, name_key, author, current) VALUES (?, ?, ?, ?)"),
    join: db.prepare("UPDATE tracks SET named = ?, author = ? WHERE id = ?"),
    newest: db.prepare("UPDATE names SET current = ? WHERE id = ?"),
    rename: db.prepare("UPDATE names SET name = ?, name_key = ? WHERE id = ?"),
    mine: db.prepare(
      `SELECT n.id, n.name, c.code, c.mode, c.layers, c.fingerprint AS newest, v.fingerprint AS version
        FROM names n
        JOIN tracks c ON c.id = n.current
        JOIN tracks v ON v.named = n.id
        WHERE n.author = ?
        ORDER BY n.name_key, v.id`,
    ),
  };

  const free = () =>
    freeName(
      random,
      sql.taken.all().map((r) => String(r.name_key)),
    );

  /** @param {string} name @param {number | null} mine the named track that may hold it */
  const takenBy = (name, mine) => {
    const holder = sql.holder.get(name.toLowerCase());
    return holder !== undefined && holder.id !== mine;
  };
  /** @returns {{ refused: Refused }} */
  const taken = () => ({ refused: [409, "taken", { suggestion: free() }] });

  /** A published layout's row; null when the layout is unknown or not published. @param {string} fingerprint */
  const published = (fingerprint) => {
    const row = sql.layout.get(fingerprint);
    return row && row.published !== null ? row : null;
  };

  return {
    published,

    /**
     * The named tracks a player is the author of, by name, each at its newest version (spec 20-05).
     * One that a built-in now matches is left out.
     * @param {string} player @param {(fingerprint: string) => boolean} isBuiltIn
     * @param {boolean} surfaced whether surfaced tracks are wanted too (spec 27-07)
     */
    mine(player, isBuiltIn, surfaced) {
      /** @type {Map<unknown, { name: string, code: string, surfaces?: string, mode: string,
       *   layers: string, versions: string[] }>} */
      const tracks = new Map();
      for (const r of sql.mine.all(player)) {
        if (isBuiltIn(String(r.newest))) continue;
        if (!surfaced && surfacesOf(String(r.code)) !== "") continue;
        let track = tracks.get(r.id);
        if (!track) {
          track = {
            name: String(r.name),
            ...codeFields(r.code),
            mode: String(r.mode),
            layers: String(r.layers),
            versions: [],
          };
          tracks.set(r.id, track);
        }
        track.versions.push(String(r.version));
      }
      return [...tracks.values()];
    },

    /**
     * What a publish would do: with `of`, a new version of that named track; without it, a first
     * publish, or nothing for a layout already published.
     * @param {string} fingerprint @param {string} player
     * @param {{ name: unknown, of: string | undefined, surfaces: string }} ask `of` is a version's
     *   fingerprint
     * @param {(fingerprint: string) => boolean} isBuiltIn
     * @returns {Plan}
     */
    publish(fingerprint, player, { name, of, surfaces }, isBuiltIn) {
      const target = published(fingerprint);
      if (of === undefined && (target || isBuiltIn(fingerprint))) return { change: false };
      if (name !== undefined && readTrackName(name) === null) {
        return { refused: [400, "bad name"] };
      }
      const wanted = name === undefined ? null : String(name).trim();
      if (of === undefined) {
        if (wanted !== null && takenBy(wanted, null)) return taken();
        return { change: true, name: wanted ?? free(), named: null };
      }
      const base = isBuiltIn(of) ? null : published(of);
      if (!base || base.named === null) return { refused: [404, "no track"] };
      const named = Number(base.named);
      if (base.author !== player) return { refused: [403, "not author"] };
      // One name's versions all have the same surfaces, so an older game never meets one (spec 27-07).
      if (surfacesOf(String(base.code)) !== surfaces) return { refused: [400, "bad surfaces"] };
      if (isBuiltIn(fingerprint)) {
        return { refused: [409, "exists", { name: null, author: null }] };
      }
      if (target && target.named !== null && target.named !== named) {
        return {
          refused: [409, "exists", { name: target.name, author: target.authorName }],
        };
      }
      if (wanted !== null && takenBy(wanted, named)) return taken();
      const same = wanted === null || wanted === base.name;
      if (target && target.named === named && base.current === target.id && same) {
        return { change: false };
      }
      return { change: true, name: same ? null : wanted, named };
    },

    /**
     * Write what `publish` planned, on the layout's row, which is published by now.
     * @param {Extract<Plan, { change: true }>} plan @param {number} track @param {string} player
     */
    write({ name, named }, track, player) {
      if (named === null) {
        const key = String(name).toLowerCase();
        const { lastInsertRowid } = sql.add.run(name, key, player, track);
        sql.join.run(lastInsertRowid, player, track);
        return;
      }
      sql.join.run(named, player, track);
      sql.newest.run(track, named);
      if (name !== null) sql.rename.run(name, name.toLowerCase(), named);
    },

    /**
     * What a rename would do, and the write that does it.
     * @param {string | null} fingerprint any version of the track; null for a built-in or no key
     * @param {string} player @param {unknown} name
     * @returns {{ refused: Refused } | { change: boolean, name: string, write: () => void }}
     */
    rename(fingerprint, player, name) {
      if (readTrackName(name) === null) return { refused: [400, "bad name"] };
      const wanted = String(name).trim();
      const row = fingerprint === null ? null : published(fingerprint);
      if (!row || row.named === null) return { refused: [404, "no track"] };
      const named = Number(row.named);
      if (row.author !== player) return { refused: [403, "not author"] };
      if (takenBy(wanted, named)) return taken();
      return {
        change: wanted !== row.name,
        name: wanted,
        write: () => void sql.rename.run(wanted, wanted.toLowerCase(), named),
      };
    },
  };
}
