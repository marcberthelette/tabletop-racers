// Best times and saved tracks, kept only in this browser and never sent anywhere. The one place
// the game reads or writes storage. Every key starts with the game's name: on github.io all of
// the owner's sites share one storage (spec 02-03).
import { cleanName, copyName, nameKey, sameTiles } from "./game/builder.js";
import { isFaster, readGhost, writeGhost, writeSamples } from "./game/ghost.js";
import { VERSION, readTrack, writeTrack } from "./game/track.js";
import { TRACKS } from "./game/tracks.js";

/** @typedef {import("./game/track.js").Track} Track */
/** @typedef {import("./game/track.js").Mode} Mode */

const PREFIX = "tabletop-racers:";

/**
 * @param {string} track the built-in track's id
 * @param {import("./game/track.js").Mode} mode
 * @param {number} laps
 */
export const bestKey = (track, mode, laps) => `${PREFIX}best:${track}:${mode}:${laps}`;

/** @typedef {Pick<Storage, "getItem" | "setItem">} Store */

/** @param {string | null} text a saved best: a whole number of steps, or anything else as none */
const parse = (text) => (text !== null && /^[1-9]\d*$/.test(text) ? Number(text) : null);

/**
 * @param {() => Store} open gives the storage; it may throw, as browsers do when storage is off
 */
export function createBests(open) {
  return {
    /** @param {string} key @returns {number | null} */
    get(key) {
      try {
        return parse(open().getItem(key));
      } catch {
        return null;
      }
    },
    /**
     * Record a finish. With storage that cannot be used there is no best, and nothing is new.
     * @param {string} key
     * @param {number} time
     * @returns {{ best: number | null, isNew: boolean }}
     */
    finish(key, time) {
      try {
        const store = open();
        const best = parse(store.getItem(key));
        if (best !== null && best <= time) return { best, isNew: false };
        store.setItem(key, String(time));
        return { best: time, isNew: true };
      } catch {
        return { best: null, isNew: false };
      }
    },
  };
}

/** The most tracks a player can save. */
export const MAX_TRACKS = 50;
const TRACK = `${PREFIX}track:`;
const MODES = ["laps", "aToB"];

/** The track id a saved track's best times are kept under. @param {string} id */
export const savedTrackId = (id) => `saved-${id}`;

/**
 * @typedef {Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">} TrackStore
 * @typedef {{ id: string, name: string, mode: Mode, track: Track }} SavedTrack
 * @typedef {"name" | "taken" | "full" | "newer" | "failed"} Refusal
 * @typedef {{ ok: true, id: string, cleared: boolean } | { ok: false, reason: Refusal }} SaveResult
 */

/**
 * One saved entry: a track, one written by a newer version of the game, or one that cannot be read.
 * @param {string} text
 * @returns {{ kind: "track", name: string, mode: Mode, track: Track } | { kind: "newer" | "broken" }}
 */
function readEntry(text) {
  const broken = { kind: /** @type {const} */ ("broken") };
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return broken;
  }
  if (typeof data !== "object" || data === null) return broken;
  if (typeof data.version === "number" && data.version > VERSION) return { kind: "newer" };
  const read = readTrack(text);
  const name = typeof data.name === "string" ? cleanName(data.name) : null;
  if (!read.ok || name === null || !MODES.includes(data.mode)) return broken;
  return { kind: "track", name, mode: data.mode, track: read.track };
}

/** @param {TrackStore} store @param {string} prefix */
const keysStarting = (store, prefix) => {
  const keys = [];
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i);
    if (key?.startsWith(prefix)) keys.push(key);
  }
  return keys;
};

/** @param {TrackStore} store */
function scan(store) {
  /** @type {SavedTrack[]} */
  const tracks = [];
  /** @type {string[]} */
  const broken = [];
  /** @type {string[]} */
  const newer = [];
  for (const key of keysStarting(store, TRACK)) {
    const entry = readEntry(store.getItem(key) ?? "");
    if (entry.kind === "track") {
      const { name, mode, track } = entry;
      tracks.push({ id: key.slice(TRACK.length), name, mode, track });
    } else (entry.kind === "newer" ? newer : broken).push(key);
  }
  tracks.sort((a, b) => a.name.localeCompare(b.name));
  return { tracks, broken, newer };
}

/** @param {TrackStore} store @param {string} id */
const bestsOf = (store, id) => keysStarting(store, `${PREFIX}best:${savedTrackId(id)}:`);
/** The ghosts of a saved track. The trailing colon keeps track `a` from matching track `ab`. @param {TrackStore} store @param {string} id */
const ghostsOf = (store, id) => keysStarting(store, `${GHOST}${savedTrackId(id)}:`);

const randomId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/**
 * The player's saved tracks. Every rule is checked against storage at the moment it is used, so
 * two tabs saving the same track leave the last save.
 * @param {() => TrackStore} open gives the storage; it may throw, as browsers do when storage is off
 * @param {() => string} [newId] a new track's id
 */
export function createTracks(open, newId = randomId) {
  const builtInNames = TRACKS.map((t) => nameKey(t.name));
  /** @param {Refusal} reason @returns {SaveResult} */
  const refuse = (reason) => ({ ok: false, reason });

  /**
   * Save a track, new when it has no id. Unfinished tracks are saved too.
   * @param {{ id?: string, name: string, mode: Mode, track: Track }} entry
   * @returns {SaveResult}
   */
  function save({ id, name, mode, track }) {
    const clean = cleanName(name);
    if (clean === null) return refuse("name");
    try {
      const store = open();
      const { tracks, newer } = scan(store);
      if (id !== undefined && newer.includes(TRACK + id)) return refuse("newer");
      const others = tracks.filter((t) => t.id !== id);
      const taken = [...builtInNames, ...others.map((t) => nameKey(t.name))];
      if (taken.includes(nameKey(clean))) return refuse("taken");
      const before = tracks.find((t) => t.id === id);
      if (!before && others.length >= MAX_TRACKS) return refuse("full");
      const saved = id ?? newId();
      const text = JSON.stringify({ ...JSON.parse(writeTrack(track)), name: clean, mode });
      store.setItem(TRACK + saved, text);
      const cleared = before !== undefined && !sameTiles(before.track, track);
      if (cleared) {
        for (const key of [...bestsOf(store, saved), ...ghostsOf(store, saved)])
          store.removeItem(key);
      }
      return { ok: true, id: saved, cleared };
    } catch {
      return refuse("failed");
    }
  }

  return {
    save,

    /** @returns {{ tracks: SavedTrack[], broken: string[], newer: number }} */
    list() {
      try {
        const { tracks, broken, newer } = scan(open());
        return { tracks, broken, newer: newer.length };
      } catch {
        return { tracks: [], broken: [], newer: 0 };
      }
    },

    /**
     * Save a copy under the next free name: "Short loop copy".
     * @param {{ name: string, mode: Mode, track: Track }} from
     */
    copy({ name, mode, track }) {
      const names = [...builtInNames, ...this.list().tracks.map((t) => nameKey(t.name))];
      return save({ name: copyName(name, names), mode, track });
    },

    /**
     * Whether saving these tiles would clear best times: the tiles differ from the saved ones
     * and there is a best time to lose.
     * @param {string} id @param {Track} track
     */
    clearsBests(id, track) {
      try {
        const store = open();
        const before = scan(store).tracks.find((t) => t.id === id);
        return !!before && !sameTiles(before.track, track) && bestsOf(store, id).length > 0;
      } catch {
        return false;
      }
    },

    /** Delete a track and its best times. @param {string} id */
    remove(id) {
      try {
        const store = open();
        for (const key of [TRACK + id, ...bestsOf(store, id), ...ghostsOf(store, id)]) {
          store.removeItem(key);
        }
        return true;
      } catch {
        return false;
      }
    },

    /** Delete the entries that cannot be read; never those of a newer version. */
    removeBroken() {
      try {
        const store = open();
        for (const key of scan(store).broken) store.removeItem(key);
        return true;
      } catch {
        return false;
      }
    },
  };
}

/** All ghosts together: about 1 MB, counted as the length of their entries' text (spec 04-01). */
export const GHOST_LIMIT = 1_000_000;
const GHOST = `${PREFIX}ghost:`;
const CLOCK = `${PREFIX}ghost-clock`;

/**
 * @param {string} track the built-in track's id, or `saved-<id>`
 * @param {Mode} mode
 * @param {number} laps
 */
export const ghostKey = (track, mode, laps) => `${GHOST}${track}:${mode}:${laps}`;

/** @param {TrackStore} store */
const readClock = (store) => {
  const text = store.getItem(CLOCK);
  return text !== null && /^\d+$/.test(text) ? Number(text) : 0;
};

/**
 * The player's best runs as ghosts, one entry for each track, mode and laps. Every rule is checked
 * against storage at the moment it is used. Nothing here throws: a ghost that cannot be kept or
 * read is no ghost.
 * @param {() => TrackStore} open gives the storage; it may throw
 * @param {number} [limit] the room for all ghosts together
 */
export function createGhosts(open, limit = GHOST_LIMIT) {
  return {
    /**
     * The ghost to race against, if there is one, marking it as raced just now.
     * @param {string} key
     * @returns {import("./game/ghost.js").Ghost | null}
     */
    start(key) {
      try {
        const store = open();
        const entry = readGhost(store.getItem(key) ?? "");
        if (entry.kind !== "ghost") return null;
        const { time, samples } = entry;
        try {
          const clock = readClock(store) + 1;
          store.setItem(CLOCK, String(clock));
          store.setItem(key, writeGhost({ time, samples }, clock));
        } catch {
          // The ghost still plays; it only keeps its older place in the order.
        }
        return { time, samples };
      } catch {
        return null;
      }
    },

    /**
     * Keep a finished run as the ghost if there is none yet or it is strictly faster. The ghosts
     * raced longest ago make room, after the new one is written.
     * @param {string} key
     * @param {number} time
     * @param {Int16Array} samples
     * @returns {boolean} whether it was kept
     */
    finish(key, time, samples) {
      try {
        const store = open();
        const text = store.getItem(key);
        const before = text === null ? null : readGhost(text);
        if (before && before.kind !== "ghost") return false;
        if (!isFaster(before, time)) return false;
        const clock = readClock(store) + 1;
        const entry = writeGhost({ time, samples }, clock);
        let total = entry.length;
        /** @type {{ key: string, size: number, raced: number }[]} */
        const others = [];
        for (const other of keysStarting(store, GHOST)) {
          if (other === key || other === CLOCK) continue;
          const value = store.getItem(other) ?? "";
          const read = readGhost(value);
          total += value.length;
          if (read.kind === "ghost")
            others.push({ key: other, size: value.length, raced: read.raced });
        }
        const gone = [];
        for (const o of others.sort((a, b) => a.raced - b.raced)) {
          if (total <= limit) break;
          total -= o.size;
          gone.push(o.key);
        }
        if (total > limit) return false;
        store.setItem(key, entry);
        try {
          store.setItem(CLOCK, String(clock));
        } catch {
          // Only the order of ghosts suffers.
        }
        for (const old of gone) store.removeItem(old);
        return true;
      } catch {
        return false;
      }
    },
  };
}

/** The sizes of the on-screen driving buttons, smallest first; the second is today's. */
export const SIZES = /** @type {const} */ (["small", "normal", "large", "xlarge"]);
/** When the driving buttons show: Auto follows the device (touch screen or not). */
export const CONTROL_MODES = /** @type {const} */ (["auto", "always", "never"]);
/** How strong the next-tile mark is, in percent: 0 is Off, above it tints, below it dims. */
export const NEXT_TILE_STEPS = /** @type {const} */ ([
  -60, -50, -40, -30, -20, -10, 0, 10, 20, 30, 40, 50, 60,
]);
/** @typedef {{ size: (typeof SIZES)[number], controls: (typeof CONTROL_MODES)[number], nextTile: (typeof NEXT_TILE_STEPS)[number] }} Settings */
const SETTINGS = `${PREFIX}settings`;
/** @type {Settings} */
const DEFAULTS = { size: "normal", controls: "auto", nextTile: 0 };

/**
 * The player's settings: one entry, `{ v: 1, size, controls, nextTile }`. A value that is not one of the
 * known choices falls back to its default on its own; storage that fails gives the defaults.
 * @param {() => Store} open gives the storage; it may throw
 * @returns {{ get: () => Settings, set: (patch: Partial<Settings>) => void }}
 */
export function createSettings(open) {
  /** @param {Store} store @returns {Settings} */
  const read = (store) => {
    let data;
    try {
      data = JSON.parse(store.getItem(SETTINGS) ?? "null");
    } catch {
      data = null;
    }
    const size = SIZES.find((s) => s === data?.size);
    const controls = CONTROL_MODES.find((c) => c === data?.controls);
    const nextTile = NEXT_TILE_STEPS.find((n) => n === data?.nextTile);
    return {
      size: size ?? DEFAULTS.size,
      controls: controls ?? DEFAULTS.controls,
      nextTile: nextTile ?? DEFAULTS.nextTile,
    };
  };
  return {
    get() {
      try {
        return read(open());
      } catch {
        return { ...DEFAULTS };
      }
    },
    /** Read what is saved, change the given values and write it back, so another tab's other setting stays. */
    set(patch) {
      try {
        const store = open();
        const now = read(store);
        const next = { ...now, ...patch };
        const same =
          next.size === now.size &&
          next.controls === now.controls &&
          next.nextTile === now.nextTile;
        if (same && store.getItem(SETTINGS)) return;
        store.setItem(SETTINGS, JSON.stringify({ v: 1, ...next }));
      } catch {
        // Storage is off or full: the choice still applies until the game closes.
      }
    },
  };
}

/** What happens to finished runs: sent, held back, or never sent with the player deleted (spec 09-01). */
export const SYNC_CHOICES = /** @type {const} */ (["sync", "pause", "optout"]);
/**
 * A delete the server has not confirmed yet, retried until it does.
 * @typedef {{ what: "player" | "runs", id: string, token: string }} Pending
 * @typedef {{
 *   id: string, name: string, token: string | null, choice: (typeof SYNC_CHOICES)[number],
 *   races: number, panel: boolean, pending: Pending[],
 * }} Account
 * @typedef {{ key: string, code: string, mode: Mode, laps: number, time: number, ghost: string | null }} UnsentRun
 */
const ACCOUNT = `${PREFIX}account`;
const SYNCED = `${PREFIX}synced:`;
const BEST = `${PREFIX}best:`;

/** A track code (spec 10-03): `T`, a format digit, then URL-safe base64. @param {string} id */
export const isTrackCode = (id) => /^T\d[A-Za-z0-9_-]+$/.test(id);

/** @param {unknown} p @returns {p is Pending} */
const isPending = (p) =>
  typeof p === "object" &&
  p !== null &&
  ["player", "runs"].includes(/** @type {Pending} */ (p).what) &&
  typeof (/** @type {Pending} */ (p).id) === "string" &&
  typeof (/** @type {Pending} */ (p).token) === "string";

/**
 * The player as the server knows them, kept on this phone: one entry, `{ v: 1, ...Account }`, and a
 * `synced:<track>:<mode>:<laps>` mark beside each best time the server has confirmed. The ID and
 * name are made the first time and sent only once Sync is on.
 * @param {() => TrackStore} open gives the storage; it may throw
 * @param {{ newId: () => string, newName: () => string, isName: (name: string) => boolean }} make
 */
export function createAccount(open, { newId, newName, isName }) {
  /** Made once per page, so a phone whose storage is off keeps one ID while it is open. */
  /** @type {Account | null} */
  let fallback = null;
  /** @returns {Account} */
  const fresh = () => ({
    id: newId(),
    name: newName(),
    token: null,
    choice: "pause",
    races: 0,
    panel: false,
    pending: [],
  });
  /** @param {TrackStore} store @returns {Account | null} */
  const read = (store) => {
    let data;
    try {
      data = JSON.parse(store.getItem(ACCOUNT) ?? "null");
    } catch {
      data = null;
    }
    if (typeof data !== "object" || data === null || typeof data.id !== "string") return null;
    return {
      id: data.id,
      name: typeof data.name === "string" && isName(data.name) ? data.name : newName(),
      token: typeof data.token === "string" ? data.token : null,
      choice: SYNC_CHOICES.find((c) => c === data.choice) ?? "pause",
      races: Number.isInteger(data.races) && data.races >= 0 ? data.races : 0,
      panel: data.panel === true,
      pending: Array.isArray(data.pending) ? data.pending.filter(isPending) : [],
    };
  };
  /** @param {TrackStore} store @param {Account} account */
  const write = (store, account) => store.setItem(ACCOUNT, JSON.stringify({ v: 1, ...account }));

  /** @returns {Account} */
  function get() {
    try {
      const store = open();
      const now = read(store);
      if (now) return now;
      const made = fresh();
      write(store, made);
      return made;
    } catch {
      fallback ??= fresh();
      return { ...fallback, pending: [...fallback.pending] };
    }
  }

  return {
    get,
    /** Read what is saved, change the given values and write it back. @param {Partial<Account>} patch */
    set(patch) {
      try {
        const store = open();
        write(store, { ...(read(store) ?? get()), ...patch });
      } catch {
        fallback = { ...get(), ...patch };
      }
    },
    /** The best times keyed by a track code that the server has not confirmed, oldest key first. */
    unsent() {
      try {
        const store = open();
        /** @type {UnsentRun[]} */
        const runs = [];
        for (const full of keysStarting(store, BEST).sort()) {
          const key = full.slice(BEST.length);
          const [code, mode, lapsText] = key.split(":");
          if (!isTrackCode(code) || !MODES.includes(mode)) continue;
          const time = parse(store.getItem(full));
          if (time === null || store.getItem(SYNCED + key) === String(time)) continue;
          const ghost = readGhost(store.getItem(`${GHOST}${key}`) ?? "");
          runs.push({
            key,
            code,
            mode: /** @type {Mode} */ (mode),
            laps: Number(lapsText),
            time,
            ghost:
              ghost.kind === "ghost" && ghost.time === time ? writeSamples(ghost.samples) : null,
          });
        }
        return runs;
      } catch {
        return [];
      }
    },
    /** The server confirmed these. @param {{ key: string, time: number }[]} runs */
    markSent(runs) {
      try {
        const store = open();
        for (const { key, time } of runs) store.setItem(SYNCED + key, String(time));
      } catch {
        // They are sent again next time; the server keeps the faster, so nothing changes.
      }
    },
    /** Forget every mark, so everything goes up again: after Opt out, under a new ID. */
    clearMarks() {
      try {
        const store = open();
        for (const key of keysStarting(store, SYNCED)) store.removeItem(key);
      } catch {
        // Nothing to forget.
      }
    },
  };
}
