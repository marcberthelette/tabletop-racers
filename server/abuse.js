// The server's limits on abuse (spec 09-01): which address counts as one, and counting calls and
// new players inside a time span. Everything here is in memory and reset when the server restarts;
// nothing stores an IP address on disk.
import { isIPv4, isIPv6 } from "node:net";
import { TRACKS } from "../src/game/tracks.js";

const MB = 1024 * 1024;

/** The numbers, in one place so they are easy to change (spec 09-01 `Decided by the agent`). */
export const LIMITS = Object.freeze({
  /** Calls a minute from one address (IPv6 by /64). */
  ipCalls: 60,
  /** New players a day from one address (IPv6 by /48). */
  ipNew: 5,
  /** New players a day, whole server. */
  newPerDay: 200,
  /** Renames a day for one player. */
  renamesPerDay: 5,
  /** Publishes an hour for one player (spec 09-06); a refused one counts too. */
  publishesPerHour: 10,
  /** The database size past which every write is refused. */
  dbBytes: 500 * MB,
  /** What one player may hold: runs with their ghosts, in bytes. */
  playerBytes: 2 * MB,
  /** What one player may hold, in runs: every built-in track and 50 saved ones, each in every mode
   * and lap count (9 laps and A to B) (A-009). */
  playerRows: (TRACKS.length + 50) * 10,
});

/**
 * The 8 groups of an IPv6 address, or null when it is not one.
 * @param {string} text
 */
function groups(text) {
  if (!isIPv6(text)) return null;
  let t = text.toLowerCase();
  const four = /(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(t);
  if (four) {
    const [a, b, c, d] = four.slice(1).map(Number);
    t = t.slice(0, four.index) + ((a << 8) | b).toString(16) + ":" + ((c << 8) | d).toString(16);
  }
  const [head, tail] = t.split("::");
  const front = head ? head.split(":") : [];
  const back = tail === undefined ? [] : tail ? tail.split(":") : [];
  const middle = tail === undefined ? [] : Array(8 - front.length - back.length).fill("0");
  return [...front, ...middle, ...back].map((g) => parseInt(g, 16));
}

/**
 * What an address counts as: its own IPv4 address, or an IPv6 network (a /64 for calls, a /48 for
 * new players); one shared key for anything that is not an address. An IPv4-mapped IPv6 address
 * is the IPv4 address.
 * @param {string | undefined} address
 * @returns {{ calls: string, players: string }}
 */
export function ipKeys(address) {
  if (typeof address === "string") {
    const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address);
    const text = mapped ? mapped[1] : address;
    if (isIPv4(text)) return { calls: text, players: text };
    const g = groups(text);
    if (g) {
      const hex = (/** @type {number} */ n) =>
        g
          .slice(0, n)
          .map((x) => x.toString(16))
          .join(":");
      return { calls: `${hex(4)}::/64`, players: `${hex(3)}::/48` };
    }
  }
  return { calls: "unknown", players: "unknown" };
}

/**
 * Counts per key inside a sliding span: `hit` counts one and says whether it is allowed.
 * @param {number} max @param {number} span in milliseconds
 */
export function createWindow(max, span) {
  /** @type {Map<string, number[]>} */
  const times = new Map();
  /** @param {string} key @param {number} at */
  const recent = (key, at) => (times.get(key) ?? []).filter((t) => t > at - span);
  return {
    /** Whether one more would be allowed, without counting it. @param {string} key @param {number} at */
    peek: (key, at) => recent(key, at).length < max,
    /** Count one if allowed. @param {string} key @param {number} at */
    hit(key, at) {
      const now = recent(key, at);
      if (now.length >= max) return false;
      now.push(at);
      times.set(key, now);
      return true;
    },
    /** Forget keys with nothing left in the span. @param {number} at */
    sweep(at) {
      for (const key of times.keys()) if (recent(key, at).length === 0) times.delete(key);
    },
    size: () => times.size,
  };
}

const MINUTE = 60_000;

/** The numbers for live play (spec 14-02), in one place so they are easy to change. */
export const LIVE = Object.freeze({
  /** Sockets open on the server. */
  sockets: 200,
  /** Sockets open from one address (IPv6 by /64). */
  perAddress: 8,
  /** Lobbies one address may have open at once. */
  openLobbies: 2,
  /** Lobbies one address may create an hour. */
  lobbiesPerHour: 5,
  /** Failed joins from one address in `failSpan`, past which it is locked out. */
  failedJoins: 30,
  failSpan: 10 * MINUTE,
  /** How long a locked-out address is refused. */
  ban: 10 * MINUTE,
  /** A WebSocket ping this often keeps a quiet room open through the tunnel. */
  pingMs: 10_000,
  /** A socket with no valid first message in this long is closed. */
  handshakeMs: 10_000,
  /** The rules' tick. */
  tickMs: 1000,
});

/**
 * The failed-join counter: its own, apart from the PIN calls'. `fail` counts one and says whether
 * the address is now locked out; `locked` says whether it still is.
 * @param {{ failedJoins: number, failSpan: number, ban: number }} [max]
 */
export function createJoinGuard(max = LIVE) {
  const fails = createWindow(max.failedJoins, max.failSpan);
  /** @type {Map<string, number>} */
  const until = new Map();
  return {
    /** @param {string} key @param {number} at */
    fail(key, at) {
      fails.hit(key, at);
      if (fails.peek(key, at)) return false;
      until.set(key, at + max.ban);
      return true;
    },
    /** @param {string} key @param {number} at */
    locked: (key, at) => (until.get(key) ?? 0) > at,
    /** @param {number} at */
    sweep(at) {
      fails.sweep(at);
      for (const [key, end] of until) if (end <= at) until.delete(key);
    },
  };
}
