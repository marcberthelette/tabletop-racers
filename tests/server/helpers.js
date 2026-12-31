// What the server tests share: a server on a free port with its database in memory and a clock
// the test moves.
import { createApp } from "../../server/app.js";
import { builtInsOf } from "../../server/boards.js";
import { openDatabase } from "../../server/db.js";
import { TRACKS } from "../old-tracks.js";

export const GAME = "https://tabletop-racers.marcberthelette.com";
/** The PIN the tests claim with. */
export const PIN = "402913";
/** The server's built-in tracks as the tests have them: `tests/old-tracks.js`. */
export const BUILT_IN = builtInsOf(TRACKS);
/** A cheap scrypt for the tests: the parameters are stored with each hash, so this is allowed. */
export const CHEAP = { N: 1024, r: 8, p: 1 };

/** A player ID as the game makes it. */
export const newId = () => crypto.randomUUID();

/** A track fingerprint: 43 URL-safe base64 characters (a SHA-256). @param {string} seed */
export const fingerprintOf = (seed) =>
  Buffer.from(seed.padEnd(32, "-").slice(0, 32)).toString("base64url");

/**
 * Start a server for one test; `t.after` closes it.
 * @param {import("node:test").TestContext} t
 * @param {Partial<Parameters<typeof createApp>[0]>} [options] limits, size, log or judge for the
 *   test. Most tests send ghosts that are not real drives, so by default every run on a built-in
 *   track is passed.
 */
export async function start(t, options = {}) {
  const db = openDatabase(":memory:");
  let time = Date.UTC(2026, 11, 15);
  const app = createApp({
    db,
    now: () => time,
    pepper: Buffer.alloc(32, 7),
    cost: CHEAP,
    judge: () => ({ ok: true }),
    // The tests' own built-in tracks, so theirs do not move when the game's do.
    tracks: TRACKS,
    ...options,
  });
  await new Promise((done) => app.listen(0, "127.0.0.1", () => done(undefined)));
  t.after(() => new Promise((done) => app.close(() => done(undefined))));
  const { port } = /** @type {import("node:net").AddressInfo} */ (app.address());
  const base = `http://127.0.0.1:${port}/api/v1`;

  /**
   * One call. Answers the status and the body read as JSON when there is one.
   * @param {string} method @param {string} path
   * @param {{ body?: unknown, raw?: string, token?: string, origin?: string, ip?: string, id?: string }} [options]
   */
  async function call(method, path, { body, raw, token, origin, ip, id } = {}) {
    /** @type {Record<string, string>} */
    const headers = {};
    if (body !== undefined || raw !== undefined) headers["Content-Type"] = "application/json";
    if (token) headers.Authorization = `Bearer ${token}`;
    if (origin) headers.Origin = origin;
    if (ip) headers["CF-Connecting-IP"] = ip;
    if (id) headers["X-Player-ID"] = id;
    const response = await fetch(base + path, {
      method,
      headers,
      body: raw ?? (body === undefined ? undefined : JSON.stringify(body)),
    });
    const text = await response.text();
    return {
      status: response.status,
      headers: response.headers,
      body: text ? JSON.parse(text) : null,
    };
  }

  /** Claim a name for a new player. @param {string} name */
  async function claim(name, id = newId(), pin = PIN) {
    const { status, body } = await call("PUT", `/players/${id}`, { body: { name, pin } });
    if (status !== 201) throw new Error(`claim ${name}: ${status} ${JSON.stringify(body)}`);
    return {
      id,
      token: /** @type {string} */ (body.token),
      name: /** @type {string} */ (body.name),
    };
  }

  return {
    app,
    db,
    base,
    call,
    claim,
    /** Move the clock on. @param {number} ms */
    wait: (ms) => void (time += ms),
    now: () => time,
  };
}

/** A finished run as the game sends it. @param {Partial<Record<string, unknown>>} [change] */
export const run = (change = {}) => ({
  track: fingerprintOf("short loop"),
  mode: "laps",
  laps: 3,
  time: 5,
  ghost: Buffer.from(new Int16Array(12).buffer).toString("base64"),
  ...change,
});
