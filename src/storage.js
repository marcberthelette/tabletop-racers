// Best times and saved tracks, kept only in this browser and never sent anywhere. The one place
// the game reads or writes storage. Every key starts with the game's name: on github.io all of
// the owner's sites share one storage (spec 02-03).
import { THEMES } from "./game/worlds.js";
import { readOff, readOrder } from "./game/palette.js";
import { readLast } from "./game/race-screen.js";
import { HIT_STRENGTHS, SKID_STEPS } from "./game/collision.js";
import { OPPONENT_LEVELS } from "./game/opponents.js";
import { readSetup } from "./game/tournament.js";
import { nameKey, readBuilt, resurfaced } from "./game/builder.js";
import {
  BREAKFAST_NAMES,
  MAX_NAME_LENGTH,
  freeName as drawFreeName,
  readTrackName,
} from "./game/track-names.js";
import { boxOf, readCode } from "./game/code.js";
import { isFaster, readGhost, shiftSamples, writeGhost, writeSamples } from "./game/ghost.js";
import { isWide } from "./game/pieces.js";
import {
  VERSION,
  readTrack,
  writeTrack,
  MAX_COLS,
  MAX_ROWS,
  tableSize,
  TABLE_SIZES,
} from "./game/track.js";
import { extrasOf } from "./game/spots.js";
import {
  joinLayers,
  onlyRemovesGates,
  plainCode,
  readLayers,
  readTrackId,
  sizeOfLayers,
  isRetiredId,
  surfacesOf,
  routeOf,
  trackId,
  writeLayers,
} from "./game/layers.js";
import { ghostPasses } from "./game/check.js";
import { REDRAWN_IDS, TRACKS } from "./game/tracks.js";
import { DEFAULT_LOOK, PATTERNS, PRIMARIES, SECONDARIES, readStyle } from "./game/cars.js";

/** @typedef {import("./game/track.js").Track} Track */
/** @typedef {import("./game/track.js").Mode} Mode */

const PREFIX = "tabletop-racers:";

/**
 * @param {string} track the track's code (spec 10-03)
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
        withRoom(store, () => store.setItem(key, String(time)));
        return { best: time, isNew: true };
      } catch {
        return { best: null, isNew: false };
      }
    },
  };
}

const PUBLISHED = `${PREFIX}published:`;
const ASKED = `${PREFIX}asked:`;
const LAYERS = `${PREFIX}layers:`;

/**
 * What is kept beside a code's times (spec 21-05): the gates they were set with, a "G1" section
 * ("" is the default gates), whether they are the server's, and whether times were cleared here.
 * @typedef {{ layers: string, server: boolean, cleared: boolean }} Waypoints
 */

/** @param {Store} store @param {string} code @returns {Waypoints} */
const readMark = (store, code) => {
  let data;
  try {
    data = JSON.parse(store.getItem(LAYERS + code) ?? "null");
  } catch {
    data = null;
  }
  return {
    // An older version's "W1" is the default gates (spec 36-04).
    layers: typeof data?.layers === "string" ? routeOf(data.layers) : "",
    server: data?.server === true,
    cleared: data?.cleared === true,
  };
};

/** @param {Store} store @param {string} code @param {Waypoints} mark */
const writeMark = (store, code, mark) =>
  withRoom(store, () => store.setItem(LAYERS + code, JSON.stringify(mark)));

/**
 * Which tracks the phone has published, and which it has already asked the player about (spec
 * 09-06), by track code. Nothing here throws: storage that cannot be used marks nothing.
 * @param {() => Store} open
 */
export function createPublished(open) {
  /** @param {string} prefix @param {string} code */
  const has = (prefix, code) => {
    try {
      return open().getItem(prefix + code) === "1";
    } catch {
      return false;
    }
  };
  /** @param {string} prefix @param {string} code */
  const mark = (prefix, code) => {
    try {
      open().setItem(prefix + code, "1");
    } catch {
      // Asked or offered again next time; the server never publishes a track twice.
    }
  };
  return {
    published: (/** @type {string} */ code) => has(PUBLISHED, code),
    markPublished: (/** @type {string} */ code) => {
      mark(PUBLISHED, code);
      try {
        const store = open();
        const kept = readMark(store, code);
        // The server's copy of the track is this one now: its ghost may be fetched again.
        if (kept.cleared) writeMark(store, code, { ...kept, cleared: false });
      } catch {
        // The own ghost stays unfetched.
      }
    },
    /** The server no longer has it: it can be published again. */
    unmark: (/** @type {string} */ code) => {
      try {
        open().setItem(PUBLISHED + code, "0");
      } catch {
        // It stays marked: Publish is then not offered until storage works.
      }
    },
    asked: (/** @type {string} */ code) => has(ASKED, code),
    markAsked: (/** @type {string} */ code) => mark(ASKED, code),
  };
}

const OWNER = `${PREFIX}owner:`;

/**
 * Whether a published track is this player's, as the server last said (spec 20-04), by the
 * published code and the account's player ID. Nothing here throws.
 * @param {() => Store} open
 */
export function createOwners(open) {
  return {
    /** @param {string} code @param {string} playerId @returns {{ yours: boolean } | null} */
    get(code, playerId) {
      try {
        const value = open().getItem(`${OWNER}${playerId}:${code}`);
        return value === "1" || value === "0" ? { yours: value === "1" } : null;
      } catch {
        return null;
      }
    },
    /** @param {string} code @param {string} playerId @param {{ yours: boolean }} owner */
    set(code, playerId, { yours }) {
      try {
        open().setItem(`${OWNER}${playerId}:${code}`, yours ? "1" : "0");
      } catch {
        // Asked again next time.
      }
    },
  };
}

/** The most tracks a player can save. */
export const MAX_TRACKS = 50;
const TRACK = `${PREFIX}track:`;
const MODES = ["laps", "aToB"];
/** The format of a saved track: 2 since tracks are kept by their code (spec 10-03). */
export const FORMAT = 2;
/**
 * The format of a track with a piece bigger than a cell (spec 22-04): the same fields, under
 * another number, so that an older game keeps it as a newer one's instead of calling it broken.
 */
export const WIDE_FORMAT = 3;
/** A track with the wide start/finish (spec 25-04): a game without that piece reports it as newer. */
export const WIDE_START_FORMAT = 4;
/** A track with surfaces or objects (spec 27-05): an older game would drop them. */
export const SURFACE_FORMAT = 5;
/**
 * A track with spots, an open table or random boosts (spec 30-05): an older game would drop them.
 */
export const SPOT_FORMAT = 6;
/** A track with a jump (spec 32-04): a game without the piece keeps it as a newer one's. */
export const JUMP_FORMAT = 7;
/** A track with a cross (spec 32-08), as for the jump. */
export const CROSS_FORMAT = 8;
/** A track with a junction (spec 32-12), as for the jump. */
export const JUNCTION_FORMAT = 9;
/** A track on a table that is not Medium (spec 34-01), as for the jump. */
export const TABLE_FORMAT = 10;
/** @param {Track} track */
const formatOf = (track) => {
  const size = tableSize(track);
  if (size === "small" || size === "large") return TABLE_FORMAT;
  if (track.tiles.some((t) => t.type === "junction")) return JUNCTION_FORMAT;
  if (track.tiles.some((t) => t.type === "cross")) return CROSS_FORMAT;
  if (track.tiles.some((t) => t.type === "jump")) return JUMP_FORMAT;
  if (Object.keys(extrasOf(track)).length > 0) return SPOT_FORMAT;
  if (track.tiles.some((t) => t.item)) return SURFACE_FORMAT;
  if (track.tiles.some((t) => t.type === "wideStartFinish")) return WIDE_START_FORMAT;
  return track.tiles.some((t) => isWide(t.type)) ? WIDE_FORMAT : FORMAT;
};

/**
 * @typedef {Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">} TrackStore
 * `pub` is the code of the published layout a track is, or was before its tiles changed (spec 20-03).
 * @typedef {{ id: string, name: string, mode: Mode, track: Track, code: string | null, from?: "link", pub?: string, retired?: true, old?: string }} SavedTrack
 *   `retired`: it was saved with the old spills or objects (spec 30-08). `track` is the track
 *   without them, `code` is null and `old` the id its times are under, when it had one
 * @typedef {"name" | "taken" | "full" | "newer" | "failed"} Refusal
 * @typedef {{ ok: true, id: string, code: string | null, same: boolean, cleared?: true, gone?: true } | { ok: false, reason: Refusal } | { ok: false, reason: "exists", name: string }} SaveResult
 */

/** @type {WeakMap<typeof TRACKS, ReturnType<typeof codedOf>>} */
const coded = new WeakMap();
/** @param {typeof TRACKS} tracks */
const codedOf = (tracks) =>
  tracks.map((t) => ({
    ...t,
    code: /** @type {string} */ (trackId(t.track, t.mode)),
    at: boxOf(t.track),
  }));
/** The built-in tracks with their ids, worked out once. @param {typeof TRACKS} tracks */
function withCodes(tracks) {
  let list = coded.get(tracks);
  if (!list) coded.set(tracks, (list = codedOf(tracks)));
  return list;
}

/**
 * A track's mode from its tiles, for an entry saved before the mode was sure (format 1).
 * @param {Track} track @param {unknown} saved
 * @returns {Mode}
 */
const modeOf = (track, saved) => {
  const has = (/** @type {string} */ type) => track.tiles.some((t) => t.type === type);
  if (has("startFinish") || has("wideStartFinish")) return "laps";
  if (has("start") && has("finish")) return "aToB";
  return saved === "aToB" ? "aToB" : "laps";
};

/**
 * One saved entry: a track (format 1, 2 or 3), one written by a newer version of the game, or one
 * that cannot be read.
 * @param {string} text
 * @returns {{ kind: "track", version: number, name: string, mode: Mode, track: Track, code: string | null, from?: "link", pub?: string | null, retired?: true, old?: string } | { kind: "newer" | "broken" }}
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
  if (typeof data.version === "number" && data.version > TABLE_FORMAT) return { kind: "newer" };
  // Any text of 1 to 31 characters reads, a typed name an older version saved included: it is
  // renamed at load (`renameOld`), never refused here.
  const name = typeof data.name === "string" ? data.name.trim() : "";
  if (name === "" || name.length > MAX_NAME_LENGTH || !MODES.includes(data.mode)) return broken;
  // Absent: the old published mark may give one. Null: unlinked for good.
  const pub =
    typeof data.pub === "string" || data.pub === null
      ? { pub: /** @type {string | null} */ (data.pub) }
      : {};
  const current = [
    FORMAT,
    WIDE_FORMAT,
    WIDE_START_FORMAT,
    SURFACE_FORMAT,
    SPOT_FORMAT,
    JUMP_FORMAT,
    CROSS_FORMAT,
    JUNCTION_FORMAT,
    TABLE_FORMAT,
  ].includes(/** @type {number} */ (data.version));
  if (current && typeof data.code === "string") {
    const { cols, rows, x, y } = data;
    const read = [cols, rows, x, y].every(Number.isInteger)
      ? readCode(data.code, { cols, rows, x, y })
      : null;
    if (!read?.ok || read.mode !== data.mode || cols > MAX_COLS || rows > MAX_ROWS) return broken;
    const sized = data.version === TABLE_FORMAT;
    if (sized && !tableSize(data)) return broken;
    // Waypoints that do not read are all there; newer ones are a newer version's entry. Surfaces
    // are never dropped: they are the track, so one whose surfaces do not read is not one.
    const text = typeof data.layers === "string" ? data.layers : "";
    let layers = readLayers(read.track, read.mode, data.layers ?? "");
    if (!layers.ok && layers.reason === "newer") return { kind: "newer" };
    // A version 7 entry is for its jump, with surfaces or without.
    const surfaced = sized || (data.version >= SURFACE_FORMAT && data.version <= SPOT_FORMAT);
    if (surfaced || surfacesOf(text) !== "") {
      if (!layers.ok && layers.reason !== "retired") {
        layers = readLayers(read.track, read.mode, surfacesOf(text));
      }
      if (!layers.ok && layers.reason === "retired") {
        return {
          kind: "track",
          version: data.version,
          name,
          mode: read.mode,
          track: layers.track,
          code: null,
          retired: true,
          old: `${data.code}.${surfacesOf(text)}`,
          ...(data.from === "link" ? { from: /** @type {const} */ ("link") } : {}),
          ...pub,
        };
      }
      if (!layers.ok) return { kind: layers.reason === "newer" ? "newer" : "broken" };
      if (surfacesOf(text) === "") return broken;
    }
    if (sized && sizeOfLayers(text) !== tableSize(data)) return broken;
    return {
      kind: "track",
      version: data.version,
      name,
      mode: read.mode,
      track: layers.ok ? layers.track : read.track,
      code: layers.ok ? trackId(layers.track, read.mode) : data.code,
      ...(data.from === "link" ? { from: /** @type {const} */ ("link") } : {}),
      ...pub,
    };
  }
  // Tiles: an unfinished track (format 2), or any track of format 1.
  if (!current && data.version !== 1) return broken;
  const read = readTrack(JSON.stringify({ ...data, version: VERSION }));
  if (!read.ok || (data.version === TABLE_FORMAT && !tableSize(read.track))) return broken;
  const mode = data.version === 1 ? modeOf(read.track, data.mode) : data.mode;
  if (read.retired) {
    const from = data.from === "link" ? { from: /** @type {const} */ ("link") } : {};
    const track = read.track;
    return {
      kind: "track",
      version: data.version,
      name,
      mode,
      track,
      code: null,
      retired: true,
      ...from,
      ...pub,
    };
  }
  return {
    kind: "track",
    version: data.version,
    name,
    mode,
    track: read.track,
    code: trackId(read.track, mode),
    ...pub,
  };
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

/** @param {TrackStore} store @param {(code: string) => boolean} [isPublished] */
function scan(store, isPublished = () => false) {
  /** @type {(Omit<SavedTrack, "pub"> & { version: number, pub?: string | null })[]} */
  const tracks = [];
  /** @type {string[]} */
  const broken = [];
  /** @type {string[]} */
  const newer = [];
  for (const key of keysStarting(store, TRACK)) {
    const entry = readEntry(store.getItem(key) ?? "");
    if (entry.kind === "track") {
      const { version, name, mode, track, code, from, retired, old } = entry;
      // A track the phone had marked as published is linked to that layout (spec 20-03).
      const pub = entry.pub === undefined && code && isPublished(code) ? code : entry.pub;
      tracks.push({
        id: key.slice(TRACK.length),
        version,
        name,
        mode,
        track,
        code,
        ...(from ? { from } : {}),
        ...(pub === undefined ? {} : { pub }),
        ...(retired ? { retired } : {}),
        ...(old ? { old } : {}),
      });
    } else (entry.kind === "newer" ? newer : broken).push(key);
  }
  tracks.sort((a, b) => a.name.localeCompare(b.name));
  return { tracks, broken, newer };
}

/** A track's entry as saved now. @param {string} name @param {Mode} mode @param {Track} marked @param {string | null} code @param {"link"} [from] opened from a link, so never published @param {string | null} [pub] */
function entryText(name, mode, marked, code, from, pub) {
  const track = marked;
  const link = pub === undefined ? {} : { pub };
  if (code === null) {
    const { cols, rows, tiles } = JSON.parse(writeTrack(track));
    const extras = extrasOf(track);
    const kept = { version: formatOf(track), name, mode, tiles, cols, rows, ...extras, ...link };
    return JSON.stringify(kept);
  }
  const { x, y } = boxOf(track);
  const layers = writeLayers(track, mode);
  return JSON.stringify({
    version: formatOf(track),
    name,
    mode,
    code: plainCode(code),
    cols: track.cols,
    rows: track.rows,
    x,
    y,
    ...(layers ? { layers } : {}),
    ...(from ? { from } : {}),
    ...link,
  });
}

/** The best times and ghosts kept under a code. The colon keeps one code from matching a longer one. @param {TrackStore} store @param {string} code */
const timesOf = (store, code) => [
  ...keysStarting(store, `${PREFIX}best:${code}:`),
  ...keysStarting(store, `${GHOST}${code}:`),
];

/**
 * Times under a code are true to one set of waypoints: saving the track with another removes them
 * (spec 21-05).
 * @param {TrackStore} store @param {string} code @param {Track} track @param {Mode} mode
 * @param {boolean} published whether this phone published the code
 * @returns {boolean} whether times were removed
 */
function settle(store, code, track, mode, published) {
  const layers = routeOf(writeLayers(track, mode) ?? "");
  const kept = readMark(store, code);
  if (layers === kept.layers) return false;
  const had = timesOf(store, code).length > 0;
  if (had) clearTimes(store, code);
  const server = kept.server && onlyRemovesGates(track, mode, kept.layers, layers);
  const cleared = !published && (kept.cleared || (had && !kept.server));
  writeMark(store, code, { layers, server, cleared });
  return had;
}

/** The times and ghosts of a code, and the marks that the server has them. @param {TrackStore} store @param {string} code */
const clearTimes = (store, code) => {
  for (const key of [...timesOf(store, code), ...keysStarting(store, `${PREFIX}synced:${code}:`)]) {
    store.removeItem(key);
  }
};

/** Which was saved first: the id starts with the time it was made, in base 36. @param {string} a @param {string} b */
const savedBefore = (a, b) => {
  const ta = parseInt(a.slice(0, 8), 36);
  const tb = parseInt(b.slice(0, 8), 36);
  return ta !== tb && !Number.isNaN(ta) && !Number.isNaN(tb) ? ta < tb : a < b;
};

/** Write a value and read it back, so the old one is deleted only once the new one is sure. @param {TrackStore} store @param {string} key @param {string} value */
const writeSure = (store, key, value) => {
  store.setItem(key, value);
  if (store.getItem(key) !== value) throw new Error("not kept");
};

/**
 * Move one best time to its new key: the faster of the two stays, then the old key goes.
 * @param {TrackStore} store @param {string} from @param {string} to
 */
function moveBest(store, from, to) {
  const old = parse(store.getItem(from));
  const now = parse(store.getItem(to));
  if (old !== null && (now === null || old < now)) writeSure(store, to, String(old));
  store.removeItem(from);
}

/**
 * Move one ghost to its new key, noting where its layout sat. A ghost from a newer version is
 * left where it is; the faster ghost stays.
 * @param {TrackStore} store @param {string} from @param {string} to @param {{ x: number, y: number }} at
 */
function moveGhost(store, from, to, at) {
  const old = readGhost(store.getItem(from) ?? "");
  if (old.kind === "newer") return;
  const nowText = store.getItem(to);
  const now = nowText === null ? null : readGhost(nowText);
  if (now?.kind === "newer") return;
  if (old.kind === "ghost" && isFaster(now?.kind === "ghost" ? now : null, old.time)) {
    const where = old.at ? { x: old.at[0], y: old.at[1] } : at;
    writeSure(store, to, writeGhost({ time: old.time, samples: old.samples }, old.raced, where));
  }
  store.removeItem(from);
}

const randomId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/**
 * The player's saved tracks. Every rule is checked against storage at the moment it is used, so
 * two tabs saving the same track leave the last save.
 * @param {() => TrackStore} open gives the storage; it may throw, as browsers do when storage is off
 * @param {() => string} [newId] a new track's id
 * @param {{ isPublished?: (code: string) => boolean, random?: () => number,
 *   builtIns?: typeof TRACKS }} [options]
 *   `isPublished` is the phone's old published mark, `random` draws a name in place of a taken one
 */
export function createTracks(
  open,
  newId = randomId,
  { isPublished = () => false, random = Math.random, builtIns = TRACKS } = {},
) {
  /** @param {TrackStore} store */
  const read = (store) => scan(store, isPublished);
  const BUILT_IN = withCodes(builtIns);
  const builtInNames = BUILT_IN.map((t) => nameKey(t.name));
  // Times kept under such an id alone were driven on the track it had before (spec 40-02).
  const redrawn = builtIns === TRACKS ? REDRAWN_IDS : [];
  /** @param {Refusal} reason @returns {SaveResult} */
  const refuse = (reason) => ({ ok: false, reason });

  /**
   * The built-in or other saved track with this code, if there is one.
   * @param {{ id: string, name: string, code: string | null }[]} tracks
   * @param {string | undefined} id @param {string | null} code
   */
  const sameAs = (tracks, id, code) =>
    code === null
      ? null
      : (BUILT_IN.find((t) => t.code === code) ??
        tracks.find((t) => t.id !== id && t.code === code) ??
        null);

  /**
   * Save a track, new when it has no id. Unfinished tracks are saved too, by their tiles; a
   * track that already exists is not saved again.
   * @param {{ id?: string, name: string, mode: Mode, track: Track, from?: "link", dropPub?: boolean }} entry
   *   `from` marks a new track opened from a link; an edit keeps the mark while the code stays the
   *   same. An edit keeps the link to the published layout unless `dropPub` cuts it
   * @returns {SaveResult}
   */
  function save({ id, name, mode, track, from, dropPub = false }) {
    try {
      const store = open();
      const { tracks, newer } = read(store);
      if (id !== undefined && newer.includes(TRACK + id)) return refuse("newer");
      const code = trackId(track, mode);
      const same = sameAs(tracks, id, code);
      if (same) return { ok: false, reason: "exists", name: same.name };
      const before = tracks.find((t) => t.id === id);
      const clean = name.trim();
      // A published name may stay though the lists no longer have its words.
      if (readTrackName(name) === null && !(before?.pub && clean === before.name)) {
        return refuse("name");
      }
      const others = tracks.filter((t) => t.id !== id);
      const taken = [...builtInNames, ...others.map((t) => nameKey(t.name))];
      if (taken.includes(nameKey(clean))) return refuse("taken");
      if (!before && others.length >= MAX_TRACKS) return refuse("full");
      // A track deleted in another tab is saved as a new one.
      const gone = id !== undefined && !before;
      const saved = id === undefined || gone ? newId() : id;
      // A retired one keeps its mark whatever it now is, and is never published again (spec 30-08).
      const linked = before
        ? before.from === "link" && (before.retired === true || before.code === code)
        : from === "link";
      // A published layout's surfaces never change, so changed ones are another track.
      const changed = before?.pub !== undefined && resurfaced(before, { mode, track });
      const pub = dropPub || changed || before?.retired ? null : before?.pub;
      const text = entryText(clean, mode, track, code, linked ? "link" : undefined, pub);
      withRoom(store, () => store.setItem(TRACK + saved, text));
      // After the entry: an interrupted clear is done by the next save.
      const cleared = code !== null && settle(store, code, track, mode, isPublished(code));
      return {
        ...(cleared ? { cleared: /** @type {const} */ (true) } : {}),
        ok: true,
        id: saved,
        code,
        same: before !== undefined && before.code === code,
        ...(gone ? { gone: /** @type {const} */ (true) } : {}),
      };
    } catch {
      return refuse("failed");
    }
  }

  /**
   * Make a name free for one track: another saved one without a published layout that holds it gets
   * a random free name. Not free when a published copy holds it (spec 20-03).
   * @param {string} name @param {string | undefined} exceptId
   * @returns {{ free: boolean, renamed: { old: string, name: string } | null }}
   */
  function claimName(name, exceptId) {
    const store = open();
    const { tracks } = read(store);
    const holders = tracks.filter((t) => t.id !== exceptId && nameKey(t.name) === nameKey(name));
    // A retired track is never rewritten, so its name stays taken.
    if (holders.some((t) => t.pub || t.retired)) return { free: false, renamed: null };
    const [holder] = holders;
    if (!holder) return { free: true, renamed: null };
    const taken = [...builtInNames, ...tracks.map((t) => nameKey(t.name)), nameKey(name)];
    const fresh = drawFreeName(random, taken);
    const { mode, track, code, from, pub } = holder;
    writeSure(store, TRACK + holder.id, entryText(fresh, mode, track, code, from, pub));
    return { free: true, renamed: { old: holder.name, name: fresh } };
  }

  /**
   * After a track from the server is written: its waypoints are taken, or with none given the
   * times are kept true to the entry.
   * @param {TrackStore} store @param {string} code
   * @param {{ track: Track, mode: Mode }} got @param {string | undefined} layers
   */
  const takeOrSettle = (store, code, got, layers) =>
    layers === undefined
      ? settle(store, code, got.track, got.mode, true)
      : takeServer(code, layers);

  const nothing = () => ({ changed: false, renamed: null });

  /**
   * A published layout's name is seen: the saved track it belongs to takes it (spec 20-03). With
   * `id` that track takes the name and is linked to the layout; without, a track with those tiles
   * that is not linked elsewhere, else the earliest saved one linked to it.
   * @param {string} code the published layout @param {string} name @param {string} [id]
   * @returns {{ changed: boolean, renamed: { old: string, name: string } | null }}
   */
  function adopt(code, name, id) {
    try {
      if (readTrackName(name) === null) return nothing();
      const store = open();
      const { tracks } = read(store);
      const linked = tracks.filter((t) => t.pub === code);
      const found =
        id !== undefined
          ? tracks.find((t) => t.id === id)
          : (tracks.find((t) => t.code === code && (!t.pub || t.pub === code)) ??
            linked.sort((a, b) => (savedBefore(a.id, b.id) ? -1 : 1))[0]);
      if (!found || found.retired) return nothing();
      const pub = id !== undefined ? code : (found.pub ?? code);
      const clean = name.trim();
      const claim = found.name === clean ? null : claimName(clean, found.id);
      const next = claim?.free ? clean : found.name;
      const key = TRACK + found.id;
      // Read again, so a change made meanwhile in another tab is not written over.
      const stored = readEntry(store.getItem(key) ?? "");
      if (stored.kind !== "track") return nothing();
      if (stored.name === next && stored.pub === pub) {
        return { changed: false, renamed: claim?.renamed ?? null };
      }
      const { mode, track, code: now, from } = stored;
      writeSure(store, key, entryText(next, mode, track, now, from, pub));
      return { changed: true, renamed: claim?.renamed ?? null };
    } catch {
      // Storage failed: the next sighting tries again.
      return nothing();
    }
  }

  /**
   * Save a published track of the player's from the server (spec 20-06), or find the copy the
   * phone already has of that layout.
   * @param {string} code @param {string} name @param {string} [layers] the server's waypoints
   * @returns {{ ok: true, id: string, renamed: { old: string, name: string } | null, cleared?: true } | { ok: false, reason: "full" | "failed" }}
   */
  function download(code, name, layers) {
    try {
      const got = readTrackId(code);
      if (!got.ok) return { ok: false, reason: "failed" };
      const store = open();
      const { tracks } = read(store);
      const have = tracks.find((t) => t.code === code);
      if (have) {
        const cleared = takeServer(code, layers);
        const { renamed } = adopt(code, name, have.id);
        return {
          ok: true,
          id: have.id,
          renamed,
          ...(cleared ? { cleared: /** @type {const} */ (true) } : {}),
        };
      }
      if (tracks.length >= MAX_TRACKS) return { ok: false, reason: "full" };
      const claim = readTrackName(name) === null ? null : claimName(name.trim(), undefined);
      const taken = [...builtInNames, ...read(store).tracks.map((t) => nameKey(t.name))];
      const kept = claim?.free ? name.trim() : drawFreeName(random, taken);
      const id = newId();
      const text = entryText(kept, got.mode, got.track, code, undefined, code);
      withRoom(store, () => store.setItem(TRACK + id, text));
      const cleared = takeOrSettle(store, code, got, layers);
      return {
        ok: true,
        id,
        renamed: claim?.renamed ?? null,
        ...(cleared ? { cleared: /** @type {const} */ (true) } : {}),
      };
    } catch {
      return { ok: false, reason: "failed" };
    }
  }

  /**
   * Move a saved copy to a newer version of its published track, under the same id (spec 20-06).
   * @param {string} id @param {string} code the newest layout @param {string} [layers] its waypoints
   * @returns {{ ok: boolean, cleared?: true }}
   */
  function update(id, code, layers) {
    try {
      const got = readTrackId(code);
      const store = open();
      const entry = readEntry(store.getItem(TRACK + id) ?? "");
      if (!got.ok || entry.kind !== "track" || entry.retired) return { ok: false };
      const text = entryText(entry.name, got.mode, got.track, code, undefined, code);
      withRoom(store, () => store.setItem(TRACK + id, text));
      const cleared = takeOrSettle(store, code, got, layers);
      return { ok: true, ...(cleared ? { cleared: /** @type {const} */ (true) } : {}) };
    } catch {
      return { ok: false };
    }
  }

  /** What is kept beside a code's times. @param {string} code @returns {Waypoints} */
  function waypoints(code) {
    try {
      return readMark(open(), code);
    } catch {
      return { layers: "", server: false, cleared: false };
    }
  }

  /** The waypoints the code's times were set with, or null when it has none. @param {string} code */
  function timesLayers(code) {
    try {
      const store = open();
      return timesOf(store, code).length > 0 ? readMark(store, code).layers : null;
    } catch {
      return null;
    }
  }

  /**
   * The waypoints a race of this code has now: a built-in's, the saved track's or the server's set.
   * Null when the phone holds none of them.
   * @param {string} code
   */
  function layersOf(code) {
    try {
      if (BUILT_IN.some((t) => t.code === code)) return "";
      const saved = read(open()).tracks.find((t) => t.code === code);
      if (saved) return writeLayers(saved.track, saved.mode) ?? "";
      const kept = waypoints(code);
      return kept.server ? joinLayers(kept.layers, code) : null;
    } catch {
      return null;
    }
  }

  /**
   * The server's waypoints for a published layout (spec 21-06): taken when they first arrive, then
   * only when they remove more. Saved entries of the code get them, and the times stay when they
   * only remove from the waypoints they were set with. An unsaved code with no times and nothing
   * kept is left alone. An answer that does not read changes nothing.
   * @param {string} code @param {unknown} answer
   * @returns {boolean} whether times were removed
   */
  function takeServer(code, answer) {
    try {
      const got = readTrackId(code);
      if (!got.ok || typeof answer !== "string" || surfacesOf(answer) !== "") return false;
      if (!readLayers(got.track, got.mode, answer).ok) return false;
      const store = open();
      const kept = readMark(store, code);
      const held = store.getItem(LAYERS + code) !== null;
      const route = routeOf(answer);
      const take =
        !kept.server ||
        (route !== kept.layers && onlyRemovesGates(got.track, got.mode, kept.layers, answer));
      const layers = take ? route : kept.layers;
      const saved = read(store).tracks.filter((t) => t.code === code);
      // An answer already taken writes nothing.
      const written = readMark(store, code);
      // The entry first, then the times: an interrupted change is finished by the next answer.
      for (const { id } of saved) {
        const entry = readEntry(store.getItem(TRACK + id) ?? "");
        const joined = joinLayers(layers, code);
        if (entry.kind !== "track" || (writeLayers(entry.track, entry.mode) ?? "") === joined) {
          continue;
        }
        const marked = readLayers(entry.track, entry.mode, joined);
        if (!marked.ok) continue;
        const { name, mode, from, pub } = entry;
        const text = entryText(name, mode, marked.track, code, from, pub);
        withRoom(store, () => store.setItem(TRACK + id, text));
      }
      const timed = timesOf(store, code).length > 0;
      if (!saved.length && !timed && !held) return false;
      const cleared = timed && !onlyRemovesGates(got.track, got.mode, kept.layers, layers);
      if (cleared) clearTimes(store, code);
      if (!held || cleared || written.layers !== layers || !written.server) {
        writeMark(store, code, { ...kept, layers, server: true });
      }
      return cleared;
    } catch {
      return false;
    }
  }

  /** The times of a code go to the server again. @param {string} code */
  function forgetSynced(code) {
    try {
      const store = open();
      for (const key of keysStarting(store, `${PREFIX}synced:${code}:`)) store.removeItem(key);
    } catch {
      // Sent again after the next better time.
    }
  }

  /**
   * A time is about to be kept that was set with this track's waypoints: times set with others are
   * removed first.
   * @param {string} code @param {Track} track @param {Mode} mode
   * @param {boolean} [server] they are the server's: the race was of an unsaved online track
   * @returns {boolean} whether any were removed
   */
  function setTimesLayers(code, track, mode, server = false) {
    try {
      const store = open();
      const layers = routeOf(writeLayers(track, mode) ?? "");
      const kept = readMark(store, code);
      const marks = server && !kept.server;
      if (layers === kept.layers && !marks) return false;
      const had = layers !== kept.layers && timesOf(store, code).length > 0;
      if (had) clearTimes(store, code);
      writeMark(store, code, { ...kept, layers, server: kept.server || server });
      return had;
    } catch {
      return false;
    }
  }

  return {
    save,
    waypoints,
    timesLayers,
    layersOf,
    setTimesLayers,
    published: takeServer,
    forgetSynced,
    adopt,
    claimName,
    download,
    update,

    /** Cut a track's link to a published layout; the old mark does not give it back. @param {string} id */
    unlink(id) {
      try {
        const store = open();
        const t = read(store).tracks.find((o) => o.id === id);
        if (!t || t.retired) return;
        const { name, mode, track, code, from } = t;
        writeSure(store, TRACK + id, entryText(name, mode, track, code, from, null));
      } catch {
        // The next answer that says so tries again.
      }
    },

    /** @returns {{ tracks: SavedTrack[], broken: string[], newer: number }} */
    list() {
      try {
        const { tracks, broken, newer } = read(open());
        return {
          tracks: tracks.map(({ id, name, mode, track, code, from, pub, retired, old }) => ({
            id,
            name,
            mode,
            track,
            code,
            ...(from ? { from } : {}),
            // A retired track's published layout is never asked about.
            ...(pub && !retired ? { pub } : {}),
            ...(retired ? { retired } : {}),
            ...(old ? { old } : {}),
          })),
          broken,
          newer: newer.length,
        };
      } catch {
        return { tracks: [], broken: [], newer: 0 };
      }
    },

    /**
     * The track these tiles already are, built-in or saved under another id: its name and code.
     * @param {string | undefined} id the track being edited, which is never its own duplicate
     * @param {Mode} mode @param {Track} track
     * @returns {{ name: string, code: string } | null}
     */
    existing(id, mode, track) {
      try {
        const same = sameAs(scan(open()).tracks, id, trackId(track, mode));
        return same && same.code ? { name: same.name, code: same.code } : null;
      } catch {
        return null;
      }
    },

    /**
     * A random name, from the world's lists, that no built-in or saved track has. Nothing is saved.
     * @param {() => number} random
     * @param {import("./game/track-names.js").NameLists} [lists]
     */
    freeName(random, lists = BREAKFAST_NAMES) {
      const taken = [...builtInNames, ...this.list().tracks.map((t) => nameKey(t.name))];
      return drawFreeName(random, taken, lists);
    },

    /**
     * Give every saved track whose name is not made from the lists a random free name, at load
     * (spec 10-04): a typed name, or one with a word since taken out of a list. Each entry is read
     * again just before it is written, so two tabs rename a track once, and each new name is
     * written and read back before the next. Storage that fails stops the rename: what is not
     * renamed keeps its old name and the next load goes on. The id, code, times and ghosts are
     * not touched.
     * @param {() => number} random
     * @param {import("./game/track-names.js").NameLists} [lists]
     * @returns {{ old: string, name: string }[]} each track renamed, for the notice
     */
    renameOld(random, lists = BREAKFAST_NAMES) {
      /** @type {{ old: string, name: string }[]} */
      const changes = [];
      try {
        const store = open();
        // A published name is the server's to change, whatever the lists say (spec 20-03).
        const invalid = read(store).tracks.filter(
          (t) => !t.pub && !t.retired && readTrackName(t.name, lists) === null,
        );
        for (const { id } of invalid) {
          const { tracks } = read(store);
          const t = tracks.find((o) => o.id === id);
          if (!t || readTrackName(t.name, lists) !== null) continue;
          const taken = [
            ...builtInNames,
            ...tracks.filter((o) => o.id !== id).map((o) => nameKey(o.name)),
          ];
          const name = drawFreeName(random, taken, lists);
          writeSure(store, TRACK + id, entryText(name, t.mode, t.track, t.code, t.from, t.pub));
          changes.push({ old: t.name, name });
        }
      } catch {
        // Storage failed: the names not yet changed stay, for the next load.
      }
      return changes;
    },

    /** Delete a track and the times under its code, unless another track has that code. @param {string} id */
    remove(id) {
      try {
        const store = open();
        const { tracks, newer } = scan(store);
        // A newer version's entry is never deleted by this one.
        if (newer.includes(TRACK + id)) return false;
        const gone = tracks.find((t) => t.id === id);
        // A retired track's times are under the id it had.
        const code = gone?.old ?? gone?.code;
        const shared = gone?.old
          ? tracks.some((t) => t.id !== id && t.old === code)
          : !!code && sameAs(tracks, id, code) !== null;
        if (code && !shared) {
          for (const key of timesOf(store, code)) store.removeItem(key);
          // With the times go their waypoints; that times were cleared stays known.
          if (readMark(store, code).cleared) {
            writeMark(store, code, { layers: "", server: false, cleared: true });
          } else store.removeItem(LAYERS + code);
        }
        store.removeItem(TRACK + id);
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

    /**
     * Move what older versions saved to keys under the track's code, at every load while old
     * entries remain: best times and ghosts first, then duplicate tracks merged away, then old
     * track entries rewritten. Each old entry goes only once its new one is written and read
     * back; storage that fails stops the move, and the next load goes on.
     * @returns {string[]} a line for each saved track merged away by this load
     */
    move() {
      /** @type {string[]} */
      const lines = [];
      try {
        const store = open();
        const { tracks } = read(store);
        /** Old track ids (`short-loop`, `saved-<id>`) and where their times go. @type {Map<string, { code: string, at: { x: number, y: number } }>} */
        const where = new Map(
          BUILT_IN.filter((t) => !redrawn.includes(t.id)).map((t) => [
            t.id,
            { code: t.code, at: t.at },
          ]),
        );
        for (const t of tracks) {
          if (t.code) where.set(`saved-${t.id}`, { code: t.code, at: boxOf(t.track) });
        }
        for (const [prefix, moveOne] of /** @type {const} */ ([
          [`${PREFIX}best:`, "best"],
          [GHOST, "ghost"],
        ])) {
          for (const key of keysStarting(store, prefix)) {
            const parts = key.slice(prefix.length).split(":");
            if (parts.length !== 3) continue;
            const [old, mode, laps] = parts;
            const to = where.get(old);
            if (to) {
              const next = `${prefix}${to.code}:${mode}:${laps}`;
              if (moveOne === "best") moveBest(store, key, next);
              else moveGhost(store, key, next, to.at);
            } else if (old.startsWith("saved-")) store.removeItem(key);
          }
        }
        // Duplicates: a copy of a built-in track joins it; of several saved, the first stays.
        for (const t of tracks) {
          if (!t.code) continue;
          const builtIn = BUILT_IN.find((b) => b.code === t.code);
          const first = tracks
            .filter((o) => o.code === t.code)
            .reduce((a, b) => (savedBefore(b.id, a.id) ? b : a));
          const kept = builtIn ?? (first.id !== t.id ? first : null);
          if (!kept) continue;
          // The entry kept takes the link to the published layout.
          if (!builtIn && t.pub && !first.pub) {
            const { name, mode, track, code, from } = first;
            writeSure(store, TRACK + first.id, entryText(name, mode, track, code, from, t.pub));
            first.pub = t.pub;
          }
          store.removeItem(TRACK + t.id);
          lines.push(`${t.name} is the same as ${kept.name}: its times joined it`);
        }
        for (const t of tracks) {
          if (t.version !== 1 || t.retired || store.getItem(TRACK + t.id) === null) continue;
          writeSure(
            store,
            TRACK + t.id,
            entryText(t.name, t.mode, t.track, t.code, undefined, t.pub),
          );
        }
      } catch {
        // Storage failed: what is not moved yet stays as it was, for the next load.
      }
      return lines;
    },
  };
}

/** All ghosts together: about 3 MB, counted as the length of their entries' text (spec 18-02). */
export const GHOST_LIMIT = 3_000_000;
const GHOST = `${PREFIX}ghost:`;
const CLOCK = `${PREFIX}ghost-clock`;

/**
 * @param {string} track the track's code (spec 10-03)
 * @param {Mode} mode
 * @param {number} laps
 */
export const ghostKey = (track, mode, laps) => `${GHOST}${track}:${mode}:${laps}`;
/** The code and laps a ghost key names. @param {string} key */
export const runOf = (key) => {
  const [code, , laps] = key.slice(GHOST.length).split(":");
  return { code, laps: Number(laps) };
};

/** @param {TrackStore} store */
const readClock = (store) => {
  const text = store.getItem(CLOCK);
  return text !== null && /^\d+$/.test(text) ? Number(text) : 0;
};

/**
 * The ghosts that can make room, in the order they go: the ones raced longest ago first, those
 * whose best time the server has not confirmed last.
 * @param {TrackStore} store @param {string} [keep] the key never offered
 */
function spare(store, keep) {
  /** @type {{ key: string, size: number, raced: number, unsent: boolean, retired: boolean }[]} */
  const list = [];
  for (const key of keysStarting(store, GHOST)) {
    if (key === keep || key === CLOCK) continue;
    const value = store.getItem(key) ?? "";
    const read = readGhost(value);
    if (read.kind !== "ghost") continue;
    const run = key.slice(GHOST.length);
    const best = store.getItem(`${PREFIX}best:${run}`);
    // Not confirmed by the server: the run this ghost is of, which is what would be sent.
    const unsent = best !== null && store.getItem(`${PREFIX}synced:${run}`) !== String(read.time);
    // A retired track's ghost is never raced again: it goes first.
    const retired = isRetiredId(run.split(":")[0]);
    list.push({ key, size: value.length, raced: read.raced, unsent, retired });
  }
  return list.sort(
    (a, b) =>
      Number(b.retired) - Number(a.retired) ||
      Number(a.unsent) - Number(b.unsent) ||
      a.raced - b.raced,
  );
}

/** @param {unknown} error */
const isFull = (error) => error instanceof Error && /quota/i.test(`${error.name} ${error.message}`);

/**
 * Write, deleting a ghost and trying again for as long as the browser says it is full: ghosts
 * never crowd out anything else. With none left, or another error, the error is thrown on.
 * @param {Store} store @param {() => void} write @param {string} [keep] the ghost being written
 */
function withRoom(store, write, keep) {
  for (;;) {
    try {
      write();
      return;
    } catch (error) {
      const all = /** @type {TrackStore} */ (store);
      const [oldest] = isFull(error) ? spare(all, keep) : [];
      if (!oldest) throw error;
      all.removeItem(oldest.key);
    }
  }
}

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
     * The ghost to race against, if there is one, marking it as raced just now. It is moved to
     * where the track's layout sits now, if it was raced with the layout elsewhere.
     * @param {string} key
     * @param {{ x: number, y: number }} at the top-left cell of the track's box now
     * @returns {import("./game/ghost.js").Ghost | null}
     */
    start(key, at) {
      try {
        const store = open();
        const entry = readGhost(store.getItem(key) ?? "");
        if (entry.kind !== "ghost") return null;
        const { time, samples } = entry;
        try {
          const clock = readClock(store) + 1;
          store.setItem(CLOCK, String(clock));
          const was = entry.at ? { x: entry.at[0], y: entry.at[1] } : undefined;
          store.setItem(key, writeGhost({ time, samples }, clock, was));
        } catch {
          // The ghost still plays; it only keeps its older place in the order.
        }
        const [x, y] = entry.at ?? [at.x, at.y];
        return {
          time,
          samples: x === at.x && y === at.y ? samples : shiftSamples(samples, at.x - x, at.y - y),
        };
      } catch {
        return null;
      }
    },

    /**
     * The ghost kept there as it is, without marking it raced, or null.
     * @param {string} key
     */
    read(key) {
      try {
        const entry = readGhost(open().getItem(key) ?? "");
        return entry.kind === "ghost" ? entry : null;
      } catch {
        return null;
      }
    },

    /** The time of the ghost kept there, or null when there is none. @param {string} key */
    time(key) {
      try {
        const entry = readGhost(open().getItem(key) ?? "");
        return entry.kind === "ghost" ? entry.time : null;
      } catch {
        return null;
      }
    },

    /**
     * Keep a run as the ghost if there is none yet or it is strictly faster, or the stored one
     * misses a gate (spec 36-04). It is written first, then the ghosts raced longest ago make
     * room.
     * @param {string} key
     * @param {number} time
     * @param {Int16Array} samples
     * @param {{ x: number, y: number }} [at] the top-left cell of the track's box in that run
     * @param {{ stale?: boolean, downloaded?: boolean }} [how] `stale`: the stored ghost misses a
     *   gate. `downloaded`: it came from the server, so it is never sent up.
     * @returns {boolean} whether it was kept
     */
    finish(key, time, samples, at, { stale = false, downloaded = false } = {}) {
      try {
        const store = open();
        const text = store.getItem(key);
        const before = text === null ? null : readGhost(text);
        if (before && before.kind !== "ghost") return false;
        if (!stale && !isFaster(before, time)) return false;
        const clock = readClock(store) + 1;
        const entry = writeGhost({ time, samples }, clock, at);
        if (entry.length > limit) return false;
        withRoom(store, () => store.setItem(key, entry), key);
        try {
          if (downloaded) store.setItem(SYNCED + key.slice(GHOST.length), String(time));
          store.setItem(CLOCK, String(clock));
        } catch {
          // Only the order of ghosts suffers.
        }
        const others = spare(store, key);
        let total = keysStarting(store, GHOST)
          .filter((k) => k !== CLOCK)
          .reduce((n, k) => n + (store.getItem(k)?.length ?? 0), 0);
        for (const old of others) {
          if (total <= limit) break;
          store.removeItem(old.key);
          total -= old.size;
        }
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
/** How the other racers' names show in a live race (spec 15-01). */
export const NAME_SIZES = /** @type {const} */ (["small", "big", "off"]);
const HIT_CHOICES = /** @type {import("./game/collision.js").Hits[]} */ (
  Object.keys(HIT_STRENGTHS)
);
const SKID_CHOICES = /** @type {import("./game/collision.js").Skid[]} */ (Object.keys(SKID_STEPS));
/** What Generate was last asked for (spec 25-07). */
const GEN_LENGTHS = /** @type {const} */ (["small", "medium", "long"]);
/** How many obstacles Generate obstacles was last asked for (spec 33-04). */
const GEN_AMOUNTS = /** @type {const} */ (["few", "some", "many"]);
/** Where the player starts against the computer (spec 23-06). */
export const START_CHOICES = /** @type {const} */ (["front", "back", "random"]);
/** @typedef {{ size: (typeof SIZES)[number], controls: (typeof CONTROL_MODES)[number], ghost: boolean, look: import("./game/cars.js").Look, theme?: string, names: (typeof NAME_SIZES)[number], opponents: number, level: (typeof OPPONENT_LEVELS)[number], start: (typeof START_CHOICES)[number], collision: boolean, hits: import("./game/collision.js").Hits, skid: import("./game/collision.js").Skid, last?: import("./game/race-screen.js").LastRaced, built?: import("./game/builder.js").BuiltRef, genLength?: (typeof GEN_LENGTHS)[number], table?: import("./game/track.js").TableSize, off?: string[], recent?: import("./game/track.js").TileType[], genAmount?: (typeof GEN_AMOUNTS)[number], tournament?: import("./game/tournament.js").Setup }} Settings `last` is the last track raced, absent until one is; `built` the track last opened or saved in the builder */
const SETTINGS = `${PREFIX}settings`;
/** @type {Settings} */
const DEFAULTS = {
  size: "normal",
  controls: "auto",
  ghost: true,
  look: DEFAULT_LOOK,
  names: "big",
  opponents: 0,
  level: "medium",
  start: "front",
  collision: false,
  hits: "normal",
  skid: "none",
};

/** A stored look: only the known words match, each part on its own, so anything else reads as today's. @param {any} stored @returns {import("./game/cars.js").Look} */
const readLook = (stored) => {
  const style = readStyle(stored?.style);
  return {
    primary: PRIMARIES.find((w) => w === stored?.primary) ?? DEFAULT_LOOK.primary,
    secondary: SECONDARIES.find((w) => w === stored?.secondary) ?? DEFAULT_LOOK.secondary,
    pattern: PATTERNS.find((w) => w === stored?.pattern) ?? DEFAULT_LOOK.pattern,
    ...(style ? { style } : {}),
  };
};
/** @param {import("./game/cars.js").Look} a @param {import("./game/cars.js").Look} b */
const sameLook = (a, b) =>
  a.primary === b.primary &&
  a.secondary === b.secondary &&
  a.pattern === b.pattern &&
  a.style === b.style;

/**
 * The player's settings: one entry, `{ v: 1, size, controls, ghost, look, names, opponents, level, start, collision, hits, skid }`, and `genLength` once a length was chosen for Generate, `table`, the size last chosen for a track, `off`, the pieces switched off, `recent`, the palette's order, `genAmount` once Generate obstacles has, and `tournament` once a tournament was set up (spec 31-02). A value that is not one of the
 * known choices falls back to its default on its own (a look, part by part); storage that fails gives the defaults.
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
    const theme = THEMES.find((t) => t.id === data?.theme)?.id;
    const last = readLast(data?.last);
    const built = readBuilt(data?.built);
    const genLength = GEN_LENGTHS.find((l) => l === data?.genLength);
    const table = TABLE_SIZES.find((t) => t === data?.table);
    const genAmount = GEN_AMOUNTS.find((a) => a === data?.genAmount);
    return {
      size: size ?? DEFAULTS.size,
      controls: controls ?? DEFAULTS.controls,
      // Only an explicit false turns ghosts off; an older entry has no field and reads On.
      ghost: data?.ghost !== false,
      look: readLook(data?.look),
      names: NAME_SIZES.find((n) => n === data?.names) ?? DEFAULTS.names,
      opponents: [1, 2, 3].find((n) => n === data?.opponents) ?? DEFAULTS.opponents,
      level: OPPONENT_LEVELS.find((l) => l === data?.level) ?? DEFAULTS.level,
      start: START_CHOICES.find((s) => s === data?.start) ?? DEFAULTS.start,
      collision: data?.collision === true,
      hits: HIT_CHOICES.find((h) => h === data?.hits) ?? DEFAULTS.hits,
      skid: SKID_CHOICES.find((k) => k === data?.skid) ?? DEFAULTS.skid,
      ...(theme ? { theme } : {}),
      ...(last ? { last } : {}),
      ...(built ? { built } : {}),
      ...(genLength ? { genLength } : {}),
      ...(table ? { table } : {}),
      ...(Array.isArray(data?.off) ? { off: [...readOff(data.off)] } : {}),
      ...(Array.isArray(data?.recent) ? { recent: readOrder(data.recent) } : {}),
      ...(genAmount ? { genAmount } : {}),
      ...(data?.tournament ? { tournament: readSetup(data.tournament) } : {}),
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
          next.ghost === now.ghost &&
          next.names === now.names &&
          next.opponents === now.opponents &&
          next.level === now.level &&
          next.start === now.start &&
          next.collision === now.collision &&
          next.hits === now.hits &&
          next.skid === now.skid &&
          next.theme === now.theme &&
          next.genLength === now.genLength &&
          next.table === now.table &&
          String(next.off) === String(now.off) &&
          String(next.recent) === String(now.recent) &&
          next.genAmount === now.genAmount &&
          JSON.stringify(next.tournament) === JSON.stringify(now.tournament) &&
          sameLook(next.look, now.look) &&
          JSON.stringify(next.last) === JSON.stringify(now.last) &&
          JSON.stringify(next.built) === JSON.stringify(now.built);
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
 * A delete the server has not confirmed yet, retried until it does: Opt out (`player`), Delete my
 * times (`runs`) or a log out (`token`).
 * @typedef {{ what: "player" | "runs" | "token", id: string, token: string }} Pending
 * @typedef {{
 *   id: string, name: string, token: string | null, choice: (typeof SYNC_CHOICES)[number],
 *   races: number, panel: boolean, pending: Pending[],
 *   owed: Record<string, number>, batch: Batch | null, lookOwed: boolean,
 * }} Account
 * @typedef {{ send: string, tries: { key: string, count: number }[] }} Batch
 * @typedef {{ key: string, code: string, mode: Mode, laps: number, time: number, ghost: string | null, at: [number, number] | null, table: [number, number] | null }} UnsentRun
 */
const ACCOUNT = `${PREFIX}account`;
const SYNCED = `${PREFIX}synced:`;
const BEST = `${PREFIX}best:`;

/** A guest has no claimed name: no token. Guests play fully, send nothing and show as "Guest" (spec 07-07). @param {Pick<Account, "token">} account */
export const isGuest = (account) => account.token === null;

/** Best times are sent only for a player who is logged in and has Sync on. @param {Pick<Account, "token" | "choice">} account */
export const isSyncing = (account) => account.token !== null && account.choice === "sync";

/**
 * A track's id (specs 10-03 and 27-01): `T`, a format digit, URL-safe base64, and for a surfaced
 * track "." and its "S1", "O1" and "P1" sections. @param {string} id
 */
export const isTrackCode = (id) => /^T\d[A-Za-z0-9_-]+(\.[SOP]1[A-Za-z0-9_-]+)*$/.test(id);

/** The tries not sent yet, by `code:mode:laps`: whole numbers above 0. @param {unknown} data */
const readOwed = (data) => {
  /** @type {Record<string, number>} */
  const owed = {};
  if (typeof data === "object" && data !== null) {
    for (const [key, count] of Object.entries(data)) {
      const known = !isRetiredId(key.split(":")[0]);
      if (known && Number.isInteger(count) && count > 0 && count < 1e6) owed[key] = count;
    }
  }
  return owed;
};

/** The tries frozen under a send ID, kept to be resent as they are. @param {unknown} data @returns {Batch | null} */
const readBatch = (data) => {
  if (typeof data !== "object" || data === null) return null;
  const { send, tries } = /** @type {Batch} */ (data);
  if (typeof send !== "string" || !Array.isArray(tries)) return null;
  const good = tries.filter(
    (t) =>
      typeof t?.key === "string" &&
      !isRetiredId(t.key.split(":")[0]) &&
      Number.isInteger(t.count) &&
      t.count > 0,
  );
  return good.length > 0 ? { send, tries: good } : null;
};

/** @param {unknown} p @returns {p is Pending} */
const isPending = (p) =>
  typeof p === "object" &&
  p !== null &&
  ["player", "runs", "token"].includes(/** @type {Pending} */ (p).what) &&
  typeof (/** @type {Pending} */ (p).id) === "string" &&
  typeof (/** @type {Pending} */ (p).token) === "string";

/**
 * The player as the server knows them, kept on this phone: one entry, `{ v: 1, ...Account }`, and a
 * `synced:<track>:<mode>:<laps>` mark beside each best time the server has confirmed. The ID and
 * name are made the first time and sent only once Sync is on.
 * @param {() => TrackStore} open gives the storage; it may throw
 * @param {{ newId: () => string, newName: () => string, isName: (name: string) => boolean,
 *   passes?: typeof ghostPasses, builtIns?: typeof TRACKS }} make `passes` says whether a ghost
 *   passes a track's gates
 */
export function createAccount(
  open,
  { newId, newName, isName, passes: check = ghostPasses, builtIns = TRACKS },
) {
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
    owed: {},
    batch: null,
    lookOwed: false,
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
      owed: readOwed(data.owed),
      batch: readBatch(data.batch),
      // A look change not yet confirmed by the server (spec 13-02); an older entry has none.
      lookOwed: data.lookOwed === true,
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
      return { ...fallback, pending: [...fallback.pending], owed: { ...fallback.owed } };
    }
  }

  /** Whether a run passes its gates, remembered for a visit. @type {Map<string, boolean>} */
  const passed = new Map();
  /**
   * Judged by the saved track's gates, else those kept beside its times, else the default ones.
   * @param {TrackStore} store @param {string} run its `code:mode:laps`
   * @param {{ track: Track, mode: Mode } | undefined} saved
   * @param {import("./game/ghost.js").Ghost & { at: [number, number] | null }} ghost
   */
  const passes = (store, run, saved, ghost) => {
    const [code, , laps] = run.split(":");
    const read = saved ?? withCodes(builtIns).find((t) => t.code === code) ?? readTrackId(code);
    // A code this game cannot read is left to the server.
    if ("ok" in read && !read.ok) return true;
    const held = /** @type {{ track: Track, mode: Mode }} */ (read);
    const route = saved ? "" : readMark(store, code).layers;
    const marked = readLayers(held.track, held.mode, joinLayers(route, code));
    const track = saved || !marked.ok ? held.track : marked.track;
    const id = `${run}:${ghost.time}:${routeOf(writeLayers(track, held.mode) ?? "")}`;
    let fits = passed.get(id);
    if (fits === undefined) {
      fits = check(track, held.mode, Number(laps), ghost);
      passed.set(id, fits);
    }
    return fits;
  };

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
    /**
     * The runs the server has not confirmed, oldest key first: each best time with the ghost it
     * was set with. When that one misses a gate or is gone, the ghost's own slower run goes
     * instead (spec 36-04); a downloaded ghost is marked sent already.
     */
    unsent() {
      try {
        const store = open();
        /** @type {UnsentRun[]} */
        const runs = [];
        // The table each saved track was made for, which the server needs to check a fall (spec
        // 09-06): its columns and rows.
        /** @type {Map<string, [number, number]>} */
        const tables = new Map();
        /** @type {Map<string, { track: Track, mode: Mode }>} */
        const savedBy = new Map();
        for (const saved of keysStarting(store, TRACK)) {
          const entry = readEntry(store.getItem(saved) ?? "");
          if (entry.kind === "track" && entry.code) {
            tables.set(entry.code, [entry.track.cols, entry.track.rows]);
            savedBy.set(entry.code, entry);
          }
        }
        for (const full of keysStarting(store, BEST).sort()) {
          const key = full.slice(BEST.length);
          const [code, mode, lapsText] = key.split(":");
          if (!isTrackCode(code) || !MODES.includes(mode) || isRetiredId(code)) continue;
          const best = parse(store.getItem(full));
          if (best === null) continue;
          const ghost = readGhost(store.getItem(`${GHOST}${key}`) ?? "");
          if (ghost.kind !== "ghost" || ghost.time < best) continue;
          if (store.getItem(SYNCED + key) === String(ghost.time)) continue;
          if (!passes(store, key, savedBy.get(code), ghost)) continue;
          runs.push({
            key,
            code,
            mode: /** @type {Mode} */ (mode),
            laps: Number(lapsText),
            time: ghost.time,
            ghost: writeSamples(ghost.samples),
            at: ghost.at,
            table: tables.get(code) ?? null,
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
