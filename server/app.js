// The server's HTTP API, version 1 (api/openapi.json): claim or rename a racer name, log in with
// the name and PIN, log out, send runs, delete runs, Opt out. Every write carries a token issued
// at claim or login; the database keeps only its SHA-256, and the PIN only as a scrypt hash.
// Limits by address are counted in memory only; the log names the address of each call.
import { createHash, randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { EVERY, FIELDS, MAX_STEPS } from "../src/game/ghost.js";
import { racerKey, randomName, readName } from "../src/game/names.js";
import { keptLook, strictLook } from "../src/game/cars.js";
import { isPin, isStrongPin } from "../src/game/pin.js";
import { LIMITS, createWindow, ipKeys } from "./abuse.js";
import { builtInsOf, createBoards, fingerprintOfCode } from "./boards.js";
import { checkStored, createJudge, refuse } from "./check.js";
import { MAX_CODE, readCode } from "../src/game/code.js";
import {
  onlyRemovesGates,
  readLayers,
  readTrackId,
  sizeTrack,
  surfacesOf,
} from "../src/game/layers.js";
import { MAX_COLS, MAX_ROWS } from "../src/game/track.js";
import { createResults } from "./results.js";
import { nameUnnamed } from "./db.js";
import { createNames } from "./names.js";
import { RULES_VERSION } from "../src/game/rules.js";
import { NO_FLAGS } from "./flags.js";
import { failed, isLocked } from "./locks.js";
import { COST, checkPin, createLimit, hashPin } from "./pin.js";
import { TRACKS } from "../src/game/tracks.js";
import { LIVE_PATH, createLive } from "./live.js";

/** The largest body taken: anything over gets 413. */
export const MAX_BODY = 256 * 1024;
/** Calls a minute for one player ID; beyond it 429. */
export const CALLS_PER_MINUTE = 10;
/** A player's own limit for ghost checks, so choosing tracks never uses up the other one. */
const GHOST_CALLS_PER_MINUTE = 30;
/** The same for asking for one's own published tracks (spec 20-05). */
const OWN_TRACK_CALLS_PER_MINUTE = 30;
/** Tokens kept for one player: past this the oldest is dropped. */
const MAX_TOKENS = 10;
/** The most laps a run may have. */
const MAX_LAPS = 9;
/** The longest author name a search may ask for: two of the longest list words. */
const MAX_NAME = 22;
/** The longest packed ghost a run may carry: the samples of the longest race, in base64. */
const MAX_GHOST = Math.ceil(((Math.floor(MAX_STEPS / EVERY) + 1) * FIELDS * 2) / 3) * 4;
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** Failed logins an hour, server-wide, past which new logins are refused before scrypt runs. */
export const FAILURES_PER_HOUR = 100;
/** scrypt runs at once; the rest wait. */
const HASHES_AT_ONCE = 4;
/** The game's own address; localhost on any port is allowed too, for development and the tests. */
export const GAME_ORIGIN = "https://tabletop-racers.marcberthelette.com";
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/;

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** A token, and a track fingerprint: 32 bytes in URL-safe base64, 43 characters. */
const KEY = /^[A-Za-z0-9_-]{43}$/;
/** What a run takes besides its ghost, counted against the player's bytes. */
const ROW_BYTES = 100;
const SQLITE_CONSTRAINT_UNIQUE = 2067;
const SQLITE_CONSTRAINT_PRIMARYKEY = 1555;

/** A request that is refused, with its status. */
class Refusal extends Error {
  /** @param {number} status @param {string} error @param {Record<string, unknown>} [extra] */
  constructor(status, error, extra = {}) {
    super(error);
    this.status = status;
    this.body = { error, ...extra };
  }
}

/** @param {string} token */
const hash = (token) => createHash("sha256").update(token).digest("base64url");

/** @param {unknown} value @returns {value is Record<string, unknown>} */
const isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);

/** @param {Record<string, unknown>} body @param {string[]} keys */
const only = (body, keys) => Object.keys(body).every((k) => keys.includes(k));

/**
 * The query of the list of tracks (spec 17-01), or null for anything outside its rules.
 * @param {URLSearchParams} query
 */
function readFind(query) {
  const fields = ["laps", "mode", "author", "page"];
  const keys = [...query.keys()];
  if (new Set(keys).size !== keys.length || !keys.every((k) => fields.includes(k))) return null;
  const laps = query.get("laps");
  const mode = query.get("mode");
  const author = query.get("author");
  const page = query.get("page") ?? "1";
  if (laps !== null && !/^[1-5]$/.test(laps)) return null;
  if (mode !== null && mode !== "laps" && mode !== "aToB") return null;
  if (author !== null && (author.length < 1 || author.length > MAX_NAME)) return null;
  if (!/^[1-9][0-9]*$/.test(page) || !Number.isSafeInteger(Number(page) * 100)) return null;
  return { laps: laps === null ? null : Number(laps), mode, author, page: Number(page) };
}

/**
 * One run as the game sends it, or null when any part is malformed.
 * @param {unknown} run
 */
function readRun(run) {
  if (!isObject(run) || !only(run, ["track", "mode", "laps", "time", "ghost", "at", "table"])) {
    return null;
  }
  const { track, mode, laps, time, ghost } = run;
  // Where the run's layout sat on the grid, so a board ghost can be moved onto another layout.
  const at = run.at ?? null;
  if (at !== null && !isPlace(at)) return null;
  // The size of the table the run was raced on (spec 09-06): only with where the layout sat.
  const table = run.table ?? null;
  if (table !== null && (at === null || !isTable(table))) return null;
  if (typeof track !== "string" || !KEY.test(track)) return null;
  if (mode !== "laps" && mode !== "aToB") return null;
  if (!Number.isInteger(laps) || Number(laps) < 1 || Number(laps) > MAX_LAPS) return null;
  if (mode === "aToB" && laps !== 1) return null;
  if (!Number.isInteger(time) || Number(time) < 1 || Number(time) > MAX_STEPS) return null;
  // A ghost of the wrong length is a run that is not valid, not a bad call: the judge refuses it
  // quietly (spec 09-07). Only its type and size are checked here.
  if (ghost !== null && (typeof ghost !== "string" || ghost.length > MAX_GHOST)) return null;
  return {
    track,
    mode,
    laps: Number(laps),
    time: Number(time),
    ghost: /** @type {string | null} */ (ghost),
    at: /** @type {[number, number] | null} */ (at),
    table: /** @type {[number, number] | null} */ (table),
  };
}

/** The most tries one send may carry, and the least time (steps' worth in ms) one race takes: the countdown. */
const MAX_SEND_TRIES = 50;
const MIN_RACE_MS = 3000;

/**
 * The tries of a send as `{ track, mode, laps, count }[]`, or null when any part is malformed.
 * @param {unknown} list
 */
function readTries(list) {
  if (!Array.isArray(list) || list.length > MAX_SEND_TRIES) return null;
  const seen = new Set();
  const out = [];
  for (const t of list) {
    if (!isObject(t) || !only(t, ["track", "mode", "laps", "count"])) return null;
    const { track, mode, laps, count } = t;
    if (typeof track !== "string" || !KEY.test(track)) return null;
    if (mode !== "laps" && mode !== "aToB") return null;
    if (!Number.isInteger(laps) || Number(laps) < 1 || Number(laps) > MAX_LAPS) return null;
    if (!Number.isInteger(count) || Number(count) < 1 || Number(count) > 1000) return null;
    const key = `${track} ${mode} ${laps}`;
    if (seen.has(key)) return null;
    seen.add(key);
    out.push({ track, mode, laps: Number(laps), count: Number(count) });
  }
  return out;
}

/** A table's size: columns and rows, within the grid's own limits. @param {unknown} table */
const isTable = (table) =>
  Array.isArray(table) &&
  table.length === 2 &&
  table.every((n) => Number.isInteger(n)) &&
  table[0] >= 1 &&
  table[0] <= MAX_COLS &&
  table[1] >= 1 &&
  table[1] <= MAX_ROWS;

/** A layout's position: two whole numbers, each a grid cell. @param {unknown} at */
const isPlace = (at) =>
  Array.isArray(at) && at.length === 2 && at.every((n) => Number.isInteger(n) && n >= 0 && n < 100);

/**
 * The server. Calls are counted per ID, and failed logins server-wide, in memory only, reset when
 * it restarts; locks on names are kept in the database.
 * @param {{
 *   db: import("node:sqlite").DatabaseSync,
 *   pepper: Buffer,
 *   now?: () => number,
 *   cost?: { N: number, r: number, p: number },
 *   limits?: Partial<typeof LIMITS>,
 *   size?: () => number,
 *   log?: (call: { id: string | null, address?: string, route: string, status: number }) => void,
 *   judge?: import("./check.js").Judge,
 *   flagLog?: import("./flags.js").FlagLog,
 *   random?: () => number,
 *   live?: Partial<Parameters<typeof createLive>[0]>,
 *   tracks?: typeof TRACKS,
 * }} options `tracks` are the built-in ones
 */
export function createApp({
  db,
  pepper,
  now = Date.now,
  cost = COST,
  limits = {},
  size = () => databaseBytes(db),
  log = () => {},
  tracks = TRACKS,
  judge = createJudge(db, builtInsOf(tracks)),
  flagLog = NO_FLAGS,
  random = Math.random,
  live: liveOptions = {},
}) {
  const max = { ...LIMITS, ...limits };
  const builtIns = builtInsOf(tracks);
  const builtInPrints = new Set(builtIns.map((b) => b.fingerprint));
  const isBuiltIn = (/** @type {string} */ fingerprint) => builtInPrints.has(fingerprint);
  const boards = createBoards(db, now, builtIns);
  // After the built-in rows exist and before the first cleanup (spec 20-01).
  nameUnnamed(db, random, builtIns);
  const names = createNames(db, random);
  const results = createResults(db);
  const sql = {
    player: db.prepare("SELECT id, name, name_key, pin FROM players WHERE id = ?"),
    named: db.prepare("SELECT id, name, pin, look FROM players WHERE name_key = ?"),
    look: db.prepare("SELECT look FROM players WHERE id = ?"),
    setLook: db.prepare("UPDATE players SET look = ? WHERE id = ?"),
    owner: db.prepare("SELECT player FROM tokens WHERE hash = ?"),
    holder: db.prepare("SELECT id FROM players WHERE name_key = ?"),
    create: db.prepare(
      "INSERT INTO players (id, name, name_key, created, active, pin, look) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ),
    revoke: db.prepare("DELETE FROM tokens WHERE hash = ?"),
    lock: db.prepare("SELECT failures, round, until, last FROM locks WHERE name_key = ?"),
    setLock: db.prepare(
      "INSERT OR REPLACE INTO locks (name_key, failures, round, until, last) VALUES (?, ?, ?, ?, ?)",
    ),
    unlock: db.prepare("DELETE FROM locks WHERE name_key = ?"),
    rename: db.prepare("UPDATE players SET name = ?, name_key = ?, active = ? WHERE id = ?"),
    active: db.prepare("UPDATE players SET active = ? WHERE id = ?"),
    token: db.prepare("INSERT INTO tokens (hash, player, created) VALUES (?, ?, ?)"),
    trim: db.prepare(
      `DELETE FROM tokens WHERE player = ? AND hash NOT IN
        (SELECT hash FROM tokens WHERE player = ? ORDER BY created DESC, rowid DESC LIMIT ?)`,
    ),
    remove: db.prepare("DELETE FROM players WHERE id = ?"),
    lastSend: db.prepare(
      "SELECT coalesce((SELECT max(at) FROM sends WHERE player = ?), (SELECT created FROM players WHERE id = ?)) AS at",
    ),
    seen: db.prepare("SELECT 1 FROM sends WHERE player = ? AND send = ?"),
    sent: db.prepare("INSERT INTO sends (player, send, at) VALUES (?, ?, ?)"),
    // The first publish sets the code, the time and the author; a track published once never
    // takes another author, whatever happens to the first.
    publish: db.prepare(
      "UPDATE tracks SET code = ?, published = ?, author = ?, layers = ? WHERE fingerprint = ? AND published IS NULL",
    ),
    layers: db.prepare("UPDATE tracks SET layers = ? WHERE fingerprint = ?"),
    holding: db.prepare(
      `SELECT count(*) AS rows, coalesce(sum(coalesce(length(g.ghost), 0) + ${ROW_BYTES}), 0) AS bytes
        FROM results r LEFT JOIN ghosts g ON g.player = r.player AND g.track = r.track
          AND g.layer = r.layer AND g.laps = r.laps
        WHERE r.player = ? AND r.time IS NOT NULL`,
    ),
    held: db.prepare(
      `SELECT r.time FROM results r JOIN tracks t ON t.id = r.track
        WHERE r.player = ? AND t.fingerprint = ? AND r.layer = 0 AND r.laps = ?
          AND r.time IS NOT NULL`,
    ),
  };

  // Per address, new players per address and server-wide, and renames per player: memory only.
  const ipCalls = createWindow(max.ipCalls, MINUTE);
  const ipNew = createWindow(max.ipNew, DAY);
  const newPlayers = createWindow(max.newPerDay, DAY);
  const renames = createWindow(max.renamesPerDay, DAY);
  const publishes = createWindow(max.publishesPerHour, HOUR);
  const ghostChecks = createWindow(GHOST_CALLS_PER_MINUTE, MINUTE);
  const ownTracks = createWindow(OWN_TRACK_CALLS_PER_MINUTE, MINUTE);

  /** The address the call came from: Cloudflare's header, else the socket's. @param {import("node:http").IncomingMessage} req */
  const addressOf = (req) => {
    const header = req.headers["cf-connecting-ip"];
    return typeof header === "string" && header ? header : req.socket.remoteAddress;
  };

  /** Writes are refused once the database is at its size cap. */
  function roomLeft() {
    if (size() >= max.dbBytes) throw new Refusal(507, "database full");
  }

  /** @type {Map<string, number[]>} the times of each ID's calls in the last minute */
  const calls = new Map();
  /** Count a call for this ID, refusing it past the limit. @param {string} id */
  function count(id) {
    const at = now();
    const recent = (calls.get(id) ?? []).filter((t) => t > at - MINUTE);
    if (recent.length >= CALLS_PER_MINUTE) throw new Refusal(429, "too many calls");
    recent.push(at);
    calls.set(id, recent);
  }
  // Forget IDs that have not called for a minute, so the map does not grow without end.
  const sweep = setInterval(() => {
    const at = now();
    for (const [id, times] of calls) if (times.every((t) => t <= at - MINUTE)) calls.delete(id);
    for (const window of [ipCalls, ipNew, newPlayers, renames, publishes, ghostChecks, ownTracks]) {
      window.sweep(at);
    }
  }, MINUTE);
  sweep.unref();

  /**
   * The player the token belongs to must be this ID. Answers the token's hash.
   * @param {import("node:http").IncomingMessage} req @param {string} id
   */
  function authorise(req, id) {
    const match = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization ?? "");
    const tokenHash = match ? hash(match[1]) : "";
    const owner = match ? sql.owner.get(tokenHash)?.player : undefined;
    if (owner !== id) {
      throw sql.player.get(id) ? new Refusal(401, "unauthorised") : new Refusal(404, "no player");
    }
    sql.active.run(now(), id);
    return tokenHash;
  }

  const limit = createLimit(HASHES_AT_ONCE);
  /** @param {string} pin */
  const hashOf = (pin) => limit(() => hashPin(pin, pepper, cost));
  /** Checked against an unknown name, so its answer takes as long as a wrong PIN. */
  let dummy = /** @type {Promise<string> | null} */ (null);
  /** @type {number[]} the times of failed logins in the last hour, server-wide */
  let failures = [];

  /**
   * A PIN tried for a name: refused while the name is locked or the server has had too many
   * failures this hour, and counted toward both when wrong. An unknown name is a wrong PIN.
   * @param {string} key the name's key @param {string} pin @param {string | null} stored its hash
   */
  async function tryPin(key, pin, stored) {
    const lock = /** @type {import("./locks.js").Lock | undefined} */ (sql.lock.get(key));
    if (isLocked(lock, now())) throw new Refusal(423, "locked");
    failures = failures.filter((t) => t > now() - HOUR);
    if (failures.length >= FAILURES_PER_HOUR) throw new Refusal(503, "busy");
    dummy ??= hashOf("000000");
    // Waited for outside the limit, so checks holding every slot never wait on it.
    const against = stored ?? (await dummy);
    const right = await limit(() => checkPin(pin, against, pepper));
    if (right && stored !== null) {
      sql.unlock.run(key);
      return;
    }
    const at = now();
    failures.push(at);
    // Read again: other tries may have counted while this one hashed.
    const next = failed(
      /** @type {import("./locks.js").Lock | undefined} */ (sql.lock.get(key)),
      at,
    );
    sql.setLock.run(key, next.failures, next.round, next.until, next.last);
    throw new Refusal(401, "wrong name or PIN");
  }

  /** A stored look as the object, or null when there is none or it no longer validates. @param {unknown} text */
  const readLook = (text) => {
    if (typeof text !== "string") return null;
    try {
      return keptLook(JSON.parse(text));
    } catch {
      return null;
    }
  };

  /**
   * PUT /players/<id>/look: the account's look, the last one set. The same look again changes nothing.
   * The token is asked first, then the player, then the words; a refusal never echoes the body.
   * @param {import("node:http").IncomingMessage} req @param {string} id @param {() => Promise<unknown>} readBody
   */
  async function putLook(req, id, readBody) {
    count(id);
    authorise(req, id);
    const sent = strictLook(await readBody());
    if (sent === null) throw new Refusal(400, "bad look");
    // A game that names no theme (an older one) keeps the one held.
    const style = sent.style ?? readLook(sql.look.get(id)?.look)?.style;
    const look = style === undefined ? sent : { ...sent, style };
    const text = JSON.stringify(look);
    if (sql.look.get(id)?.look !== text) {
      roomLeft();
      sql.setLook.run(text, id);
    }
    return { status: 200, body: look };
  }

  /** A new token for the player, keeping only the newest few. @param {string} id */
  function issue(id) {
    const token = randomBytes(32).toString("base64url");
    sql.token.run(hash(token), id, now());
    sql.trim.run(id, id, MAX_TOKENS);
    return token;
  }

  /** A free name to offer when the one asked for is taken. */
  function suggestion() {
    for (;;) {
      const name = randomName(Math.random);
      if (!sql.holder.get(racerKey(name))) return name;
    }
  }

  /** @param {unknown} error */
  const isTaken = (error) =>
    /** @type {{ errcode?: number }} */ (error)?.errcode === SQLITE_CONSTRAINT_UNIQUE;

  /**
   * PUT /players/<id>: claim a name for a new ID with a PIN, rename with the token, or, after a
   * lost reply, claim again with the same PIN for a new token.
   * @param {import("node:http").IncomingMessage} req @param {string} id @param {unknown} body
   */
  async function putPlayer(req, id, body) {
    if (!isObject(body) || !only(body, ["name", "pin", "look"])) throw new Refusal(400, "bad body");
    const name = /** @type {string} */ (body.name);
    if (readName(name) === null) throw new Refusal(400, "not a racer name");
    // The phone's look goes with a new account as its first; for an account that exists it is
    // checked and left unused, so a claim sent again never replaces the look held.
    const look = body.look === undefined ? null : strictLook(body.look);
    if (body.look !== undefined && look === null) throw new Refusal(400, "bad look");
    const key = racerKey(name);
    const existing = sql.player.get(id);
    if (existing && body.pin !== undefined && !req.headers.authorization) {
      if (!isPin(body.pin)) throw new Refusal(400, "bad pin");
      await tryPin(
        String(existing.name_key),
        body.pin,
        /** @type {string | null} */ (existing.pin),
      );
      sql.active.run(now(), id);
      return { status: 200, body: { name: existing.name, token: issue(id) } };
    }
    if (!existing) {
      if (!isStrongPin(body.pin)) throw new Refusal(400, "weak pin");
      // Asked before the slow hash, counted only once the player is made.
      const { players } = ipKeys(addressOf(req));
      if (!ipNew.peek(players, now())) throw new Refusal(429, "too many new players");
      if (!newPlayers.peek("all", now())) throw new Refusal(503, "full today");
      roomLeft();
      const pin = await hashOf(/** @type {string} */ (body.pin));
      const at = now();
      try {
        db.exec("BEGIN");
        sql.create.run(id, name, key, at, at, pin, look ? JSON.stringify(look) : null);
        const token = issue(id);
        db.exec("COMMIT");
        ipNew.hit(players, at);
        newPlayers.hit("all", at);
        return { status: 201, body: { name, token } };
      } catch (error) {
        db.exec("ROLLBACK");
        if (isTaken(error)) throw new Refusal(409, "taken", { suggestion: suggestion() });
        const code = /** @type {{ errcode?: number }} */ (error)?.errcode;
        if (code === SQLITE_CONSTRAINT_PRIMARYKEY) throw new Refusal(401, "unauthorised");
        throw error;
      }
    }
    if (body.pin !== undefined) throw new Refusal(400, "bad body");
    authorise(req, id);
    roomLeft();
    if (!renames.peek(id, now())) throw new Refusal(429, "too many renames");
    try {
      sql.rename.run(name, key, now(), id);
    } catch (error) {
      if (isTaken(error)) throw new Refusal(409, "taken", { suggestion: suggestion() });
      throw error;
    }
    renames.hit(id, now());
    return { status: 200, body: { name } };
  }

  /**
   * POST /login: the racer name, in either order, and its PIN give a new token for that player.
   * @param {unknown} body @param {{ id: string | null }} ctx
   */
  async function login(body, ctx) {
    if (!isObject(body) || !only(body, ["name", "pin"])) throw new Refusal(400, "bad body");
    const { name, pin } = body;
    if (readName(/** @type {string} */ (name)) === null || !isPin(pin)) {
      throw new Refusal(400, "bad body");
    }
    const key = racerKey(/** @type {string} */ (name));
    const player = sql.named.get(key);
    await tryPin(key, pin, /** @type {string | null} */ (player?.pin ?? null));
    const id = String(player?.id);
    ctx.id = id;
    sql.active.run(now(), id);
    const look = readLook(player?.look);
    return {
      status: 200,
      body: { id, name: player?.name, ...(look ? { look } : {}), token: issue(id) },
    };
  }

  /**
   * A player holds at most so many bytes and runs: refuse a call that would take them past it.
   * A faster time for a run already held adds no row.
   * @param {string} id @param {{ track: string, mode: string, laps: number, ghost: string | null }[]} read
   */
  function holds(id, read) {
    const held = /** @type {{ rows: number, bytes: number }} */ (sql.holding.get(id));
    let rows = held.rows;
    let bytes = held.bytes;
    const seen = new Set();
    for (const r of read) {
      const key = `${r.track} ${r.mode} ${r.laps}`;
      if (seen.has(key) || sql.held.get(id, r.track, r.laps)) continue;
      seen.add(key);
      rows++;
      bytes += (r.ghost?.length ?? 0) + ROW_BYTES;
    }
    if (rows > max.playerRows || bytes > max.playerBytes) throw new Refusal(413, "player full");
  }

  /**
   * POST /runs: keep each run unless the player already has a faster one for it.
   * @param {import("node:http").IncomingMessage} req @param {unknown} body
   * @param {{ id: string | null }} ctx
   */
  function postRuns(req, body, ctx) {
    if (!isObject(body) || !only(body, ["id", "runs", "rules", "send", "tries"])) {
      throw new Refusal(400, "bad body");
    }
    const { id, runs, rules, send } = body;
    if (typeof id !== "string" || !ID.test(id) || !Array.isArray(runs)) {
      throw new Refusal(400, "bad body");
    }
    if (rules !== undefined && !Number.isInteger(rules)) throw new Refusal(400, "bad body");
    const tries = body.tries === undefined ? [] : readTries(body.tries);
    if (tries === null || (tries.length > 0 && (typeof send !== "string" || !ID.test(send)))) {
      throw new Refusal(400, "bad tries");
    }
    if (send !== undefined && (typeof send !== "string" || !ID.test(send))) {
      throw new Refusal(400, "bad body");
    }
    ctx.id = id;
    count(id);
    const read = /** @type {NonNullable<ReturnType<typeof readRun>>[]} */ (runs.map(readRun));
    if (read.some((r) => r === null)) throw new Refusal(400, "bad run");
    authorise(req, id);
    // A game on other rules sends nothing that counts: no time, no ghost, no try.
    if (rules !== undefined && rules !== RULES_VERSION) {
      throw new Refusal(409, "rules", { rules: RULES_VERSION });
    }
    roomLeft();
    holds(id, read);
    const at = now();
    db.exec("BEGIN");
    try {
      if (typeof send === "string" && !sql.seen.get(id, send)) {
        const total = tries.reduce((n, t) => n + t.count, 0);
        const since = at - Number(sql.lastSend.get(id, id)?.at);
        // The first race needs no wait; each one after it takes at least the countdown.
        if (total > MAX_SEND_TRIES || total > Math.floor(since / MIN_RACE_MS) + 1) {
          flagLog.add(`${id} tries ${total} in ${Math.max(0, since)} ms`);
        } else {
          for (const t of tries) {
            const track = results.track(t.track, t.mode, at);
            if (track === null) throw new Refusal(400, "bad tries");
            results.addTries(id, track, t.laps, t.count);
          }
        }
        sql.sent.run(id, send, at);
      }
      for (const r of read) {
        // A time that is not faster changes nothing, so it is not worth checking.
        const held = sql.held.get(id, r.track, r.laps);
        if (held && Number(held.time) <= r.time) continue;
        // A run on a built-in or published track is checked: one that is not valid is logged and
        // kept off the boards, and the answer is the same. Any other track has nothing to check
        // it against.
        const verdict = judge(r);
        if (verdict && !verdict.ok) {
          refuse(flagLog, id, r, verdict.reason);
          continue;
        }
        const track = results.track(r.track, r.mode, at);
        if (track === null) throw new Refusal(400, "bad run");
        results.store(id, track, r, at);
      }
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
    return { status: 200, body: { saved: read.length } };
  }

  /**
   * The list of published tracks and their authors (spec 17-01): for a logged-in account only.
   * @param {import("node:http").IncomingMessage} req @param {boolean} names
   * @param {{ id: string | null }} ctx
   */
  function find(req, names, ctx) {
    if (req.method !== "GET") throw new Refusal(405, "method not allowed");
    const id = req.headers["x-player-id"];
    if (typeof id !== "string" || !ID.test(id)) throw new Refusal(401, "unauthorised");
    ctx.id = id;
    authorise(req, id);
    const params = new URL(req.url ?? "/", "http://server").searchParams;
    const surfaced = takeSurfaces(params);
    let body;
    if (names) body = { authors: boards.authors(surfaced) };
    else {
      const query = readFind(params);
      if (!query) throw new Refusal(400, "bad_query");
      body = boards.tracks(id, { ...query, surfaced });
    }
    return { status: 200, body, headers: { "Cache-Control": "private, no-store" } };
  }

  /**
   * Whether the call asks for surfaced tracks too (spec 27-07), taking `surfaces` out of its query;
   * an older game never says, so it never gets one.
   * @param {URLSearchParams} params
   */
  function takeSurfaces(params) {
    const asked = params.getAll("surfaces");
    if (asked.length > 1 || (asked.length === 1 && asked[0] !== "1")) {
      throw new Refusal(400, "bad_query");
    }
    params.delete("surfaces");
    return asked.length === 1;
  }

  /**
   * What a published or built-in layout answers: whose it is and what it is called.
   * @param {string} fingerprint @param {string} player
   */
  function about(fingerprint, player) {
    const builtIn = isBuiltIn(fingerprint);
    const row = builtIn ? null : names.published(fingerprint);
    return {
      builtIn,
      author: row?.authorName == null ? null : String(row.authorName),
      name: row?.name == null ? null : String(row.name),
      yours: row?.named != null && row.author === player,
      newest: row?.named == null || row.current === row.id,
      layers: row == null ? "" : String(row.layers),
    };
  }

  /**
   * A change to the published tracks, or a refused one: both count toward the hourly limit.
   * @param {string} id @param {boolean} full whether the database's size cap is checked
   * @param {import("./names.js").Refused | undefined} refused
   */
  function counted(id, full, refused) {
    if (!publishes.hit(id, now())) throw new Refusal(429, "too many publishes");
    if (full) roomLeft();
    if (refused) throw new Refusal(...refused);
  }

  /**
   * PUT /tracks/<fingerprint>: publish the track whose code comes in the body (spec 09-06, part b),
   * under a unique name, or as a new version `of` a named track of the player's (spec 20-02). The
   * server reads the code itself and takes the fingerprint from it. The first publish makes the
   * player the author; the runs stored before are checked then, in the same write. With `ask` it
   * only answers and writes nothing.
   * @param {import("node:http").IncomingMessage} req @param {string} fingerprint
   * @param {unknown} body @param {{ id: string | null }} ctx
   */
  function publish(req, fingerprint, body, ctx) {
    const fields = ["id", "code", "name", "of", "ask", "layers", "surfaces"];
    if (!isObject(body) || !only(body, fields)) throw new Refusal(400, "bad body");
    const { id, code, name, of, ask, layers = "", surfaces = "" } = body;
    if (typeof id !== "string" || !ID.test(id)) throw new Refusal(400, "bad body");
    if (of !== undefined && typeof of !== "string") throw new Refusal(400, "bad body");
    if (ask !== undefined && typeof ask !== "boolean") throw new Refusal(400, "bad body");
    if (ask && (name !== undefined || of !== undefined)) throw new Refusal(400, "bad body");
    ctx.id = id;
    count(id);
    authorise(req, id);
    const read =
      typeof code === "string" && code.length <= MAX_CODE
        ? readCode(code)
        : /** @type {const} */ ({ ok: false });
    // The track on the table its surfaces name (spec 34-02); none for a bare `T7` code.
    const sized =
      read.ok && typeof surfaces === "string"
        ? sizeTrack(String(code), read.track, surfaces)
        : null;
    // A surfaced track is named by its id, the code and its surfaces (spec 27-07).
    const good =
      typeof surfaces === "string" &&
      (surfaces === "" ||
        (read.ok &&
          sized !== null &&
          surfacesOf(surfaces) === surfaces &&
          readLayers(sized, read.mode, surfaces).ok));
    const stored = surfaces === "" ? String(code) : `${code}.${surfaces}`;
    const fits = read.ok && good && sized !== null && fingerprintOfCode(stored) === fingerprint;
    if (ask) {
      if (read.ok && !good) throw new Refusal(400, "bad layers");
      if (!fits) throw new Refusal(400, "bad code");
      if (!isBuiltIn(fingerprint) && !names.published(fingerprint)) {
        throw new Refusal(404, "no track");
      }
      return { status: 200, body: { already: true, ...about(fingerprint, id) } };
    }
    // A refused code is counted, so the address cannot be used to try codes for free.
    if (read.ok && !good) {
      counted(id, true, [400, "bad layers"]);
    }
    if (!fits || !read.ok || !sized) {
      counted(id, true, [400, "bad code"]);
      throw new Refusal(400, "bad code");
    }
    // The gates (spec 36-03), kept only when this layout is first published.
    if (!isGates(sized, read.mode, layers)) counted(id, true, [400, "bad layers"]);
    const plan = names.publish(
      fingerprint,
      id,
      { name, of, surfaces: /** @type {string} */ (surfaces) },
      isBuiltIn,
    );
    // A call that changes nothing is not counted (spec 09-06).
    if ("refused" in plan) counted(id, false, plan.refused);
    else if (plan.change) counted(id, true, undefined);
    const already = names.published(fingerprint) !== null || isBuiltIn(fingerprint);
    if ("change" in plan && plan.change) {
      const at = now();
      db.exec("BEGIN");
      try {
        const track = results.track(fingerprint, read.mode, at);
        if (track === null) throw new Refusal(400, "bad code");
        if (!already) {
          sql.publish.run(stored, at, id, /** @type {string} */ (layers), fingerprint);
        }
        names.write(plan, track, id);
        // The runs stored before are checked now, in the same write: a board never shows one that
        // is not valid.
        if (!already) checkStored(db, judge, flagLog, fingerprint);
        db.exec("COMMIT");
      } catch (error) {
        if (db.isTransaction) db.exec("ROLLBACK");
        throw error;
      }
      boards.clear();
    }
    return { status: already ? 200 : 201, body: { already, ...about(fingerprint, id) } };
  }

  /**
   * PUT /tracks/<fingerprint>/name (spec 20-02): the author renames every version at once.
   * @param {import("node:http").IncomingMessage} req @param {string} fingerprint
   * @param {unknown} body @param {{ id: string | null }} ctx
   */
  function rename(req, fingerprint, body, ctx) {
    if (!isObject(body) || !only(body, ["id", "name"])) throw new Refusal(400, "bad body");
    const { id, name } = body;
    if (typeof id !== "string" || !ID.test(id)) throw new Refusal(400, "bad body");
    ctx.id = id;
    count(id);
    authorise(req, id);
    const known = KEY.test(fingerprint) && !isBuiltIn(fingerprint) ? fingerprint : null;
    const plan = names.rename(known, id, name);
    if ("refused" in plan) {
      counted(id, false, plan.refused);
      throw new Refusal(...plan.refused);
    }
    if (plan.change) {
      counted(id, true, undefined);
      plan.write();
      boards.clear();
    }
    return { status: 200, body: { name: plan.name } };
  }

  /**
   * PUT /tracks/<fingerprint>/layers (spec 21-03): the author removes gates (spec 36-03); one is
   * never added back, so every entry already on a board stays valid.
   * @param {import("node:http").IncomingMessage} req @param {string} fingerprint
   * @param {unknown} body @param {{ id: string | null }} ctx
   */
  function removeWaypoints(req, fingerprint, body, ctx) {
    if (!isObject(body) || !only(body, ["id", "layers"])) throw new Refusal(400, "bad body");
    const { id, layers } = body;
    if (typeof id !== "string" || !ID.test(id)) throw new Refusal(400, "bad body");
    ctx.id = id;
    count(id);
    authorise(req, id);
    if (!publishes.peek(id, now())) throw new Refusal(429, "too many publishes");
    /** A refused call counts too. @param {import("./names.js").Refused} refused @returns {never} */
    const deny = (refused) => {
      counted(id, false, refused);
      throw new Refusal(...refused);
    };
    const row =
      KEY.test(fingerprint) && !isBuiltIn(fingerprint) ? names.published(fingerprint) : null;
    if (!row || row.named === null) return deny([404, "no track"]);
    if (row.author !== id) return deny([403, "not author"]);
    const stored = String(row.layers);
    const read = readTrackId(String(row.code));
    if (!read.ok || !isGates(read.track, read.mode, layers)) return deny([400, "bad layers"]);
    const next = /** @type {string} */ (layers);
    if (!onlyRemovesGates(read.track, read.mode, stored, next)) {
      return deny([409, "adds waypoint", { layers: stored }]);
    }
    if (layers !== stored) {
      counted(id, true, undefined);
      sql.layers.run(next, fingerprint);
      boards.clear();
    }
    return { status: 200, body: { layers } };
  }

  /**
   * GET /players/<id>/ghosts/<fingerprint>/<laps> (spec 18-01): the ghost of the player's own best
   * time there, on any track. With `have`, the time of the one the phone holds, 204 unless the
   * server's is faster.
   * @param {import("node:http").IncomingMessage} req @param {string} id
   * @param {string} fingerprint @param {string} lapsText @param {{ id: string | null }} ctx
   */
  function ownGhost(req, id, fingerprint, lapsText, ctx) {
    if (!ID.test(id)) throw new Refusal(400, "bad id");
    ctx.id = id;
    if (req.method !== "GET") throw new Refusal(405, "method not allowed");
    if (!ghostChecks.hit(id, now())) throw new Refusal(429, "too many calls");
    authorise(req, id);
    const laps = /^[0-9]+$/.test(lapsText) ? Number(lapsText) : 0;
    if (laps < 1 || laps > MAX_LAPS) throw new Refusal(400, "bad laps");
    const have = new URL(req.url ?? "/", "http://server").searchParams.get("have");
    if (have !== null && !(/^[0-9]+$/.test(have) && Number(have) > 0)) {
      throw new Refusal(400, "bad have");
    }
    const found = KEY.test(fingerprint) ? boards.ownGhost(id, fingerprint, laps) : null;
    if (!found) throw new Refusal(404, "no ghost");
    const headers = { "Cache-Control": "private, no-store" };
    if (have !== null && found.time >= Number(have)) return { status: 204, headers };
    return { status: 200, body: found, headers };
  }

  /**
   * GET /players/<id>/tracks (spec 20-05): the tracks this player published, each as its newest
   * version. `/surfaced-tracks` (spec 27-07) holds the surfaced ones too; `/tracks` never does, as
   * an older game cannot read one.
   * @param {import("node:http").IncomingMessage} req @param {string} id
   * @param {boolean} surfaced @param {{ id: string | null }} ctx
   */
  function myTracks(req, id, surfaced, ctx) {
    if (!ID.test(id)) throw new Refusal(400, "bad id");
    ctx.id = id;
    if (req.method !== "GET") throw new Refusal(405, "method not allowed");
    if (!ownTracks.hit(id, now())) throw new Refusal(429, "too many calls");
    authorise(req, id);
    return {
      status: 200,
      body: { tracks: names.mine(id, isBuiltIn, surfaced) },
      headers: { "Cache-Control": "private, no-store" },
    };
  }

  /**
   * Find what a call asks for and answer it.
   * @param {import("node:http").IncomingMessage} req
   * @param {() => Promise<unknown>} readBody
   * @param {{ id: string | null }} ctx the player the call is about, once known, for the log
   * @returns {Promise<{ status: number, body?: unknown, headers?: Record<string, string> }>}
   */
  async function route(req, readBody, ctx) {
    if (!ipCalls.hit(ipKeys(addressOf(req)).calls, now())) throw new Refusal(429, "too many calls");
    const path = new URL(req.url ?? "/", "http://server").pathname;
    const player = /^\/api\/v1\/players\/([^/]+)(\/runs|\/token|\/look)?$/.exec(path);
    if (player) {
      const [, id, part] = player;
      if (!ID.test(id)) throw new Refusal(400, "bad id");
      ctx.id = id;
      if (part === "/look") {
        if (req.method !== "PUT") throw new Refusal(405, "method not allowed");
        return putLook(req, id, readBody);
      }
      if (!part && req.method === "PUT") {
        count(id);
        return putPlayer(req, id, await readBody());
      }
      if (req.method === "DELETE") {
        count(id);
        const tokenHash = authorise(req, id);
        if (part === "/token") sql.revoke.run(tokenHash);
        else {
          if (part) results.reset(id);
          else {
            sql.remove.run(id);
            // Opt out takes their lines out of the flag log too.
            flagLog.forget(id);
          }
          boards.clear();
        }
        return { status: 204 };
      }
      throw new Refusal(405, "method not allowed");
    }
    const theirs = /^\/api\/v1\/players\/([^/]+)\/(surfaced-)?tracks$/.exec(path);
    if (theirs) return myTracks(req, theirs[1], theirs[2] !== undefined, ctx);
    const own = /^\/api\/v1\/players\/([^/]+)\/ghosts\/([^/]+)\/([^/]+)$/.exec(path);
    if (own) return ownGhost(req, own[1], own[2], own[3], ctx);
    const boardCall = /^\/api\/v1\/boards\/([^/]+)\/([^/]+)$/.exec(path);
    if (boardCall) {
      if (req.method !== "GET") throw new Refusal(405, "method not allowed");
      const [, fingerprint, lapsText] = boardCall;
      const laps = /^[0-9]+$/.test(lapsText) ? Number(lapsText) : 0;
      if (laps < 1 || laps > MAX_LAPS) throw new Refusal(400, "bad laps");
      const asked = req.headers["x-player-id"];
      const player = typeof asked === "string" && ID.test(asked) ? asked : null;
      const board = KEY.test(fingerprint) ? boards.read(fingerprint, laps, player) : null;
      if (!board) throw new Refusal(404, "no board");
      return {
        status: 200,
        body: board,
        headers: {
          "Cache-Control": req.headers["x-player-id"] ? "private, no-store" : "public, max-age=10",
        },
      };
    }
    if (path === "/api/v1/tracks") return find(req, false, ctx);
    if (path === "/api/v1/tracks/authors") return find(req, true, ctx);
    const layersCall = /^\/api\/v1\/tracks\/([^/]+)\/layers$/.exec(path);
    if (layersCall) {
      if (req.method !== "PUT") throw new Refusal(405, "method not allowed");
      return removeWaypoints(req, layersCall[1], await readBody(), ctx);
    }
    const renameCall = /^\/api\/v1\/tracks\/([^/]+)\/name$/.exec(path);
    if (renameCall) {
      if (req.method !== "PUT") throw new Refusal(405, "method not allowed");
      return rename(req, renameCall[1], await readBody(), ctx);
    }
    const trackCall = /^\/api\/v1\/tracks\/([^/]+)$/.exec(path);
    if (trackCall) {
      if (req.method !== "PUT") throw new Refusal(405, "method not allowed");
      if (!KEY.test(trackCall[1])) throw new Refusal(404, "not found");
      return publish(req, trackCall[1], await readBody(), ctx);
    }
    const ghostCall = /^\/api\/v1\/ghosts\/([0-9a-f]{32})$/.exec(path);
    if (ghostCall) {
      if (req.method !== "GET") throw new Refusal(405, "method not allowed");
      const found = boards.ghost(ghostCall[1]);
      if (!found) throw new Refusal(404, "no ghost");
      return { status: 200, body: found, headers: { "Cache-Control": "public, max-age=60" } };
    }
    if (path === "/api/v1/version") {
      if (req.method !== "GET") throw new Refusal(405, "method not allowed");
      return {
        status: 200,
        body: { rules: RULES_VERSION },
        headers: { "Cache-Control": "no-store" },
      };
    }
    if (path === "/api/v1/login") {
      if (req.method !== "POST") throw new Refusal(405, "method not allowed");
      return login(await readBody(), ctx);
    }
    if (path === "/api/v1/runs") {
      if (req.method !== "POST") throw new Refusal(405, "method not allowed");
      return postRuns(req, await readBody(), ctx);
    }
    throw new Refusal(404, "not found");
  }

  const server = createServer(async (req, res) => {
    const origin = req.headers.origin;
    if (origin && (origin === GAME_ORIGIN || LOCAL.test(origin))) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
    }
    if (req.method === "OPTIONS") {
      res.writeHead(204, {
        "Access-Control-Allow-Methods": "GET, PUT, POST, DELETE",
        "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Player-ID",
        "Access-Control-Max-Age": "86400",
      });
      res.end();
      return;
    }
    /** @type {{ status: number, body?: unknown, headers?: Record<string, string> }} */
    let answer;
    const ctx = { id: /** @type {string | null} */ (null) };
    try {
      answer = await route(req, () => readJson(req), ctx);
    } catch (error) {
      if (error instanceof Refusal) answer = error;
      else {
        console.error(error);
        answer = { status: 500, body: { error: "server error" } };
      }
    }
    log({ id: ctx.id, address: addressOf(req), route: describe(req), status: answer.status });
    if (answer.status === 413) res.setHeader("Connection", "close");
    if (answer.body === undefined) res.writeHead(answer.status, answer.headers).end();
    else {
      res.writeHead(answer.status, { "Content-Type": "application/json", ...answer.headers });
      res.end(JSON.stringify(answer.body));
    }
  });
  const live = createLive({
    now,
    random,
    log,
    allowOrigin: (origin) => origin === GAME_ORIGIN || LOCAL.test(origin),
    ...liveOptions,
  });
  server.on("upgrade", (req, socket, head) => {
    if ((req.url ?? "").split("?")[0] === LIVE_PATH) live.upgrade(req, socket, head);
    else socket.end("HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n");
  });
  // An open socket keeps `close` waiting, so stopping the server first ends every live one.
  const stop = server.close.bind(server);
  server.close = (done) => (live.close(), stop(done));
  server.on("close", () => clearInterval(sweep));
  return Object.assign(server, { live });
}

/**
 * The body as JSON, refusing one over the size limit or that is not JSON.
 * @param {import("node:http").IncomingMessage} req
 */
function readJson(req) {
  return new Promise((resolve, reject) => {
    if (Number(req.headers["content-length"] ?? 0) > MAX_BODY) {
      req.resume();
      reject(new Refusal(413, "too large"));
      return;
    }
    /** @type {Buffer[]} */
    const parts = [];
    let size = 0;
    req.on("data", (/** @type {Buffer} */ part) => {
      size += part.length;
      if (size <= MAX_BODY) parts.push(part);
    });
    req.on("end", () => {
      if (size > MAX_BODY) return reject(new Refusal(413, "too large"));
      try {
        resolve(JSON.parse(Buffer.concat(parts).toString("utf8")));
      } catch {
        reject(new Refusal(400, "not JSON"));
      }
    });
    req.on("error", reject);
  });
}

/** The database's size in bytes. @param {import("node:sqlite").DatabaseSync} db */
const databaseBytes = (db) =>
  Number(db.prepare("PRAGMA page_count").get()?.page_count) *
  Number(db.prepare("PRAGMA page_size").get()?.page_size);

/**
 * Whether a value is gates (and the old "W1") and nothing else: a published track's surfaces are part of its code
 * and never change (spec 27-07).
 * @param {import("../src/game/track.js").Track} track @param {import("../src/game/track.js").Mode} mode
 * @param {unknown} layers
 */
const isGates = (track, mode, layers) =>
  typeof layers === "string" && surfacesOf(layers) === "" && readLayers(track, mode, layers).ok;

/**
 * The route a call took, for the log: the method and path with a player's ID as `:id`, cut short
 * and with anything unusual replaced, since an unknown path is the caller's own text.
 * @param {import("node:http").IncomingMessage} req
 */
function describe(req) {
  const path = (req.url ?? "/")
    .split("?")[0]
    .replace(/^(\/api\/v1\/players\/)[^/]+/, "$1:id")
    .replace(/^(\/api\/v1\/players\/:id\/ghosts\/)[^/]+/, "$1:track");
  return `${req.method} ${path}`.replace(/[^\x21-\x7e ]/g, "?").slice(0, 80);
}
