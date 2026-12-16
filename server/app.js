// The server's HTTP API, version 1 (api/openapi.json): claim or rename a racer name, send runs,
// delete runs, Opt out. Every write carries the token issued at claim; the database keeps only its
// SHA-256. Nothing here stores an IP address.
import { createHash, randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { MAX_STEPS, readSamples } from "../src/game/ghost.js";
import { racerKey, randomName, readName } from "../src/game/names.js";

/** The largest body taken: anything over gets 413. */
export const MAX_BODY = 256 * 1024;
/** Calls a minute for one player ID; beyond it 429. */
export const CALLS_PER_MINUTE = 10;
/** Tokens kept for one player: past this the oldest is dropped. */
const MAX_TOKENS = 10;
/** The most laps a run may have. */
const MAX_LAPS = 9;
const MINUTE = 60_000;
/** The game's own address; localhost on any port is allowed too, for development and the tests. */
export const GAME_ORIGIN = "https://tabletop-racers.marcberthelette.com";
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/;

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** A token, and a track fingerprint: 32 bytes in URL-safe base64, 43 characters. */
const KEY = /^[A-Za-z0-9_-]{43}$/;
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
 * One run as the game sends it, or null when any part is malformed.
 * @param {unknown} run
 */
function readRun(run) {
  if (!isObject(run) || !only(run, ["track", "mode", "laps", "time", "ghost"])) return null;
  const { track, mode, laps, time, ghost } = run;
  if (typeof track !== "string" || !KEY.test(track)) return null;
  if (mode !== "laps" && mode !== "aToB") return null;
  if (!Number.isInteger(laps) || Number(laps) < 1 || Number(laps) > MAX_LAPS) return null;
  if (mode === "aToB" && laps !== 1) return null;
  if (!Number.isInteger(time) || Number(time) < 1 || Number(time) > MAX_STEPS) return null;
  if (ghost !== null && readSamples(ghost, Number(time)) === null) return null;
  return {
    track,
    mode,
    laps: Number(laps),
    time: Number(time),
    ghost: /** @type {string | null} */ (ghost),
  };
}

/**
 * The server. Calls are counted per ID in memory only, reset when it restarts.
 * @param {{ db: import("node:sqlite").DatabaseSync, now?: () => number }} options
 */
export function createApp({ db, now = Date.now }) {
  const sql = {
    player: db.prepare("SELECT id, name, name_key FROM players WHERE id = ?"),
    owner: db.prepare("SELECT player FROM tokens WHERE hash = ?"),
    holder: db.prepare("SELECT id FROM players WHERE name_key = ?"),
    create: db.prepare(
      "INSERT INTO players (id, name, name_key, created, active) VALUES (?, ?, ?, ?, ?)",
    ),
    rename: db.prepare("UPDATE players SET name = ?, name_key = ?, active = ? WHERE id = ?"),
    active: db.prepare("UPDATE players SET active = ? WHERE id = ?"),
    token: db.prepare("INSERT INTO tokens (hash, player, created) VALUES (?, ?, ?)"),
    trim: db.prepare(
      `DELETE FROM tokens WHERE player = ? AND hash NOT IN
        (SELECT hash FROM tokens WHERE player = ? ORDER BY created DESC, rowid DESC LIMIT ?)`,
    ),
    remove: db.prepare("DELETE FROM players WHERE id = ?"),
    clear: db.prepare("DELETE FROM runs WHERE player = ?"),
    run: db.prepare(
      `INSERT INTO runs (player, track, mode, laps, time, ghost, saved) VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT (player, track, mode, laps) DO UPDATE
        SET time = excluded.time, ghost = excluded.ghost, saved = excluded.saved
        WHERE excluded.time < runs.time`,
    ),
  };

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
  }, MINUTE);
  sweep.unref();

  /**
   * The player the token belongs to must be this ID.
   * @param {import("node:http").IncomingMessage} req @param {string} id
   */
  function authorise(req, id) {
    const match = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.authorization ?? "");
    const owner = match ? sql.owner.get(hash(match[1]))?.player : undefined;
    if (owner !== id) {
      throw sql.player.get(id) ? new Refusal(401, "unauthorised") : new Refusal(404, "no player");
    }
    sql.active.run(now(), id);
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
   * PUT /players/<id>: claim a name for a new ID, or rename with the token.
   * @param {import("node:http").IncomingMessage} req @param {string} id @param {unknown} body
   */
  function putPlayer(req, id, body) {
    if (!isObject(body) || !only(body, ["name"])) throw new Refusal(400, "bad body");
    const name = /** @type {string} */ (body.name);
    if (readName(name) === null) throw new Refusal(400, "not a racer name");
    const key = racerKey(name);
    const at = now();
    const existing = sql.player.get(id);
    if (!existing) {
      try {
        db.exec("BEGIN");
        sql.create.run(id, name, key, at, at);
        const token = issue(id);
        db.exec("COMMIT");
        return { status: 201, body: { name, token } };
      } catch (error) {
        db.exec("ROLLBACK");
        if (isTaken(error)) throw new Refusal(409, "taken", { suggestion: suggestion() });
        const code = /** @type {{ errcode?: number }} */ (error)?.errcode;
        if (code === SQLITE_CONSTRAINT_PRIMARYKEY) throw new Refusal(401, "unauthorised");
        throw error;
      }
    }
    authorise(req, id);
    try {
      sql.rename.run(name, key, at, id);
    } catch (error) {
      if (isTaken(error)) throw new Refusal(409, "taken", { suggestion: suggestion() });
      throw error;
    }
    return { status: 200, body: { name } };
  }

  /**
   * POST /runs: keep each run unless the player already has a faster one for it.
   * @param {import("node:http").IncomingMessage} req @param {unknown} body
   */
  function postRuns(req, body) {
    if (!isObject(body) || !only(body, ["id", "runs"])) throw new Refusal(400, "bad body");
    const { id, runs } = body;
    if (typeof id !== "string" || !ID.test(id) || !Array.isArray(runs)) {
      throw new Refusal(400, "bad body");
    }
    count(id);
    const read = runs.map(readRun);
    if (read.some((r) => r === null)) throw new Refusal(400, "bad run");
    authorise(req, id);
    const at = now();
    db.exec("BEGIN");
    try {
      for (const r of /** @type {NonNullable<ReturnType<typeof readRun>>[]} */ (read)) {
        sql.run.run(id, r.track, r.mode, r.laps, r.time, r.ghost, at);
      }
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
    return { status: 200, body: { saved: read.length } };
  }

  /**
   * Find what a call asks for and answer it.
   * @param {import("node:http").IncomingMessage} req
   * @param {() => Promise<unknown>} readBody
   * @returns {Promise<{ status: number, body?: unknown }>}
   */
  async function route(req, readBody) {
    const path = new URL(req.url ?? "/", "http://server").pathname;
    const player = /^\/api\/v1\/players\/([^/]+)(\/runs)?$/.exec(path);
    if (player) {
      const [, id, runs] = player;
      if (!ID.test(id)) throw new Refusal(400, "bad id");
      if (!runs && req.method === "PUT") {
        count(id);
        return putPlayer(req, id, await readBody());
      }
      if (req.method === "DELETE") {
        count(id);
        authorise(req, id);
        (runs ? sql.clear : sql.remove).run(id);
        return { status: 204 };
      }
      throw new Refusal(405, "method not allowed");
    }
    if (path === "/api/v1/runs") {
      if (req.method !== "POST") throw new Refusal(405, "method not allowed");
      return postRuns(req, await readBody());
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
        "Access-Control-Allow-Methods": "PUT, POST, DELETE",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
        "Access-Control-Max-Age": "86400",
      });
      res.end();
      return;
    }
    /** @type {{ status: number, body?: unknown }} */
    let answer;
    try {
      answer = await route(req, () => readJson(req));
    } catch (error) {
      if (error instanceof Refusal) answer = error;
      else {
        console.error(error);
        answer = { status: 500, body: { error: "server error" } };
      }
    }
    if (answer.status === 413) res.setHeader("Connection", "close");
    if (answer.body === undefined) res.writeHead(answer.status).end();
    else {
      res.writeHead(answer.status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(answer.body));
    }
  });
  server.on("close", () => clearInterval(sweep));
  return server;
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
