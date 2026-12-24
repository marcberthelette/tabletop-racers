// My published tracks in the builder (spec 20-06): the list from the server, matched with the copies
// on this device, and what a loaded copy does when the server has a newer version.
import { readTrackId } from "../game/layers.js";
import { matchMine } from "../game/publishing.js";
import { fingerprint } from "../sync.js";

/** How long an answer is reused. */
const KEPT = 30_000;

/**
 * @typedef {import("../sync.js").MyTrack} MyTrack
 *
 * @param {{
 *   tracks: ReturnType<typeof import("../storage.js").createTracks>,
 *   published: ReturnType<typeof import("../storage.js").createPublished>,
 *   owners: ReturnType<typeof import("../storage.js").createOwners>,
 *   sync: ReturnType<typeof import("../sync.js").createSync>,
 *   player: () => string,
 *   syncing: () => boolean,
 *   now: () => number,
 *   cleared: () => void,
 *   renamed: (change: { old: string, name: string }) => void,
 *   changed: () => void,
 * }} deps `changed` redraws once a copy was renamed or the list arrived
 */
export function createMyTracks(deps) {
  const { tracks, published, owners, sync, player } = deps;
  /** @type {{ player: string, at: number, rows: MyTrack[] } | null} */
  let kept = null;
  /** One request at a time. @type {Promise<void> | null} */
  let flight = null;
  /** Tracks of mine the device does not have. @type {MyTrack[]} */
  let missing = [];
  /** The newest version of each saved copy that matches. @type {Map<string, MyTrack>} */
  let copies = new Map();
  /** Published codes of copies known to be older than the newest. */
  const older = new Set();

  const forget = () => {
    kept = null;
    missing = [];
    copies = new Map();
    older.clear();
  };

  /** Match the list with what is saved now, and keep names and marks. @param {MyTrack[]} rows */
  async function match(rows) {
    const saved = tracks.list().tracks;
    const prints = await Promise.all(
      saved.map(async (t) => ({
        id: t.id,
        prints: await Promise.all(
          [t.pub, t.code].filter((c) => typeof c === "string").map((c) => fingerprint(c)),
        ),
      })),
    );
    // A row this game cannot read is left out, and A to B while the builder hides that mode.
    const readable = rows.filter((r) => r.mode === "laps" && readTrackId(r.code).ok);
    const found = matchMine(readable, prints);
    missing = found.missing;
    copies = found.copies;
    older.clear();
    const at = player();
    for (const [id, row] of copies) {
      const t = tracks.list().tracks.find((o) => o.id === id);
      const pub = t?.pub ?? t?.code;
      if (!t || !pub || !row.versions.includes(await fingerprint(pub))) continue;
      const { renamed } = tracks.adopt(pub, row.name, id);
      if (renamed) deps.renamed(renamed);
      published.markPublished(pub);
      owners.set(pub, at, { yours: true });
      if (pub !== row.code) older.add(pub);
    }
  }

  return {
    forget,
    /**
     * Ask the server, or use a recent answer. A failure leaves what the device has.
     * @returns {Promise<void>}
     */
    refresh() {
      if (!deps.syncing()) {
        forget();
        return Promise.resolve();
      }
      flight ??= (async () => {
        const at = player();
        if (!kept || kept.player !== at || deps.now() - kept.at > KEPT) {
          if (kept && kept.player !== at) forget();
          const rows = await sync.myTracks();
          if (!rows || player() !== at) return;
          kept = { player: at, at: deps.now(), rows };
        }
        await match(kept.rows);
        deps.changed();
      })().finally(() => (flight = null));
      return flight;
    },
    /** Tracks of mine to offer in the builder's picker. */
    missing: () => (deps.syncing() && kept?.player === player() ? missing : []),
    /** The list's row for a saved copy, when it matches one. @param {string} id */
    of: (id) => copies.get(id),
    /** Whether a published code is known to be older than the newest. @param {string} code */
    stale: (code) => older.has(code),
    /**
     * Save a track of mine that the device does not have.
     * @param {string} code its newest version
     * @returns {{ ok: true, id: string } | { ok: false, reason: "full" | "failed" }}
     */
    take(code) {
      const row = missing.find((r) => r.code === code);
      if (!row) return { ok: false, reason: "failed" };
      const result = tracks.download(row.code, row.name, row.layers);
      if (!result.ok) return result;
      if (result.renamed) deps.renamed(result.renamed);
      if (result.cleared) deps.cleared();
      published.markPublished(row.code);
      owners.set(row.code, player(), { yours: true });
      missing = missing.filter((r) => r !== row);
      copies.set(result.id, row);
      return { ok: true, id: result.id };
    },
  };
}
