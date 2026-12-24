// Sync with the game's server (spec 09-01): claim the racer name with a PIN, log in and out, send
// finished bests, Opt out and "Delete my times". The PIN is never kept on the phone: it stays in
// memory only until the claim it is for succeeds. Every call can fail, and then the game plays as usual and says "Not available
// right now". Only bests are sent, each naming its track by the fingerprint of its code, never
// the code. Nothing is sent while Sync is off. Each call waits at most 5 seconds, and a failure is
// retried at the next finished race or when the screen opens, never in a loop.

import { sentAs, withId } from "./game/layers.js";
import { isSyncing } from "./storage.js";
import { strictLook } from "./game/cars.js";
import { MAX_STEPS, readSamples } from "./game/ghost.js";
import { randomName } from "./game/names.js";
import { RULES_VERSION } from "./game/rules.js";

/** The server's address, fixed at build. */
export const API = "https://api-tabletop-racers.marcberthelette.com/api/v1";
const TIMEOUT = 5000;
/** A batch of runs stays under the server's 256 KB limit. */
const BATCH = 250_000;
const TRIES = 5;
/** The most tries one send carries; the server's limit too. */
const MOST_TRIES = 50;
/** Where each delete still owed goes. */
const PENDING_PATHS = { player: "", runs: "/runs", token: "/token" };

/**
 * A ghost as the server answers it, or null when it cannot be read.
 * @param {any} body
 * @returns {{ time: number, samples: Int16Array, at: [number, number] | null } | null}
 */
function readGhostAnswer(body) {
  const { time, ghost, at } = body ?? {};
  if (!Number.isInteger(time) || time < 1 || time > MAX_STEPS) return null;
  const samples = typeof ghost === "string" ? readSamples(ghost, time) : null;
  if (!samples) return null;
  const placed = Array.isArray(at) && at.length === 2 && at.every(Number.isInteger);
  return { time, samples, at: placed ? [at[0], at[1]] : null };
}

/**
 * The fingerprint of a track: the SHA-256 of its code in URL-safe base64. The code starts with its
 * format version, so a later format gives new fingerprints on purpose.
 * @param {string} code
 */
export async function fingerprint(code) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(code));
  return btoa(String.fromCharCode(...new Uint8Array(digest)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

/**
 * A random player ID (a version 4 UUID). Unlike `crypto.randomUUID`, it also works on a plain
 * http address, such as `make start WIFI=1`.
 */
export function newPlayerId() {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = [...b].map((n) => n.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * @typedef {ReturnType<typeof import("./storage.js").createAccount>} AccountStore
 * @typedef {(typeof import("./storage.js").SYNC_CHOICES)[number]} Choice
 * @typedef {{ available: boolean | null, taken: string | null, loggedOut: boolean, needsPin: boolean, full: boolean, rules: Rules }} Status
 * @typedef {"ok" | "old-game" | "old-server" | null} Rules
 * @typedef {{ ok: true } | { ok: false, reason: "taken", suggestion: string } | { ok: false, reason: "unavailable" }} Renamed
 * @typedef {{ ok: true } | { ok: false, reason: "wrong" | "locked" | "unavailable" }} LoggedIn
 * @typedef {{ rank: number, name: string, time: number, tries: number | null, ghost: string }} BoardRow
 * @typedef {{ ok: true, top: BoardRow[], you: BoardRow | null, author: string | null, builtIn: boolean, name: string | null } | { ok: false, reason: "none" | "unavailable" }} Board
 * What the server says of a published layout (spec 20-02).
 * @typedef {{ already: boolean, builtIn: boolean, author: string | null, name: string | null,
 *   yours: boolean, newest: boolean, layers?: string }} About
 * @typedef {{ ok: false, reason: "sync" | "unavailable" | "loggedOut" | "noTrack" | "notAuthor" | "refused" }
 *   | { ok: false, reason: "taken", suggestion: string }
 *   | { ok: false, reason: "addsWaypoint", layers: string }
 *   | { ok: false, reason: "exists", name: string | null, author: string | null }} NotDone
 * @typedef {{ name: string, code: string, mode: string, versions: string[], layers?: string }} MyTrack
 */

/**
 * @param {{
 *   account: AccountStore,
 *   fetch: typeof globalThis.fetch,
 *   base?: string,
 *   newId?: () => string,
 *   newName?: () => string,
 *   onChange?: () => void,
 *   look?: () => unknown,
 *   onLook?: (look: import("./game/cars.js").Look) => void,
 *   onNames?: (seen: { code: string, name: string }[]) => void,
 *   onWaypoints?: (seen: { code: string, layers: string }[]) => void,
 * }} options `look` is the phone's look now; `onLook` takes the look an account holds (spec 13-02);
 *   `onNames` hears each published name a list or board answers (spec 20-03);
 *   `onWaypoints` each published layout's waypoints an answer names (spec 21-06)
 */
export function createSync({
  account,
  fetch,
  base = API,
  newId = newPlayerId,
  newName = () => randomName(Math.random),
  onChange = () => {},
  look: lookNow = () => null,
  onLook = () => {},
  onNames = () => {},
  onWaypoints = () => {},
}) {
  /** @type {Omit<Status, "needsPin">} */
  let status = { available: null, taken: null, loggedOut: false, full: false, rules: null };
  /** The PIN for a claim not made yet, in memory only. @type {string | null} */
  let pin = null;
  /** @param {Partial<Status>} patch */
  const report = (patch) => {
    status = { ...status, ...patch };
    onChange();
  };

  /**
   * One call: its status and JSON body, or null when the server cannot be reached in time or
   * answers that it cannot take the call now.
   * @param {string} method @param {string} path @param {unknown} [body] @param {string | null} [token]
   * @param {Record<string, string>} [extra] more headers
   * @returns {Promise<{ status: number, body: any } | null>}
   */
  async function call(method, path, body, token, extra = {}, init = {}) {
    const control = new AbortController();
    const timer = setTimeout(() => control.abort(), TIMEOUT);
    try {
      /** @type {Record<string, string>} */
      const headers = { ...extra };
      if (body !== undefined) headers["Content-Type"] = "application/json";
      if (token) headers.Authorization = `Bearer ${token}`;
      const response = await fetch(base + path, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: control.signal,
        ...init,
      });
      const text = await response.text();
      if ((response.status >= 500 && response.status !== 507) || response.status === 429) {
        report({ available: false });
        return null;
      }
      // 507: the server's database is at its cap and takes no new write; it is there, though.
      report({ available: true, full: response.status === 507 });
      return { status: response.status, body: text ? JSON.parse(text) : null };
    } catch {
      report({ available: false });
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  /** A published name an answer carried, or null. @param {string} code @param {unknown} name */
  const seen = (code, name) => {
    if (typeof name !== "string") return null;
    onNames([{ code, name }]);
    return name;
  };

  /** Pass on the waypoints answers carried. @param {any[]} tracks each a code and its layers */
  const heard = (tracks) => {
    const named = tracks.filter((t) => typeof t?.code === "string" && typeof t.layers === "string");
    if (named.length) onWaypoints(named.map(({ code, layers }) => ({ code, layers })));
  };

  /**
   * What a refused publish or rename answered. Only 401 or `no player` logs out.
   * @param {{ status: number, body: any }} answer @returns {NotDone}
   */
  const notDone = ({ status: code, body }) => {
    if (code === 401 || body?.error === "no player") {
      loggedOut();
      return { ok: false, reason: "loggedOut" };
    }
    if (code === 404 && body?.error === "no track") return { ok: false, reason: "noTrack" };
    if (code === 403) return { ok: false, reason: "notAuthor" };
    if (code === 409 && body?.error === "taken") {
      return { ok: false, reason: "taken", suggestion: String(body.suggestion) };
    }
    if (code === 409 && body?.error === "adds waypoint") {
      return { ok: false, reason: "addsWaypoint", layers: String(body.layers) };
    }
    if (code === 409 && body?.error === "exists") {
      return { ok: false, reason: "exists", name: body.name ?? null, author: body.author ?? null };
    }
    return { ok: false, reason: "refused" };
  };

  /** @param {any} body @returns {About} */
  const about = (body) => ({
    already: !!body.already,
    builtIn: !!body.builtIn,
    author: body.author ?? null,
    name: typeof body.name === "string" ? body.name : null,
    yours: !!body.yours,
    newest: !!body.newest,
    ...(typeof body.layers === "string" ? { layers: body.layers } : {}),
  });

  /**
   * A call about a published layout, by its code's fingerprint.
   * @param {string} code @param {string} rest after the fingerprint @param {Record<string, unknown>} body
   * @returns {Promise<{ ok: true, status: number, body: any } | NotDone>}
   */
  async function trackCall(code, rest, body) {
    const { id, token, choice } = account.get();
    if (choice !== "sync" || !token) return { ok: false, reason: "sync" };
    let track;
    try {
      track = await fingerprint(code);
    } catch {
      report({ available: false });
      return { ok: false, reason: "unavailable" };
    }
    const answer = await call("PUT", `/tracks/${track}${rest}`, { id, ...body }, token);
    if (!answer) return { ok: false, reason: "unavailable" };
    if (answer.status !== 200 && answer.status !== 201) return notDone(answer);
    return { ok: true, status: answer.status, body: answer.body };
  }

  /** The token no longer works: this phone shows itself logged out, with Sync off. */
  const loggedOut = () => {
    account.set({ token: null, choice: "pause" });
    report({ loggedOut: true });
  };

  /**
   * The look the account holds, when the phone's changed since the last send and a token is there.
   * Sent with the token whatever Sync is set to; a refusal (400) is dropped, a lost token logs out, and
   * a failure keeps it owed for the next call. Never blocks play.
   */
  async function sendLook() {
    const { id, token, lookOwed } = account.get();
    if (!token || !lookOwed) return;
    const look = lookNow();
    if (look === null) return;
    const answer = await call("PUT", `/players/${id}/look`, look, token);
    if (!answer) return;
    if (answer.status === 401 || answer.status === 404) return loggedOut();
    // Still owed when the player chose again while this one was on its way.
    if (answer.status === 200 || answer.status === 400) {
      if (JSON.stringify(lookNow()) === JSON.stringify(look)) account.set({ lookOwed: false });
    }
  }

  /** Deletes not yet confirmed. A 404 or 401 means there is nothing left to delete: done. */
  async function retryPending() {
    for (const p of account.get().pending) {
      const answer = await call(
        "DELETE",
        `/players/${p.id}${PENDING_PATHS[p.what]}`,
        undefined,
        p.token,
      );
      if (!answer) return;
      const left = account
        .get()
        .pending.filter((q) => !(q.what === p.what && q.id === p.id && q.token === p.token));
      account.set({ pending: left });
    }
  }

  /**
   * Claim the name for this phone's ID with the PIN; a taken name becomes the free one the server
   * offers. A claim retried after a lost reply gets a token for the same player.
   * @param {string} pin
   */
  async function claim(pin) {
    for (let i = 0; i < TRIES; i++) {
      const { id, name } = account.get();
      // The phone's look goes with a new account as its first (spec 13-02).
      const look = lookNow();
      const answer = await call(
        "PUT",
        `/players/${id}`,
        look ? { name, pin, look } : { name, pin },
      );
      if (!answer) return;
      if (answer.status === 201 || answer.status === 200) {
        account.set({ token: answer.body.token, name: answer.body.name, lookOwed: false });
        report({ loggedOut: false });
        return;
      }
      if (answer.status === 409) {
        report({ taken: status.taken ?? name });
        account.set({ name: answer.body.suggestion });
      } else if (answer.status === 401) {
        // Another device holds this ID (its reply was lost); start again under a new one.
        account.set({ id: newId() });
      } else return;
    }
  }

  /**
   * The server's rules version: null when it cannot be had. A GET with no player data.
   * @returns {Promise<number | null>}
   */
  async function serverRules() {
    const answer = await call("GET", "/version");
    const rules = answer?.status === 200 ? answer.body?.rules : null;
    return Number.isInteger(rules) ? rules : null;
  }

  /**
   * Other rules: nothing of the owed races is sent or counted, and the tries counted so far go.
   * The best times stay on the phone, unmarked.
   * @param {number} server
   */
  function outOfStep(server) {
    account.set({ owed: {}, batch: null });
    report({ rules: server > RULES_VERSION ? "old-game" : "old-server" });
  }

  /** Freeze up to 50 of the owed tries under a new send ID, kept until the server confirms it. */
  function freeze() {
    const { batch, owed } = account.get();
    if (batch || Object.keys(owed).length === 0) return;
    /** @type {{ key: string, count: number }[]} */
    const tries = [];
    const left = { ...owed };
    let room = MOST_TRIES;
    for (const key of Object.keys(left).sort()) {
      const count = Math.min(left[key], room);
      tries.push({ key, count });
      room -= count;
      if (count === left[key]) delete left[key];
      else left[key] -= count;
      if (room === 0) break;
    }
    account.set({ owed: left, batch: { send: newId(), tries } });
  }

  /**
   * Send the unsent bests in batches under the server's limit, each marked once confirmed, with the
   * tries counted since the last send on the first call. The server's rules version is asked first.
   */
  async function sendUnsent() {
    const runs = account.unsent();
    if (runs.length === 0 && !account.get().batch && Object.keys(account.get().owed).length === 0) {
      return;
    }
    const server = await serverRules();
    if (server === null) return;
    if (server !== RULES_VERSION) return outOfStep(server);
    report({ rules: "ok" });
    freeze();
    /** @type {{ key: string, time: number, sent: object }[][]} */
    const batches = [];
    let size = 0;
    for (const run of runs) {
      let track;
      try {
        track = await fingerprint(run.code);
      } catch {
        // No hashing on a plain http address: nothing can be named, so nothing is sent.
        return report({ available: false });
      }
      const sent = {
        track,
        mode: run.mode,
        laps: run.laps,
        time: run.time,
        ghost: run.ghost,
        // Where the layout sat on the grid, so a board ghost can be moved onto another layout.
        ...(run.at ? { at: run.at } : {}),
        // The size of the table it was raced on, which the server checks a fall against.
        ...(run.at && run.table ? { table: run.table } : {}),
      };
      const length = JSON.stringify(sent).length + 1;
      if (batches.length === 0 || size + length > BATCH) {
        batches.push([]);
        size = 100;
      }
      batches[batches.length - 1].push({ key: run.key, time: run.time, sent });
      size += length;
    }
    // Tries with no best to send go alone.
    if (batches.length === 0) batches.push([]);
    let first = true;
    for (const batch of batches) {
      const { id, token, batch: frozen } = account.get();
      if (!token) return;
      /** @type {Record<string, unknown>} */
      const body = { id, rules: RULES_VERSION, runs: batch.map((b) => b.sent) };
      /** @type {{ track: string, mode: string, laps: number, count: number }[]} */
      const tries = [];
      if (first && frozen) {
        for (const { key, count } of frozen.tries) {
          const [code, mode, laps] = key.split(":");
          try {
            tries.push({ track: await fingerprint(code), mode, laps: Number(laps), count });
          } catch {
            return report({ available: false });
          }
        }
        body.send = frozen.send;
        body.tries = tries;
      }
      if (batch.length === 0 && tries.length === 0) return;
      const answer = await call("POST", "/runs", body, token);
      if (!answer) return;
      if (answer.status === 401 || answer.status === 404) return loggedOut();
      if (answer.status === 507) return;
      if (answer.status === 409 && answer.body?.error === "rules") {
        return outOfStep(Number(answer.body.rules));
      }
      if (answer.status === 200) {
        account.markSent(batch);
        if (first && frozen) account.set({ batch: null });
      }
      first = false;
    }
  }

  /** Calls run one after another, so two never race over the same storage. */
  let queue = Promise.resolve();
  /** @template T @param {() => Promise<T>} job @returns {Promise<T>} */
  const serial = (job) => {
    const next = queue.then(job);
    queue = next.then(
      () => {},
      () => {},
    );
    return next;
  };

  /** Everything owed: unconfirmed deletes, then, with Sync on, the claim and the unsent bests. */
  const pump = () =>
    serial(async () => {
      await retryPending();
      await sendLook();
      // A guest has no token: nothing is sent, whatever choice is kept for when they log in.
      if (account.get().choice !== "sync") return;
      if (!account.get().token && pin) await claim(pin);
      if (account.get().token) pin = null;
      if (account.get().token) await sendUnsent();
    });

  return {
    pump,
    /**
     * A race that counts as a try: a finish, a quit or a restart. Kept on the phone, and sent with
     * the next race end. Nothing is counted with Sync off.
     * @param {string} code the track's code @param {string} mode @param {number} laps
     */
    countTry(code, mode, laps) {
      const { choice, token, owed } = account.get();
      // A guest (no claimed name) counts nothing: nothing is sent for them (spec 07-07).
      if (choice !== "sync" || !token) return;
      const key = `${code}:${mode}:${laps}`;
      account.set({ owed: { ...owed, [key]: (owed[key] ?? 0) + 1 } });
    },
    /** The phone's look changed: owed to the account, if there is one; sent by the next `pump`. A guest's stays here. */
    lookChanged() {
      if (account.get().token) account.set({ lookOwed: true });
    },
    /** @returns {Status} */
    status: () => {
      const { choice, token } = account.get();
      return { ...status, needsPin: choice === "sync" && !token && !pin };
    },

    /**
     * @param {Choice} choice
     * @param {string} [newPin] with Sync, the PIN for the claim when the name is not claimed yet
     */
    async choose(choice, newPin) {
      if (newPin) pin = newPin;
      if (choice === "optout") {
        await serial(async () => {
          const { id, token, pending } = account.get();
          const owed = token
            ? [...pending, { what: /** @type {const} */ ("player"), id, token }]
            : pending;
          // The player is a guest again: a new ID and a new random name (spec 07-07).
          account.set({
            choice,
            token: null,
            id: newId(),
            name: newName(),
            pending: owed,
            owed: {},
            batch: null,
            lookOwed: false,
          });
          pin = null;
          account.clearMarks();
        });
      } else account.set({ choice });
      report({ taken: null, loggedOut: false });
      await pump();
    },

    /**
     * New account: claim `name` for this phone's ID with the PIN, with Sync on. A taken name is
     * replaced by the free one the server gives, and `taken` says which was asked for. Every best
     * not yet sent then goes up under the new name, whoever set it. A call that fails leaves the
     * player a guest, and the PIN is not kept to try again.
     * @param {string} name a valid racer name @param {string} newPin
     * @returns {Promise<{ ok: true, taken: string | null } | { ok: false, reason: "unavailable" | "full" }>}
     */
    async create(name, newPin) {
      const before = account.get().choice;
      await serial(async () => {
        report({ taken: null, loggedOut: false, full: false });
        account.set({ name, choice: "sync" });
        await claim(newPin);
      });
      if (account.get().token) {
        pin = null;
        await pump();
        return { ok: true, taken: status.taken };
      }
      account.set({ choice: before });
      return { ok: false, reason: status.full ? "full" : "unavailable" };
    },

    /** The server deletes this player's entries and ghosts; the marks stay. */
    async deleteTimes() {
      await serial(async () => {
        const { id, token, pending } = account.get();
        if (token) account.set({ pending: [...pending, { what: "runs", id, token }] });
      });
      await pump();
    },

    /**
     * Log in with a racer name and PIN: this phone then sends as that player, with Sync on.
     * @param {string} name @param {string} loginPin
     * @returns {Promise<LoggedIn>}
     */
    async login(name, loginPin) {
      /** @type {LoggedIn} */
      const result = await serial(async () => {
        const answer = await call("POST", "/login", { name, pin: loginPin });
        if (!answer) return { ok: false, reason: "unavailable" };
        if (answer.status === 423) return { ok: false, reason: "locked" };
        if (answer.status !== 200) return { ok: false, reason: "wrong" };
        const { id, name: held, token } = answer.body;
        // The account's look wins when it has one; with none, the phone's goes up once.
        const theirs = strictLook(answer.body.look);
        account.set({ id, name: held, token, choice: "sync", lookOwed: theirs === null });
        if (theirs) onLook(theirs);
        pin = null;
        report({ taken: null, loggedOut: false });
        return { ok: true };
      });
      if (result.ok) await pump();
      return result;
    },

    /**
     * The board of a built-in track: the top 10 and, with Sync on, the player's own row. A player
     * not on Sync sends no ID. Nothing is claimed or sent to look.
     * @param {string} code the track's code @param {number} laps
     * @returns {Promise<Board>}
     */
    async board(code, laps) {
      let track;
      try {
        track = await fingerprint(code);
      } catch {
        report({ available: false });
        return { ok: false, reason: "unavailable" };
      }
      const { id, token, choice } = account.get();
      const answer = await call(
        "GET",
        `/boards/${track}/${laps}`,
        undefined,
        null,
        choice === "sync" && token ? { "X-Player-ID": id } : {},
      );
      if (!answer) return { ok: false, reason: "unavailable" };
      if (answer.status === 404) return { ok: false, reason: "none" };
      if (answer.status !== 200) return { ok: false, reason: "unavailable" };
      const name = seen(code, answer.body.name);
      heard([{ code, layers: answer.body.layers }]);
      return {
        ok: true,
        name,
        top: answer.body.top,
        you: answer.body.you,
        author: typeof answer.body.author === "string" ? answer.body.author : null,
        builtIn: answer.body.builtIn === true,
      };
    },

    /**
     * A track's board for its record (spec 19-02): no player ID, and never from the browser's cache.
     * @param {string} code @param {number} laps
     * @returns {Promise<{ ok: true, top: import("./sync.js").BoardRow[], name: string | null } | { ok: false, reason: "none" | "unavailable" }>}
     */
    async record(code, laps) {
      let track;
      try {
        track = await fingerprint(code);
      } catch {
        return { ok: false, reason: "unavailable" };
      }
      const path = `/boards/${track}/${laps}`;
      const answer = await call("GET", path, undefined, null, {}, { cache: "no-store" });
      if (answer?.status === 404) return { ok: false, reason: "none" };
      if (answer?.status !== 200 || !Array.isArray(answer.body?.top)) {
        return { ok: false, reason: "unavailable" };
      }
      heard([{ code, layers: answer.body.layers }]);
      return { ok: true, top: answer.body.top, name: seen(code, answer.body.name) };
    },

    /**
     * Published tracks, most tried first (spec 17-02); loops only. A refused token logs out.
     * @param {{ laps: number, author: string, page: number }} query `laps` 0 is any
     * @returns {Promise<{ ok: true, tracks: import("./game/find.js").FoundTrack[], more: boolean } | { ok: false, reason: "unavailable" | "loggedOut" }>}
     */
    async find({ laps, author, page }) {
      const { id, token, choice } = account.get();
      if (choice !== "sync" || !token) return { ok: false, reason: "loggedOut" };
      const query = new URLSearchParams();
      if (laps) query.set("laps", String(laps));
      query.set("mode", "laps");
      if (author) query.set("author", author);
      query.set("page", String(page));
      // Surfaced tracks too (spec 27-09).
      query.set("surfaces", "1");
      const answer = await call("GET", `/tracks?${query}`, undefined, token, { "X-Player-ID": id });
      if (answer?.status === 401 || answer?.body?.error === "no player") {
        loggedOut();
        return { ok: false, reason: "loggedOut" };
      }
      if (answer?.status !== 200 || !Array.isArray(answer.body?.tracks)) {
        return { ok: false, reason: "unavailable" };
      }
      const found = answer.body.tracks.map(withId);
      onNames(
        found.filter(
          (/** @type {any} */ t) => typeof t?.name === "string" && typeof t.code === "string",
        ),
      );
      heard(found);
      return { ok: true, tracks: found, more: answer.body.more === true };
    },

    /** The racer names that made a listed track; none when they cannot be had. @returns {Promise<string[]>} */
    async authors() {
      const { id, token, choice } = account.get();
      if (choice !== "sync" || !token) return [];
      const path = "/tracks/authors?surfaces=1";
      const answer = await call("GET", path, undefined, token, { "X-Player-ID": id });
      return answer?.status === 200 && Array.isArray(answer.body?.authors)
        ? answer.body.authors
        : [];
    },

    /**
     * Publish a track (spec 09-06): the bests owed go first, so the author's own time is on the new
     * board, then the track's code goes up, never before. With `of`, the code of a published
     * version, this layout becomes that track's newest (spec 20-02).
     * @param {string} code the track's code @param {{ name?: string, of?: string, layers?: string }} [options]
     * @returns {Promise<({ ok: true } & About) | NotDone>}
     */
    async publish(code, { name, of, layers } = {}) {
      if (!isSyncing(account.get())) return { ok: false, reason: "sync" };
      /** @type {string | undefined} */
      let base;
      try {
        base = of === undefined ? undefined : await fingerprint(of);
      } catch {
        report({ available: false });
        return { ok: false, reason: "unavailable" };
      }
      await sendUnsent();
      const answer = await trackCall(code, "", { ...sentAs(code), name, of: base, layers });
      if (!answer.ok) return answer;
      heard([{ code, layers: answer.body.layers }]);
      return { ok: true, ...about(answer.body) };
    },

    /**
     * Whose a published layout is and what it is called; it never publishes (spec 20-02).
     * @param {string} code @returns {Promise<({ ok: true } & About) | NotDone>}
     */
    async ask(code) {
      const answer = await trackCall(code, "", { ...sentAs(code), ask: true });
      if (!answer.ok) return answer;
      heard([{ code, layers: answer.body.layers }]);
      return { ok: true, ...about(answer.body) };
    },

    /**
     * Remove waypoints from the author's published layout, for everyone (spec 21-08). Adding one
     * back is refused with the server's set.
     * @param {string} code the published layout @param {string} layers
     * @returns {Promise<{ ok: true, layers: string } | NotDone>}
     */
    async removeWaypoints(code, layers) {
      const answer = await trackCall(code, "/layers", { layers });
      return answer.ok ? { ok: true, layers: String(answer.body.layers) } : answer;
    },

    /**
     * Rename every version of the author's track.
     * @param {string} code any version of it @param {string} name
     * @returns {Promise<{ ok: true, name: string } | NotDone>}
     */
    async renameTrack(code, name) {
      const answer = await trackCall(code, "/name", { name });
      return answer.ok ? { ok: true, name: String(answer.body.name) } : answer;
    },

    /**
     * The tracks this player published (spec 20-05), or null when they cannot be had. With Sync
     * off nothing is asked, and an answer for an account that has since changed is dropped.
     * @returns {Promise<MyTrack[] | null>}
     */
    async myTracks() {
      const asked = account.get();
      if (!isSyncing(asked)) return null;
      const path = `/players/${asked.id}/surfaced-tracks`;
      const answer = await call("GET", path, undefined, asked.token);
      const now = account.get();
      if (!answer || !isSyncing(now) || now.id !== asked.id || now.token !== asked.token) {
        return null;
      }
      if (answer.status === 401 || answer.body?.error === "no player") {
        loggedOut();
        return null;
      }
      const tracks = answer.body?.tracks;
      if (answer.status !== 200 || !Array.isArray(tracks)) return null;
      const mine = tracks.map(withId);
      heard(mine);
      return mine;
    },

    /**
     * One board entry's ghost to race against, or null when it cannot be had.
     * @param {string} entry the ghost ID a board row carries
     * @returns {Promise<{ time: number, samples: Int16Array, at: [number, number] | null } | null>}
     */
    async ghostOf(entry) {
      const answer = await call("GET", `/ghosts/${entry}`);
      return answer?.status === 200 ? readGhostAnswer(answer.body) : null;
    },

    /**
     * The player's own ghost on a track and laps, when the server's is faster than the one held,
     * or null: nothing to take (spec 18-02). With Sync off nothing is asked. It does not wait
     * behind run uploads, and an answer for an account that has since changed is dropped.
     * @param {string} code the track's code @param {number} laps
     * @param {number | null} have the time of the ghost the phone holds
     */
    async ownGhost(code, laps, have) {
      const asked = account.get();
      if (!isSyncing(asked)) return null;
      let track;
      try {
        track = await fingerprint(code);
      } catch {
        return null;
      }
      const query = have === null ? "" : `?have=${have}`;
      const path = `/players/${asked.id}/ghosts/${track}/${laps}${query}`;
      const answer = await call("GET", path, undefined, asked.token);
      const now = account.get();
      if (!answer || !isSyncing(now) || now.id !== asked.id || now.token !== asked.token) {
        return null;
      }
      if (answer.status === 401 || (answer.status === 404 && answer.body?.error === "no player")) {
        loggedOut();
        return null;
      }
      return answer.status === 200 ? readGhostAnswer(answer.body) : null;
    },

    /** Log out on this phone only: its token is revoked, and it becomes a new player, Sync off. */
    async logout() {
      await serial(async () => {
        const { id, token, pending } = account.get();
        const owed = token
          ? [...pending, { what: /** @type {const} */ ("token"), id, token }]
          : pending;
        account.set({
          token: null,
          choice: "pause",
          id: newId(),
          name: newName(),
          pending: owed,
          owed: {},
          batch: null,
          lookOwed: false,
        });
        pin = null;
      });
      report({ taken: null, loggedOut: false });
      await pump();
    },

    /**
     * A new name: on the phone only until it is claimed, then on the server first.
     * @param {string} name a valid racer name
     * @returns {Promise<Renamed>}
     */
    rename: (name) =>
      serial(async () => {
        const { id, token } = account.get();
        if (!token) {
          account.set({ name });
          return { ok: true };
        }
        const answer = await call("PUT", `/players/${id}`, { name }, token);
        if (!answer) return { ok: false, reason: "unavailable" };
        if (answer.status === 409) {
          return { ok: false, reason: "taken", suggestion: answer.body.suggestion };
        }
        if (answer.status === 401 || answer.status === 404) loggedOut();
        account.set({ name });
        return { ok: true };
      }),
  };
}
