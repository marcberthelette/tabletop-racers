// The live socket client (spec 14-03): the only file in the game that opens a socket. It speaks the
// contract of docs/current/multiplayer.md: the `hello`, three `time` exchanges to learn the clock
// offset, then the messages of the lobby rules. One client is open at a time; the screens and the
// live race ask for it with `getClient`.
import { sentAs, withTrackId } from "./game/layers.js";
import { PROTOCOL, offsetFrom } from "./game/lobby.js";

/** The time exchanges are three in a round, and asked again up to this many rounds. */
const SAMPLES = 3;
const ROUNDS = 4;

/**
 * @typedef {{ type: string, [field: string]: unknown }} Message
 * @typedef {{ sent: number, server: number, received: number }} Sample

 * @typedef {{
 *   offset: number | null,
 *   on: (type: string, handler: (message: any) => void) => void,
 *   create: (name: string, track: string, laps: number, look?: import("./game/cars.js").Look, layers?: string) => void,
 *   join: (code: string, name: string, look?: import("./game/cars.js").Look, watch?: boolean) => void,
 *   spectate: (on: boolean) => void,
 *   ready: (on: boolean) => void,
 *   suggest: (track: string, laps: number, layers?: string) => void,
 *   back: (id: number) => void,
 *   accept: (id: number) => void,
 *   decline: (id: number) => void,
 *   setContact: (message: { type: "collision", on: boolean } | { type: "hits", hits: string } |
 *     { type: "skid", skid: string }) => void,
 *   setTrack: (track: string, laps: number, layers?: string) => void,
 *   setLeg: (i: number, chosen: import("./game/tournament.js").Chosen) => void,
 *   setTournament: (races: number, laps?: number, order?: string) => void,
 *   start: () => void,
 *   leave: () => void,
 *   sendPosition: (pos: { x: number, y: number, h: number, f: number, n: number, b?: number, a?: number }) => void,
 *   finish: (steps: number) => void,
 *   close: () => void,
 *   retime: () => void,
 * }} Client
 */

/** What the screens and the race hang on: the room screen and the start of a live race. */
export const hooks = {
  /** @type {(state: Message) => void} */
  showRoom: () => {},
  /** Filled in by the live race ([[spec-14-04-live-race]]); null until then. @type {((start: Message, state: Message | null) => void) | null} */
  onStart: null,
};

/** Show the lobby room again, with this state. @param {Message} state */
export const showRoom = (state) => hooks.showRoom(state);

/** @type {Client | null} */
let current = null;
/** The one open client, or null. */
export const getClient = () => current;

/**
 * Open the socket and return at once. The client says `hello`, takes the clock samples and then
 * tells its `ready` listeners; `offset` is `null` until they give a usable one.
 * @param {string} url
 * @param {{ Socket?: typeof WebSocket, now?: () => number }} [options]
 * @returns {Client}
 */
export function connect(url, { Socket = WebSocket, now = Date.now } = {}) {
  current?.close();
  const socket = new Socket(url);
  /** @type {Map<string, ((message: any) => void)[]>} */
  const listeners = new Map();
  /** @type {Sample[]} */
  const samples = [];
  /** @type {{ sent: number } | null} */
  let asking = null;
  let rounds = 0;
  let asked = 0;
  let ready = false;
  let open = true;

  /** @param {string} type @param {unknown} value */
  const tell = (type, value) => {
    for (const handler of listeners.get(type) ?? []) handler(value);
  };
  /** @param {Message} message */
  const send = (message) => {
    if (open && socket.readyState === 1) socket.send(JSON.stringify(message));
  };
  const ask = () => {
    asking = { sent: now() };
    asked++;
    send({ type: "time", t: asking.sent });
  };
  const done = () => {
    ready = true;
    tell("ready", client);
  };
  /** @param {{ t?: unknown, s?: unknown }} reply */
  const answer = (reply) => {
    if (!asking || reply.t !== asking.sent || typeof reply.s !== "number") return;
    samples.push({ sent: asking.sent, server: reply.s, received: now() });
    asking = null;
    if (asked % SAMPLES !== 0) return ask();
    rounds++;
    client.offset = offsetFrom(samples);
    if (client.offset !== null || rounds >= ROUNDS) done();
    else ask();
  };

  /**
   * A track's id as the lobby's messages carry it (spec 27-08): the code, and its surfaces apart.
   * @param {string} id
   */
  const which = (id) => {
    const { code: track, surfaces } = sentAs(id);
    return { track, ...(surfaces ? { surfaces } : {}) };
  };

  /** @type {Client} */
  const client = {
    /** The server's clock minus this phone's, in whole milliseconds; null until known. */
    offset: null,
    /** @param {string} type @param {(message: any) => void} handler */
    on(type, handler) {
      listeners.set(type, [...(listeners.get(type) ?? []), handler]);
      if (type === "ready" && ready) handler(client);
    },
    /** @param {string} name @param {string} track @param {number} laps @param {import("./game/cars.js").Look} [look] @param {string} [layers] the removed waypoints */
    create: (name, track, laps, look, layers) =>
      send({
        type: "create",
        name,
        ...which(track),
        laps: Math.min(5, Math.max(1, laps)),
        mode: "laps",
        look,
        ...(layers ? { layers } : {}),
      }),
    /** @param {string} code @param {string} name @param {import("./game/cars.js").Look} [look] @param {boolean} [watch] */
    join: (code, name, look, watch) =>
      send({ type: "join", code, name, look, ...(watch ? { spectate: true } : {}) }),
    /** @param {boolean} on */
    spectate: (on) => send({ type: "spectate", on }),
    /** @param {boolean} on */
    ready: (on) => send({ type: "ready", ready: on }),
    /**
     * The host's collision, Hits or Skid choice (spec 23-03).
     * @param {{ type: "collision", on: boolean } | { type: "hits", hits: string } |
     *   { type: "skid", skid: string }} message
     */
    setContact: (message) => send(message),
    /** @param {string} track @param {number} laps @param {string} [layers] */
    setTrack: (track, laps, layers) =>
      send({
        type: "track",
        ...which(track),
        laps: Math.min(5, Math.max(1, laps)),
        ...(layers ? { layers } : {}),
      }),
    /** @param {string} track @param {number} laps @param {string} [layers] */
    suggest: (track, laps, layers) =>
      send({
        type: "suggest",
        ...which(track),
        laps: Math.min(5, Math.max(1, laps)),
        ...(layers ? { layers } : {}),
      }),
    /** @param {number} id */
    back: (id) => send({ type: "back", id }),
    /** @param {number} id */
    accept: (id) => send({ type: "accept", id }),
    /** @param {number} id */
    decline: (id) => send({ type: "decline", id }),
    /** The track of race `i + 1` of a tournament to come (spec 31-04). */
    setLeg: (i, { code: track, layers, surfaces }) =>
      send({
        type: "leg",
        i,
        track,
        ...(layers ? { layers } : {}),
        ...(surfaces ? { surfaces } : {}),
      }),
    /** A tournament of the tracks sent; `races` 0 ends the one there is. */
    setTournament: (races, laps, order) => send({ type: "tournament", races, laps, order }),
    start: () => send({ type: "start" }),
    leave: () => send({ type: "leave" }),
    /** @param {{ x: number, y: number, h: number, f: number, n: number, b?: number, a?: number }} pos */
    sendPosition: ({ x, y, h, f, n, b, a }) =>
      send({ type: "pos", x, y, h, f, n, ...(b === 1 && { b }), ...(a === 1 && { a }) }),
    /** @param {number} steps */
    finish: (steps) => send({ type: "finish", steps }),
    /** Measure the clock again, for a `start` that comes while the offset is not known; tells `ready` when done. */
    retime() {
      if (!open || socket.readyState !== 1) return;
      samples.length = 0;
      asking = null;
      rounds = 0;
      asked = 0;
      ready = false;
      ask();
    },
    /** End the socket now, with no `lost`. */
    close() {
      if (!open) return;
      open = false;
      if (current === client) current = null;
      socket.close();
    },
  };

  // `tracks: 7`: the highest track code version this game reads (specs 25-03, 32-03, 32-06, 32-12
  // and 34-01); `surfaces: 6`: it reads a track's surfaces and speed boosts (specs 27-08 and
  // 28-02), open tables, random boosts and spots (spec 30-07), table sizes (spec 34-01) and the mug,
  // bowl, plate and cereal box (spec 39-01) and the flat one (spec 39-06). `tournaments: 1`: it reads tournaments (spec 31-04).
  const hello = { type: "hello", protocol: PROTOCOL, tracks: 7, surfaces: 6, tournaments: 1 };
  socket.addEventListener("open", () => send(hello));
  socket.addEventListener("message", (/** @type {MessageEvent} */ event) => {
    /** @type {any} */
    let message;
    try {
      message = JSON.parse(String(event.data));
    } catch {
      return;
    }
    if (message === null || typeof message !== "object" || typeof message.type !== "string") return;
    if (message.type === "hello") return ask();
    if (message.type === "time") return answer(message);
    tell(message.type, withTrackId(message));
  });
  socket.addEventListener("error", () => {});
  socket.addEventListener("close", (/** @type {CloseEvent} */ event) => {
    const was = open;
    open = false;
    if (current === client) current = null;
    if (was) tell("lost", event.code);
  });
  current = client;
  return client;
}
