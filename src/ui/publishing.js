// Publish, Publish as and Rename (spec 20-04): what a saved track is offered, whose it is, the
// questions asked first, and what the phone keeps once the server has said yes. The rules of what is
// offered are in src/game/publishing.js.
import { publishActions } from "../game/publishing.js";
import { waypointsOf, writeLayers } from "../game/layers.js";
import { checkTrack } from "../game/track.js";
import { ask } from "./dialog.js";

/**
 * @typedef {import("../storage.js").SavedTrack} SavedTrack
 * What the name card answers: `taken` keeps it open with that name chosen; `message` closes it.
 * @typedef {{ taken: string } | { message: string | null }} Named
 * @typedef {(card: { title: string, button: string, name: string, note?: string,
 *   done: (name: string) => Promise<Named> }) => Promise<string | null>} NameCard
 *
 * @typedef {{
 *   tracks: ReturnType<typeof import("../storage.js").createTracks>,
 *   published: ReturnType<typeof import("../storage.js").createPublished>,
 *   owners: ReturnType<typeof import("../storage.js").createOwners>,
 *   sync: ReturnType<typeof import("../sync.js").createSync>,
 *   player: () => string,
 *   syncing: () => boolean,
 *   hasBest: (code: string, mode: import("../game/track.js").Mode) => boolean,
 *   openAccount: (note: string) => void,
 *   renamed: (change: { old: string, name: string }) => void,
 *   changed: (code: string) => void,
 *   stale: (code: string) => boolean,
 * }} Deps `changed` redraws once something was published or renamed; `stale` says a published
 *   layout is known to be older than its track's newest
 */

const NOT_PUBLISHED = "Not published: try again later";
const NOT_RENAMED = "Not renamed: try again later";
const NOT_AUTHOR = "Only its author can change this track";

/**
 * What the player reads when the server did not do it.
 * @param {import("../sync.js").NotDone} result @param {string} fallback
 */
const why = (result, fallback) => {
  if (result.reason === "exists") {
    return result.name
      ? `Already published: ${result.name}`
      : "Already published by Tabletop Racers";
  }
  if (result.reason === "notAuthor") return NOT_AUTHOR;
  if (result.reason === "noTrack") return fallback.split(":")[0];
  return fallback;
};

/** @param {Deps} deps */
export function createPublishing(deps) {
  const { tracks, published, owners, sync, player } = deps;
  /** One publish or rename at a time. */
  let busy = false;
  /** The question in flight for a published code. @type {Map<string, Promise<string>>} */
  const asking = new Map();

  /** @param {string} id */
  const find = (id) => tracks.list().tracks.find((t) => t.id === id);
  /** @param {SavedTrack} t */
  const yoursOf = (t) => (t.pub ? (owners.get(t.pub, player())?.yours ?? null) : null);
  /** @param {SavedTrack} t */
  const shared = (t) => ({
    pub: t.pub ?? null,
    code: t.code,
    yours: yoursOf(t),
    raceable: checkTrack(t.track, t.mode).ok,
    best: t.code !== null && deps.hasBest(t.code, t.mode),
    fromLink: t.from === "link",
    published: t.code !== null && published.published(t.code),
  });
  /** @param {string} id */
  const actions = (id) => {
    const t = find(id);
    // One with old items is offered nothing until it is saved (spec 30-08).
    return t && !t.retired
      ? publishActions(shared(t))
      : { publish: null, publishAs: false, rename: false };
  };

  /**
   * Ask who a saved track's published layout belongs to; it never publishes. What the server says
   * is kept. "failed", "gone" (no longer published) or "known".
   * @param {string} id @returns {Promise<string>}
   */
  function askOwner(id) {
    const t = find(id);
    const pub = t?.pub;
    if (!pub || !deps.syncing()) return Promise.resolve("failed");
    const at = player();
    const key = `${at} ${pub}`;
    let flight = asking.get(key);
    if (!flight) {
      flight = (async () => {
        const answer = await sync.ask(pub);
        if (!answer.ok) {
          if (answer.reason !== "noTrack") return "failed";
          tracks.unlink(id);
          published.unmark(pub);
          deps.changed(pub);
          return "gone";
        }
        // A built-in answer has no name: nothing is kept.
        if (answer.name === null) return "known";
        owners.set(pub, at, { yours: answer.yours });
        take(pub, answer.name, id);
        if (!answer.yours && find(id)?.code !== pub) tracks.unlink(id);
        deps.changed(pub);
        return "known";
      })().finally(() => asking.delete(key));
      asking.set(key, flight);
    }
    return flight;
  }

  /** A saved track takes a published name. @param {string} code @param {string} name @param {string} id */
  function take(code, name, id) {
    const { renamed } = tracks.adopt(code, name, id);
    if (renamed) deps.renamed(renamed);
  }

  /**
   * Keep what the server did: the published mark, the name, the link and whose it is.
   * @param {string} id @param {string} code the layout now published
   * @param {string | null} name @param {boolean} yours @param {string} at the player who asked
   */
  function record(id, code, name, yours, at) {
    published.markPublished(code);
    if (name !== null) {
      take(code, name, id);
      owners.set(code, at, { yours });
    }
    deps.changed(code);
  }

  /**
   * Send a publish and keep what it did. A taken name comes back as `taken`.
   * @param {string} id @param {string} code @param {{ name?: string, of?: string }} how
   * @returns {Promise<Named>}
   */
  async function send(id, code, how) {
    const at = player();
    const t = find(id);
    const layers = waypointsOf((t && writeLayers(t.track, t.mode)) ?? "");
    const result = await sync.publish(code, { ...how, layers });
    if (!result.ok) {
      if (result.reason === "taken") return { taken: result.suggestion };
      return { message: why(result, NOT_PUBLISHED) };
    }
    record(id, code, result.name, result.yours, at);
    // The server judges them by the published waypoints now, so the times go up again.
    tracks.forgetSynced(code);
    void sync.pump();
    if (how.of !== undefined) return { message: "Published the new version" };
    if (!result.already) return { message: "Published: anyone can now race it" };
    const by = result.builtIn ? "Tabletop Racers" : (result.author ?? "a former racer");
    return { message: `Already published by ${by}` };
  }

  /** The question before a new version. @param {SavedTrack} t */
  const versionQuestion = (t) =>
    t.pub && deps.stale(t.pub)
      ? "This replaces a newer version. Publish?"
      : `Publish ${t.name} as a new version? It starts an empty board`;

  /**
   * Run one publish or rename; a second tap meanwhile does nothing.
   * @param {() => Promise<string | null>} action @returns {Promise<string | null>}
   */
  const once = async (action) => {
    if (busy) return null;
    busy = true;
    try {
      return await action();
    } finally {
      busy = false;
    }
  };

  /**
   * Whose the track is, asked now if the phone does not know. Null when it may go on, else what to
   * tell the player.
   * @param {string} id @param {string} failed
   */
  const known = async (id, failed) => {
    const t = find(id);
    if (!t?.pub || yoursOf(t) !== null) return null;
    const result = await askOwner(id);
    if (result === "failed") return failed;
    if (result === "gone") return failed.split(":")[0];
    return null;
  };

  return {
    actions,
    askOwner,

    /** Whose a saved track's published layout is; null while unknown. @param {string} id */
    yours(id) {
      const t = find(id);
      return t ? yoursOf(t) : null;
    },

    /**
     * Publish a saved track: a first publish under its name, or a new version after asking.
     * @param {string} id
     * @param {NameCard | null} card opens to pick another name when this one is taken
     * @param {{ asked?: boolean }} [options] `asked`: the player has already said yes
     * @returns {Promise<string | null>} what to tell the player, or null when nothing happened
     */
    publish: (id, card, { asked = false } = {}) =>
      once(async () => {
        if (!deps.syncing()) {
          deps.openAccount("Turn Sync on to publish");
          return null;
        }
        const unknown = await known(id, NOT_PUBLISHED);
        if (unknown) return unknown;
        const t = find(id);
        if (!t || t.code === null) return NOT_PUBLISHED;
        const { publish } = actions(id);
        const code = t.code;
        if (publish === null) return t.pub && yoursOf(t) === false ? NOT_AUTHOR : NOT_PUBLISHED;
        if (publish === "version") {
          if (!asked && !(await ask(versionQuestion(t), "Publish", "Cancel"))) return null;
          const done = await send(id, code, { of: /** @type {string} */ (t.pub) });
          return "message" in done ? done.message : NOT_PUBLISHED;
        }
        const done = await send(id, code, { name: t.name });
        if ("message" in done) return done.message;
        if (!card) return "That name is taken: publish from the Track Builder";
        return card({
          title: "Publish as",
          button: "Publish",
          name: done.taken,
          note: "That name is taken",
          done: (name) => send(id, code, { name }),
        });
      }),

    /**
     * Publish a changed track of the player's as a new one, under a new name.
     * @param {string} id @param {NameCard} card @param {string} name offered first
     * @returns {Promise<string | null>}
     */
    publishAs: (id, card, name) =>
      once(async () => {
        if (!deps.syncing()) {
          deps.openAccount("Turn Sync on to publish");
          return null;
        }
        const code = find(id)?.code;
        if (!code || !actions(id).publishAs) return NOT_PUBLISHED;
        return card({
          title: "Publish as",
          button: "Publish",
          name,
          done: (picked) => send(id, code, { name: picked }),
        });
      }),

    /**
     * Rename the author's published track; with changed tiles, publishing them under the new name.
     * @param {string} id @param {NameCard} card
     * @returns {Promise<string | null>}
     */
    rename: (id, card) =>
      once(async () => {
        if (!deps.syncing()) return "Turn Sync on to rename";
        const unknown = await known(id, NOT_RENAMED);
        if (unknown) return unknown;
        const t = find(id);
        if (!t?.pub) return "Not renamed";
        if (yoursOf(t) === false) return NOT_AUTHOR;
        const pub = t.pub;
        const version = actions(id).publish === "version";
        const code = /** @type {string} */ (t.code);
        return card({
          title: "Rename",
          button: "Rename",
          name: t.name,
          done: async (name) => {
            if (version) {
              if (!(await ask(versionQuestion(t), "Publish", "Cancel"))) return { message: null };
              const done = await send(id, code, { name, of: pub });
              return "message" in done && done.message === NOT_PUBLISHED
                ? { message: NOT_RENAMED }
                : done;
            }
            const at = player();
            const result = await sync.renameTrack(pub, name);
            if (!result.ok) {
              if (result.reason === "taken") return { taken: result.suggestion };
              return { message: why(result, NOT_RENAMED) };
            }
            take(pub, result.name, id);
            owners.set(pub, at, { yours: true });
            deps.changed(pub);
            return { message: "Renamed" };
          },
        });
      }),
  };
}
