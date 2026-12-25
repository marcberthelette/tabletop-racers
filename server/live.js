// Live play on the server (spec 14-02): the WebSocket at /api/v1/live. This file only joins
// sockets to the rules in src/game/lobby.js: it opens and closes sockets, reads the clock, draws
// random values, sets timers and keeps the limits by address. Lobbies live in memory alone; no
// lobby, position, name or message is written to the database or the log.
import { WebSocketServer } from "ws";
import { PROTOCOL, handle, newLobby, seen, tick } from "../src/game/lobby.js";
import { LIVE, createJoinGuard, createWindow, ipKeys } from "./abuse.js";

export const LIVE_PATH = "/api/v1/live";
/** The close codes beyond the standard ones (spec 14-02 contract), with their reasons. */
export const CLOSE = Object.freeze({
  update: 4000,
  handshake: 4001,
  origin: 4002,
  busy: 4003,
  rate: 4004,
});
/** A frame is at most this many bytes; the library closes a socket that sends more. */
const MAX_FRAME = 1024;
const HOUR = 3_600_000;

/**
 * @typedef {{
 *   key: string, ws: import("ws").WebSocket, address: string, greeted: boolean,
 *   timer: NodeJS.Timeout | null, tracks: number, surfaces: number, tournaments: number,
 * }} Peer
 * @typedef {{ id: string | null, address?: string, route: string, status: number }} Line
 */

/**
 * @param {{
 *   now: () => number,
 *   random: () => number,
 *   allowOrigin: (origin: string) => boolean,
 *   log?: (line: Line) => void,
 *   production?: boolean,
 *   limits?: Partial<typeof LIVE>,
 *   tickMs?: number,
 *   pingMs?: number,
 *   handshakeMs?: number,
 * }} options `tickMs` and `pingMs` of 0 mean no timer (the tests call `tick` themselves).
 */
export function createLive({
  now,
  random,
  allowOrigin,
  log = () => {},
  production = process.env.NODE_ENV === "production",
  limits = {},
  tickMs = LIVE.tickMs,
  pingMs = LIVE.pingMs,
  handshakeMs = LIVE.handshakeMs,
}) {
  const max = { ...LIVE, ...limits };
  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_FRAME });
  let state = newLobby();
  /** @type {Map<string, Peer>} */
  const peers = new Map();
  /** @type {Map<string, number>} sockets open per address */
  const perAddress = new Map();
  /** @type {Map<string, string>} lobby code -> the address that made it */
  const owners = new Map();
  const created = createWindow(max.lobbiesPerHour, HOUR);
  const guard = createJoinGuard(max);
  let serial = 0;

  /** Open sockets for an address, adjusting the count. @param {string} address @param {number} by */
  function count(address, by) {
    const n = (perAddress.get(address) ?? 0) + by;
    if (n > 0) perAddress.set(address, n);
    else perAddress.delete(address);
  }

  /** @param {Peer | undefined} peer @param {unknown} message */
  function send(peer, message) {
    if (peer && peer.ws.readyState === 1) peer.ws.send(JSON.stringify(message));
  }

  /** The address a call came from: Cloudflare's header in Docker, else the socket's. @param {import("node:http").IncomingMessage} req */
  function addressOf(req) {
    const header = req.headers["cf-connecting-ip"];
    if (production) return typeof header === "string" && header ? header : undefined;
    return req.socket.remoteAddress;
  }

  /** @param {Peer} peer @param {number} code @param {string} reason */
  function shut(peer, code, reason) {
    if (peer.timer) clearTimeout(peer.timer);
    peer.timer = null;
    peer.ws.close(code, reason);
  }

  /**
   * Take what the rules answered: send the replies, free the lobbies that closed and end the
   * sockets that were told so or fell silent. `before` is the state the call started from.
   * @param {import("../src/game/lobby.js").State} before
   * @param {import("../src/game/lobby.js").Out} out
   * @param {number} at
   */
  function apply(before, out, at) {
    state = out.state;
    /** @type {Set<string>} */
    const told = new Set();
    for (const { to, message } of out.replies) {
      send(peers.get(to), message);
      if (message.type === "closed") told.add(to);
    }
    for (const code of out.closed) owners.delete(code);
    for (const key of told) {
      const peer = peers.get(key);
      if (peer) shut(peer, 1000, "closed");
    }
    // A member the rules dropped for silence is gone from the lobby: end its socket too.
    for (const lobby of Object.values(before.lobbies)) {
      for (const member of lobby.members) {
        if (told.has(member.key)) continue;
        const still = state.lobbies[lobby.code]?.members.some((m) => m.key === member.key);
        const left = member.key in leaving;
        if (!still && !left && peers.has(member.key)) {
          const peer = /** @type {Peer} */ (peers.get(member.key));
          shut(peer, 1001, "silent");
        }
      }
    }
    created.sweep(at);
    guard.sweep(at);
  }
  /** @type {Record<string, true>} members that asked to leave, so their sockets stay open */
  let leaving = {};

  /** The member keys a lobby has now, to spot who a call added. @param {import("../src/game/lobby.js").State} s */
  const codes = (s) => Object.keys(s.lobbies);

  /** Run one message through the rules. @param {Peer} peer @param {Record<string, unknown>} message */
  function relay(peer, message) {
    const at = now();
    const before = state;
    const type = message.type;
    const mine = [...owners.values()].filter((a) => a === peer.address).length;
    if (type === "create" && !isMember(peer.key)) {
      if (mine >= max.openLobbies || !created.peek(peer.address, at)) {
        return send(peer, { type: "refused", reason: "limit" });
      }
    }
    leaving = type === "leave" ? { [peer.key]: true } : {};
    const { key, tracks, surfaces, tournaments } = peer;
    const out = handle(before, key, message, at, random, tracks, surfaces, tournaments);
    const fresh = codes(out.state).filter((c) => !(c in before.lobbies));
    for (const code of fresh) {
      owners.set(code, peer.address);
      created.hit(peer.address, at);
    }
    const failed =
      type === "join" &&
      out.replies.some(
        (r) =>
          r.to === peer.key &&
          r.message.type === "refused" &&
          ["none", "full", "started"].includes(/** @type {string} */ (r.message.reason)),
      );
    apply(before, out, at);
    leaving = {};
    if (out.outdated.includes(peer.key)) shut(peer, CLOSE.update, "update");
    if (failed && guard.fail(peer.address, at)) shut(peer, CLOSE.rate, "rate");
  }

  /** @param {string} key */
  const isMember = (key) =>
    Object.values(state.lobbies).some((l) => l.members.some((m) => m.key === key));

  /** One frame from a socket. @param {Peer} peer @param {import("ws").RawData} data @param {boolean} binary */
  function onMessage(peer, data, binary) {
    /** @type {any} */
    let message = null;
    try {
      if (!binary) message = JSON.parse(data.toString());
    } catch {
      message = null;
    }
    if (message === null || typeof message !== "object" || typeof message.type !== "string") return;
    if (!peer.greeted) {
      if (message.type !== "hello") return;
      if (message.protocol !== PROTOCOL) return shut(peer, CLOSE.update, "update");
      peer.greeted = true;
      // Which track codes the game reads (spec 25-03); anything but a number of 3 or more is none.
      if (typeof message.tracks === "number" && message.tracks >= 3) peer.tracks = message.tracks;
      // Whether it reads a track's surfaces (spec 27-08); anything but a number of 1 or more is no.
      if (typeof message.surfaces === "number" && message.surfaces >= 1) {
        peer.surfaces = message.surfaces;
      }
      // Whether it reads tournaments (spec 31-03); anything but a number of 1 or more is no.
      if (typeof message.tournaments === "number" && message.tournaments >= 1) {
        peer.tournaments = message.tournaments;
      }
      if (peer.timer) clearTimeout(peer.timer);
      peer.timer = null;
      return send(peer, { type: "hello", protocol: PROTOCOL });
    }
    if (message.type === "hello") return;
    if (message.type === "time") {
      state = seen(state, peer.key, now());
      if (typeof message.t !== "number" || !Number.isFinite(message.t)) return;
      return send(peer, { type: "time", t: message.t, s: Math.floor(now()) });
    }
    relay(peer, message);
  }

  /** A socket is gone: its member leaves, its counters go. @param {Peer} peer */
  function onClose(peer) {
    if (!peers.delete(peer.key)) return;
    if (peer.timer) clearTimeout(peer.timer);
    count(peer.address, -1);
    const before = state;
    leaving = { [peer.key]: true };
    const out = handle(before, peer.key, { type: "leave" }, now(), random);
    apply(before, out, now());
    leaving = {};
  }

  /**
   * An upgrade request: answer 101 and then close with a code when the socket is not wanted, so a
   * browser can read why. A call that is not ours or has no address is refused with plain HTTP.
   * @param {import("node:http").IncomingMessage} req
   * @param {import("node:stream").Duplex} socket
   * @param {Buffer} head
   */
  function upgrade(req, socket, head) {
    const route = `GET ${LIVE_PATH}`;
    const address = addressOf(req);
    if ((req.url ?? "").split("?")[0] !== LIVE_PATH) {
      socket.end("HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n");
      return;
    }
    const key = address === undefined ? undefined : ipKeys(address).calls;
    const origin = req.headers.origin;
    /** @type {[number, string] | null} */
    let refuse = null;
    /** @type {number} */
    let status = 101;
    if (origin !== undefined && !allowOrigin(origin)) refuse = [CLOSE.origin, "origin"];
    else if (key === undefined) {
      log({ id: null, route, status: 400 });
      socket.end("HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n");
      return;
    } else if (guard.locked(key, now())) refuse = [CLOSE.rate, "rate"];
    else if (peers.size >= max.sockets || (perAddress.get(key) ?? 0) >= max.perAddress)
      refuse = [CLOSE.busy, "busy"];
    if (refuse) status = refuse[0] === CLOSE.origin ? 403 : 429;
    log({ id: null, address: address ?? undefined, route, status });
    wss.handleUpgrade(req, socket, head, (ws) => {
      const addr = key ?? "unknown";
      if (refuse) return void ws.close(refuse[0], refuse[1]);
      /** @type {Peer} */
      const peer = {
        key: `s${++serial}`,
        ws,
        address: addr,
        greeted: false,
        tracks: 0,
        surfaces: 0,
        tournaments: 0,
        timer: null,
      };
      peers.set(peer.key, peer);
      count(addr, 1);
      peer.timer = setTimeout(() => shut(peer, CLOSE.handshake, "handshake"), handshakeMs);
      peer.timer.unref();
      ws.on("message", (data, binary) => onMessage(peer, data, binary));
      ws.on("pong", () => void (state = seen(state, peer.key, now())));
      ws.on("close", () => onClose(peer));
      ws.on("error", () => ws.terminate());
    });
  }

  /** The rules' tick, then the keep-alive of sockets the rules have dropped. */
  function step() {
    const before = state;
    apply(before, tick(before, now()), now());
  }

  /** @type {NodeJS.Timeout[]} */
  const timers = [];
  if (tickMs > 0) timers.push(setInterval(step, tickMs));
  if (pingMs > 0)
    timers.push(
      setInterval(() => peers.forEach((p) => p.ws.readyState === 1 && p.ws.ping()), pingMs),
    );
  for (const timer of timers) timer.unref();

  return {
    upgrade,
    tick: step,
    /** Tell every member "closed: shutdown", then end every socket. */
    close() {
      for (const timer of timers) clearInterval(timer);
      for (const lobby of Object.values(state.lobbies)) {
        for (const member of lobby.members)
          send(peers.get(member.key), { type: "closed", reason: "shutdown" });
      }
      state = newLobby();
      owners.clear();
      for (const peer of peers.values()) {
        shut(peer, 1001, "shutdown");
        setTimeout(() => peer.ws.terminate(), 2000).unref();
      }
    },
    /** What is open now, for the tests. */
    counts: () => ({
      sockets: peers.size,
      lobbies: Object.keys(state.lobbies).length,
      owners: owners.size,
    }),
  };
}
