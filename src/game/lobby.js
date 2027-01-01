// The rules of a live lobby ([[spec-14-01-lobby-rules]]): who is in, who is host, who is ready,
// who only watches, when the host may start, how a race ends and what the results are, and how a phone turns the
// server's start time into its own clock. Pure rules: no socket, clock or chance. The time and
// random values come in as arguments, and every call takes the state and returns a new one.
import { DEFAULT_LOOK, PATTERNS, PRIMARIES, SECONDARIES, isThemed, keptLook } from "./cars.js";
import { readCode } from "./code.js";
import { HIT_STRENGTHS, SKID_STEPS } from "./collision.js";
import {
  hasFlatBoxes,
  hasObjects,
  readLayers,
  sizeOfLayers,
  sizeTrack,
  surfacesOf,
  trackId,
} from "./layers.js";
import { readName } from "./names.js";
import { GRID_ORDERS, RACE_COUNTS, addRace, gridFor, newStandings } from "./tournament.js";
import { TRACKS } from "./tracks.js";

/**
 * A member who gave no racer name is `nameless`: their `name` says what they are doing.
 * @typedef {{ id: string, name: string, steps: number | null, order: number | null }} Racer
 * @typedef {{
 *   id: string, key: string, name: string, ready: boolean, seen: number,
 *   finished: number | null, rate: number[], look: import("./cars.js").Look,
 *   suggestedAt: number | null, spectating: boolean, screen: boolean, nameless: boolean, tracks: number,
 *   surfaces: number, tournaments: number,
 * }} Member
 * A suggested map: who first suggested it, and the IDs of the members behind it.
 * `layers` says which tiles are not waypoints (spec 21-04), `surfaces` what lies on them (spec 27-08).
 * @typedef {{ id: number, name: string, track: string, layers: string, surfaces: string, laps: number,
 *   backers: string[] }} Suggestion
 * @typedef {{
 *   code: string, track: string, layers: string, surfaces: string, laps: number, cols: number,
 *   rows: number,
 *   collision: boolean, hits: import("./collision.js").Hits, skid: import("./collision.js").Skid,
 *   phase: "room" | "countdown" | "race", host: string, members: Member[],
 *   created: number, active: number, at: number | null, firstFinish: number | null,
 *   racers: Racer[], finishes: number, items: Suggestion[], suggestions: number,
 *   legs: (Leg | null)[], tournament: Tournament | null,
 * }} Lobby
 * A track the host holds for a tournament to come (spec 31-03).
 * @typedef {{ track: string, layers: string, surfaces: string, cols: number, rows: number }} Leg
 * `race` is the index of the race to come or running. `standings` is empty until race 1 starts.
 * @typedef {{ races: number, laps: number, order: (typeof GRID_ORDERS)[number], legs: Leg[],
 *   race: number, done: boolean, standings: import("./tournament.js").Standing[],
 *   names: Record<string, string> }} Tournament
 * @typedef {{ lobbies: Record<string, Lobby>, banned: Record<string, number> }} State
 * @typedef {{ to: string, message: Record<string, unknown> }} Reply
 * @typedef {{ state: State, replies: Reply[], closed: string[], outdated: string[],
 *   builtIns?: typeof TRACKS }} Out `builtIns` are the built-in tracks, `TRACKS` when not said
 * @typedef {{ sent: number, server: number, received: number }} Sample
 */

export const PROTOCOL = 2;
export const MAX_MEMBERS = 8;
export const MAX_LOBBIES = 10;
/** Four of these make a lobby code: no I, O or Q, so no lookalikes. */
export const CODE_LETTERS = "ABCDEFGHJKLMNPRSTUVWXYZ";
/** From the host's start to the lights going out, in milliseconds. */
export const START_DELAY = 4000;

const ID_CHARS = "abcdefghijklmnopqrstuvwxyz0123456789";
const SECOND = 1000;
const MINUTE = 60 * SECOND;
const SILENCE = 20 * SECOND;
/** A spectator sends nothing while watching: only a dead connection is quiet this long. */
const SPECTATOR_SILENCE = 2 * MINUTE;
const FINISH_WAIT = 60 * SECOND;
const ROOM_IDLE = 30 * MINUTE;
const LIFE = 120 * MINUTE;
const RACE_CAP = 60 * MINUTE;
const BAN = 10 * MINUTE;
const FRAME_BYTES = 1024;
const POSITION_BYTES = 128;
const POSITIONS_A_SECOND = 15;
const MAX_STEPS = 60 * 60 * 60;
const MAX_LAPS = 5;
const MARGIN = 300;
const NAME_LENGTH = 24;
const TRIES = 20;
/** The least time between two calls to suggest or back taken from one member (spec 19-10). */
const SUGGEST_EVERY = 2 * SECOND;
const MAX_ROUND_TRIP = 2 * SECOND;
// Control characters, zero-width characters and direction overrides.
const HIDDEN = /[\p{Cc}\u200B-\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/gu;

/** @returns {State} an empty state: no lobbies, no banned codes. */
export const newLobby = () => ({ lobbies: {}, banned: {} });

/** @param {unknown} n @param {number} low @param {number} high */
const whole = (n, low, high) =>
  Number.isInteger(n) && /** @type {number} */ (n) >= low && /** @type {number} */ (n) <= high;

/** @param {Out} out @param {string} to @param {Record<string, unknown>} message */
const say = (out, to, message) => out.replies.push({ to, message });

/** @param {Lobby} lobby @param {Member} member @returns {Record<string, unknown>} */
const stateFor = (lobby, member) => ({
  type: "state",
  code: lobby.code,
  you: member.id,
  host: lobby.host,
  track: lobby.track,
  layers: lobby.layers,
  surfaces: lobby.surfaces,
  laps: lobby.laps,
  collision: lobby.collision,
  hits: lobby.hits,
  skid: lobby.skid,
  phase: lobby.phase,
  tournament: lobby.tournament && tournamentFor(lobby, lobby.tournament),
  members: lobby.members.map((m) => ({
    id: m.id,
    name: m.name,
    ready: m.ready,
    look: m.look,
    spectating: m.spectating,
  })),
});

/** A tournament as every member is told it. @param {Lobby} lobby @param {Tournament} t */
const tournamentFor = (lobby, t) => ({
  races: t.races,
  race: t.done ? t.races : t.race + 1,
  order: t.order,
  done: t.done,
  standings: t.standings.map((s) => ({
    id: s.id,
    name: t.names[s.id],
    points: s.points,
    last: s.places.at(-1) ?? null,
    gone: !lobby.members.some((m) => m.id === s.id),
  })),
});

/** A tournament set and not over: the room follows it. @param {Lobby} lobby */
const running = (lobby) => (lobby.tournament && !lobby.tournament.done ? lobby.tournament : null);

/** Whether its first race has started: nobody joins to race. @param {Lobby} lobby */
const started = (lobby) => (running(lobby)?.standings.length ?? 0) > 0;

/** The room takes the track of the race to come. @param {Lobby} lobby @param {Tournament} t */
function takeLeg(lobby, t) {
  Object.assign(lobby, t.legs[t.race], { laps: t.laps });
}

/**
 * Once race 1 has run, a tournament with fewer than two of its racers left is over.
 * @param {Lobby} lobby
 */
function settle(lobby) {
  const t = running(lobby);
  if (!t || t.race === 0) return;
  const left = t.standings.filter((s) => lobby.members.some((m) => m.id === s.id));
  if (left.length < 2) t.done = true;
}

/** Give the race just run its points, and go on to the next. @param {Lobby} lobby */
function score(lobby) {
  const t = running(lobby);
  if (!t) return;
  const finishers = lobby.racers
    .filter((r) => r.steps !== null)
    .sort(
      (a, b) =>
        /** @type {number} */ (a.steps) - /** @type {number} */ (b.steps) ||
        /** @type {number} */ (a.order) - /** @type {number} */ (b.order),
    );
  t.standings = addRace(
    t.standings,
    finishers.map((r) => r.id),
  );
  t.race += 1;
  if (t.race === t.races) t.done = true;
  else takeLeg(lobby, t);
  settle(lobby);
}

/** What a member who gave no racer name is called. @param {boolean} spectating */
const stranger = (spectating) => (spectating ? "Spectator" : "Racer");

/**
 * Whether a member's game reads this code (specs 25-03 and 32-03): every game reads versions 1 and
 * 2, and `hello.tracks` is the highest version a game reads beyond them.
 * @param {number} tracks @param {string} code one that has read
 */
const readsCode = (tracks, code) => Number(code[1]) <= Math.max(2, tracks);

/**
 * The version of the item set a game must read to race these surfaces, as its `hello.surfaces`
 * says: 0 none, 2 a speed boost pad (spec 28-02), 3 an open table, random boosts or spots
 * (spec 30-07), 4 a table that is not Medium (spec 34-02), 5 a mug, bowl, plate or cereal box
 * (spec 39-01), 6 a flat cereal box (spec 39-06). Level 1 was the retired spills and objects.
 * @param {{ surfaces: string }} held surfaces that have read
 */
function itemsLevel({ surfaces }) {
  if (surfaces === "") return 0;
  if (hasFlatBoxes(surfaces)) return 6;
  if (hasObjects(surfaces)) return 5;
  if (sizeOfLayers(surfaces) !== "medium") return 4;
  return /(^|\.)[OP]1/.test(surfaces) ? 3 : 2;
}

/**
 * Whether every member's game reads this track: its code and its surfaces.
 * @param {Lobby} lobby @param {{ track: string, surfaces: string }} held
 */
const allRead = (lobby, held) => {
  const level = itemsLevel(held);
  return (
    lobby.members.every((m) => readsCode(m.tracks, held.track)) &&
    lobby.members.every((m) => m.surfaces >= level)
  );
};

/** The members who race: everyone but the spectators. @param {Lobby} lobby */
const racing = (lobby) => lobby.members.filter((m) => !m.spectating);

/** The whole lobby to every member. @param {Out} out @param {Lobby} lobby */
function tellAll(out, lobby) {
  for (const member of lobby.members) say(out, member.key, stateFor(lobby, member));
}

/** @param {unknown} name */
function cleanName(name) {
  const text =
    typeof name === "string" ? name.replace(HIDDEN, "").trim().slice(0, NAME_LENGTH) : "";
  return readName(text) ? text : "";
}

/**
 * Do two cars look the same, whatever their themes? `none` draws no second colour, and a theme draws
 * one design for every pattern.
 * @param {import("./cars.js").Look} a @param {import("./cars.js").Look} b
 */
function sameCar(a, b) {
  if (a.primary !== b.primary) return false;
  if (a.pattern === "none" || b.pattern === "none") return a.pattern === b.pattern;
  return (
    a.secondary === b.secondary &&
    (a.pattern === b.pattern || isThemed(a.style) || isThemed(b.style))
  );
}

/** The list from `from` on, wrapping. @template T @param {readonly T[]} list @param {number} from */
const turned = (list, from) => [...list.slice(from), ...list.slice(0, from)];

/**
 * Every look to try for a joiner, their own first: the next second colour, then the next pattern,
 * then the same with the next body colour. A plain car gets a stripe first. The theme never changes.
 * @param {import("./cars.js").Look} own
 * @returns {Generator<import("./cars.js").Look>}
 */
function* lookChoices(own) {
  const plain = own.pattern === "none";
  const from = SECONDARIES.indexOf(own.secondary);
  const patterns = turned(PATTERNS, PATTERNS.indexOf(plain ? "single" : own.pattern));
  for (const primary of turned(PRIMARIES, PRIMARIES.indexOf(own.primary))) {
    yield { ...own, primary };
    for (const [i, pattern] of patterns.entries()) {
      // At the joiner's own pattern the colours follow theirs; at any other they start at black.
      const colours =
        i > 0 ? SECONDARIES : turned(SECONDARIES, plain ? from : (from + 1) % SECONDARIES.length);
      for (const secondary of colours) yield { ...own, primary, secondary, pattern };
    }
  }
}

/**
 * The look a joiner gets (specs 15-02, 37-01): the first of their choices that no member looks like.
 * @param {unknown} asked what the phone sent @param {Member[]} members who is in already
 * @returns {import("./cars.js").Look}
 */
function freeLook(asked, members) {
  const own = { ...(keptLook(asked) ?? DEFAULT_LOOK) };
  if (!isThemed(own.style)) delete own.style;
  for (const look of lookChoices(own)) {
    if (!members.some((m) => sameCar(m.look, look))) return look;
  }
  return own;
}

/** @param {() => number} random @param {string} alphabet @param {number} length */
const draw = (random, alphabet, length) =>
  Array.from(
    { length },
    () => alphabet[Math.floor(random() * alphabet.length) % alphabet.length],
  ).join("");

/** A member ID, drawn again while it clashes inside the lobby. @param {() => number} random @param {string[]} taken */
function memberId(random, taken) {
  for (let i = 0; i < TRIES; i++) {
    const id = draw(random, ID_CHARS, 8);
    if (!taken.includes(id)) return id;
  }
  let n = 0;
  while (taken.includes(`z${String(n).padStart(7, "0")}`)) n++;
  return `z${String(n).padStart(7, "0")}`;
}

/** @param {State} state @param {string} key @returns {{ lobby: Lobby, member: Member } | null} */
function locate(state, key) {
  for (const lobby of Object.values(state.lobbies)) {
    const member = lobby.members.find((m) => m.key === key);
    if (member) return { lobby, member };
  }
  return null;
}

/** @type {WeakMap<typeof TRACKS, Set<string | null>>} */
const builtInIds = new WeakMap();
/** The ids of built-in tracks, which have every waypoint, worked out once. @param {typeof TRACKS} tracks */
function idsOf(tracks) {
  let ids = builtInIds.get(tracks);
  if (!ids) builtInIds.set(tracks, (ids = new Set(tracks.map((t) => trackId(t.track, t.mode)))));
  return ids;
}

/** Whether a value is surfaces and nothing else: "" or one section. @param {unknown} value */
const isSurfaces = (value) => typeof value === "string" && surfacesOf(value) === value;

/** The two fields as one layers string. @param {string} waypoints @param {string} surfaces */
const joined = (waypoints, surfaces) => [waypoints, surfaces].filter((s) => s !== "").join(".");

/**
 * The track of a room, a suggestion or a member's map as the game races it: with its waypoints (a
 * built-in one has every waypoint, spec 21-07) and its surfaces (spec 27-08). Null when the code,
 * the waypoints or the surfaces do not read.
 * @param {string} code @param {unknown} [layers] @param {unknown} [surfaces]
 * @param {typeof TRACKS} [builtIns]
 */
export function roomTrack(code, layers = "", surfaces = "", builtIns = TRACKS) {
  const read = readCode(code);
  if (!read.ok || !isSurfaces(surfaces)) return null;
  const waypoints = idsOf(builtIns).has(joined(code, /** @type {string} */ (surfaces)))
    ? ""
    : layers;
  if (typeof waypoints !== "string" || surfacesOf(waypoints) !== "") return null;
  const both = joined(waypoints, /** @type {string} */ (surfaces));
  const sized = sizeTrack(code, read.track, both);
  if (!sized) return null;
  const marked = readLayers(sized, read.mode, both);
  return marked.ok ? { ...read, track: marked.track } : null;
}

/**
 * Read a track code, its waypoints, its surfaces and laps.
 * @param {Out} out
 * @param {unknown} track @param {unknown} laps @param {unknown} mode @param {unknown} [layers]
 * @param {unknown} [surfaces]
 */
function readTrack({ builtIns = TRACKS }, track, laps, mode, layers = "", surfaces = "") {
  const read = typeof track === "string" ? readCode(track) : null;
  if (!read || !read.ok || read.mode !== "laps" || mode !== "laps") return "bad_track";
  if (typeof layers !== "string" || !isSurfaces(surfaces)) return "bad_track";
  if (surfacesOf(layers) !== "") return "bad_track";
  const id = joined(/** @type {string} */ (track), /** @type {string} */ (surfaces));
  if (layers !== "" && idsOf(builtIns).has(id)) return "bad_track";
  const both = joined(layers, /** @type {string} */ (surfaces));
  const sized = sizeTrack(/** @type {string} */ (track), read.track, both);
  if (!sized || !readLayers(sized, "laps", both).ok) return "bad_track";
  if (!whole(laps, 1, MAX_LAPS)) return "bad_laps";
  return {
    track: /** @type {string} */ (track),
    layers,
    surfaces: /** @type {string} */ (surfaces),
    laps: /** @type {number} */ (laps),
    cols: sized.cols,
    rows: sized.rows,
  };
}

/** The pending items as one member sees them: the most backed first, then the oldest. @param {Lobby} lobby @param {Member} member */
const itemsFor = (lobby, member) =>
  lobby.items
    .map(({ id, name, track, layers, surfaces, laps, backers }) => ({
      id,
      name,
      track,
      layers,
      surfaces,
      laps,
      count: backers.length,
      yours: backers.includes(member.id),
    }))
    .sort((a, b) => b.count - a.count || a.id - b.id);

/** What each member was last told of the suggestions, to compare with after a change. @param {Lobby} lobby */
const suggested = (lobby) => ({
  host: lobby.host,
  newest: lobby.items.at(-1)?.id,
  views: new Map(lobby.members.map((m) => [m.key, JSON.stringify(itemsFor(lobby, m))])),
});

/**
 * Tell what changed since `before` (spec 19-10): the list to every member whose view of it did,
 * and the newest item alone to the host (spec 15-05, all null when none), when it is another one
 * or the host is new. `state` carries no suggestion.
 * @param {Out} out @param {Lobby} lobby @param {ReturnType<typeof suggested>} before
 */
function tellSuggestions(out, lobby, before) {
  for (const member of lobby.members) {
    const items = itemsFor(lobby, member);
    if (JSON.stringify(items) !== (before.views.get(member.key) ?? "[]"))
      say(out, member.key, { type: "suggestions", items });
  }
  const newest = lobby.items.at(-1);
  if (newest?.id === before.newest && (!newest || lobby.host === before.host)) return;
  const host = /** @type {Member} */ (lobby.members.find((m) => m.id === lobby.host));
  const { id = null, name = null, track = null, laps = null } = newest ?? {};
  const { layers = "", surfaces = "" } = newest ?? {};
  say(out, host.key, { type: "suggestion", id, name, track, layers, surfaces, laps });
}

/** Take a member from behind every item: one with nobody behind it goes. @param {Lobby} lobby @param {string} id */
function unback(lobby, id) {
  for (const item of lobby.items) item.backers = item.backers.filter((b) => b !== id);
  lobby.items = lobby.items.filter((item) => item.backers.length > 0);
}

/** Close a lobby and ban its code for a while. @param {State} state @param {Lobby} lobby @param {number} now @param {Out} out @param {string | null} reason */
function close(state, lobby, now, out, reason) {
  if (reason) for (const member of lobby.members) say(out, member.key, { type: "closed", reason });
  delete state.lobbies[lobby.code];
  state.banned[lobby.code] = now + BAN;
  out.closed.push(lobby.code);
}

/** Back to the room: nobody ready, nothing running. @param {Lobby} lobby */
function toRoom(lobby) {
  lobby.phase = "room";
  lobby.at = null;
  lobby.firstFinish = null;
  lobby.racers = [];
  lobby.finishes = 0;
  for (const member of lobby.members) {
    member.ready = false;
    member.finished = null;
  }
}

/** End the race: the results to everyone left, then the room. @param {Lobby} lobby @param {number} now @param {Out} out */
function endRace(lobby, now, out) {
  const done = lobby.racers
    .filter((r) => r.steps !== null)
    .sort(
      (a, b) =>
        /** @type {number} */ (a.steps) - /** @type {number} */ (b.steps) ||
        /** @type {number} */ (a.order) - /** @type {number} */ (b.order),
    );
  const rest = lobby.racers.filter((r) => r.steps === null);
  const results = [...done, ...rest].map(({ id, name, steps }) => ({ id, name, steps }));
  for (const member of lobby.members) say(out, member.key, { type: "results", results });
  score(lobby);
  toRoom(lobby);
  lobby.active = now;
  tellAll(out, lobby);
}

/** Has everyone still in the race finished? @param {Lobby} lobby */
const allFinished = (lobby) => racing(lobby).every((m) => m.finished !== null);

/**
 * The host is a racer whenever the room has one (issue 564). With none, it is the screen: a member
 * who spectated while host, such as a TV. Answers false when there is neither.
 * @param {Lobby} lobby
 */
function pickHost(lobby) {
  const host = lobby.members.find((m) => m.id === lobby.host);
  const next = racing(lobby)[0] ?? lobby.members.find((m) => m.screen);
  if (!next) return false;
  if (host && (!host.spectating || next === host)) return true;
  lobby.host = next.id;
  // The tracks held were the old host's.
  lobby.legs = [];
  // The host is behind no suggestion.
  unback(lobby, next.id);
  return true;
}

/** Take a member out (left or silent) and settle what that changes. @param {State} state @param {Lobby} lobby @param {Member} member @param {number} now @param {Out} out */
function remove(state, lobby, member, now, out) {
  const before = suggested(lobby);
  lobby.members = lobby.members.filter((m) => m !== member);
  if (lobby.members.length === 0) {
    close(state, lobby, now, out, null);
    return;
  }
  // Spectators cannot keep a lobby open (spec 15-08), but a screen does (issue 564).
  if (!pickHost(lobby)) {
    close(state, lobby, now, out, "empty");
    return;
  }
  const drivers = racing(lobby);
  // Nobody who left is behind a suggestion.
  unback(lobby, member.id);
  tellSuggestions(out, lobby, before);
  if (lobby.phase === "room") settle(lobby);
  if (lobby.phase === "countdown" && drivers.length < 2) {
    toRoom(lobby);
    // A first countdown that is dropped has started nothing.
    const t = running(lobby);
    if (t && t.race === 0) t.standings = [];
    settle(lobby);
    tellAll(out, lobby);
  } else if (lobby.phase === "race" && allFinished(lobby)) {
    endRace(lobby, now, out);
  } else {
    tellAll(out, lobby);
  }
}

/**
 * @typedef {{ tracks: number, surfaces: number, tournaments: number }} Reads what a game's `hello` said it reads
 * @param {State} state @param {string} from @param {any} m @param {number} now
 * @param {() => number} random @param {Reads} reads @param {Out} out
 */
function create(state, from, m, now, random, { tracks, surfaces, tournaments }, out) {
  if (locate(state, from)) return say(out, from, { type: "refused", reason: "ignored" });
  const read = readTrack(out, m.track, m.laps, m.mode, m.layers, m.surfaces);
  if (typeof read === "string") return say(out, from, { type: "refused", reason: read });
  if (!readsCode(tracks, read.track) || surfaces < itemsLevel(read)) {
    return say(out, from, { type: "refused", reason: "bad_track" });
  }
  if (Object.keys(state.lobbies).length >= MAX_LOBBIES) {
    return say(out, from, { type: "refused", reason: "busy" });
  }
  let code = "";
  for (let i = 0; i < TRIES && !code; i++) {
    const tried = draw(random, CODE_LETTERS, 4);
    if (!(tried in state.lobbies) && !((state.banned[tried] ?? 0) > now)) code = tried;
  }
  if (!code) return say(out, from, { type: "refused", reason: "busy" });
  const id = memberId(random, []);
  /** @type {Lobby} */
  const lobby = {
    code,
    ...read,
    collision: false,
    hits: "normal",
    skid: "none",
    phase: "room",
    host: id,
    members: [
      {
        id,
        key: from,
        name: cleanName(m.name) || stranger(false),
        nameless: !cleanName(m.name),
        look: freeLook(m.look, []),
        ready: false,
        seen: now,
        finished: null,
        rate: [],
        suggestedAt: null,
        spectating: false,
        screen: false,
        tracks,
        surfaces,
        tournaments,
      },
    ],
    created: now,
    active: now,
    at: null,
    firstFinish: null,
    racers: [],
    finishes: 0,
    items: [],
    suggestions: 0,
    legs: [],
    tournament: null,
  };
  state.lobbies[code] = lobby;
  tellAll(out, lobby);
}

/**
 * @param {State} state @param {string} from @param {any} m @param {number} now
 * @param {() => number} random @param {Reads} reads @param {Out} out
 */
function join(state, from, m, now, random, { tracks, surfaces, tournaments }, out) {
  if (locate(state, from)) return say(out, from, { type: "refused", reason: "ignored" });
  const lobby = typeof m.code === "string" ? state.lobbies[m.code] : undefined;
  if (!lobby) return say(out, from, { type: "refused", reason: "none" });
  // An old game would be sent a code it cannot read: it is told to update, whatever else.
  const held = [lobby, ...lobby.items, ...(lobby.tournament?.legs ?? [])];
  if (
    (lobby.tournament && tournaments < 1) ||
    held.some((h) => !readsCode(tracks, h.track)) ||
    held.some((h) => surfaces < itemsLevel(h))
  ) {
    return void out.outdated.push(from);
  }
  if (lobby.phase !== "room" || (m.spectate !== true && started(lobby))) {
    return say(out, from, { type: "refused", reason: "started" });
  }
  if (lobby.members.length >= MAX_MEMBERS)
    return say(out, from, { type: "refused", reason: "full" });
  const id = memberId(
    random,
    lobby.members.map((x) => x.id),
  );
  const before = suggested(lobby);
  lobby.members.push({
    id,
    key: from,
    name: cleanName(m.name) || stranger(m.spectate === true),
    nameless: !cleanName(m.name),
    look: freeLook(m.look, lobby.members),
    ready: false,
    seen: now,
    finished: null,
    rate: [],
    suggestedAt: null,
    spectating: m.spectate === true,
    screen: false,
    tracks,
    surfaces,
    tournaments,
  });
  pickHost(lobby);
  tellAll(out, lobby);
  tellSuggestions(out, lobby, before);
}

/** @param {Lobby} lobby @param {Member} member @param {any} m @param {number} now @param {Out} out */
function setReady(lobby, member, m, now, out) {
  if (lobby.phase !== "room" || typeof m.ready !== "boolean" || member.ready === m.ready) return;
  if (member.spectating) return;
  member.ready = m.ready;
  lobby.active = now;
  tellAll(out, lobby);
}

/**
 * Watch, or race again (spec 15-08). A host who watches hands the room to a racer (issue 564). It
 * does not count as activity, so it never keeps an idle room open.
 * @param {Lobby} lobby @param {Member} member @param {any} m @param {Out} out
 */
function setSpectating(lobby, member, m, out) {
  if (lobby.phase !== "room" || started(lobby)) return;
  if (typeof m.on !== "boolean" || member.spectating === m.on) return;
  const before = suggested(lobby);
  member.screen = m.on && lobby.host === member.id;
  member.spectating = m.on;
  if (member.nameless) member.name = stranger(m.on);
  if (m.on) member.ready = false;
  pickHost(lobby);
  tellSuggestions(out, lobby, before);
  tellAll(out, lobby);
}

/** @param {Lobby} lobby @param {Member} member @param {any} m @param {number} now @param {Out} out */
function setTrack(lobby, member, m, now, out) {
  if (lobby.phase !== "room" || lobby.host !== member.id || running(lobby)) return;
  const read = readTrack(out, m.track, m.laps, "laps", m.layers, m.surfaces);
  if (typeof read === "string") return;
  if (!allRead(lobby, read)) {
    return say(out, member.key, { type: "refused", reason: "bad_track" });
  }
  Object.assign(lobby, read);
  // The final standings of a tournament stay until the next pick.
  lobby.tournament = null;
  for (const other of lobby.members) other.ready = false;
  lobby.active = now;
  tellAll(out, lobby);
}

/** Is `value` one of the names in `choices`? @param {object} choices @param {unknown} value */
const listed = (choices, value) => typeof value === "string" && Object.hasOwn(choices, value);

/**
 * The host's collision, Hits or Skid choice for the room (spec 23-03). A change clears ready,
 * as a new map does.
 * @param {Lobby} lobby @param {Member} member @param {any} m @param {number} now @param {Out} out
 */
function setContact(lobby, member, m, now, out) {
  if (lobby.phase !== "room" || lobby.host !== member.id) return;
  if (m.type === "collision" && typeof m.on === "boolean" && m.on !== lobby.collision) {
    lobby.collision = m.on;
  } else if (m.type === "hits" && listed(HIT_STRENGTHS, m.hits) && m.hits !== lobby.hits) {
    lobby.hits = m.hits;
  } else if (m.type === "skid" && listed(SKID_STEPS, m.skid) && m.skid !== lobby.skid) {
    lobby.skid = m.skid;
  } else return;
  for (const other of lobby.members) other.ready = false;
  lobby.active = now;
  tellAll(out, lobby);
}

/**
 * The host holds the track of one race of a tournament to come (spec 31-03).
 * @param {Lobby} lobby @param {Member} member @param {any} m @param {Out} out
 */
function setLeg(lobby, member, m, out) {
  if (lobby.phase !== "room" || lobby.host !== member.id || !whole(m.i, 0, 7)) return;
  const read = readTrack(out, m.track, 1, "laps", m.layers, m.surfaces);
  if (typeof read === "string" || !allRead(lobby, read)) {
    lobby.legs[m.i] = null;
    return say(out, member.key, { type: "refused", reason: "bad_track" });
  }
  const { track, layers, surfaces, cols, rows } = read;
  lobby.legs[m.i] = { track, layers, surfaces, cols, rows };
}

/**
 * The host sets a tournament from the held tracks, or with `races` 0 ends one (spec 31-03).
 * @param {Lobby} lobby @param {Member} member @param {any} m @param {number} now @param {Out} out
 */
function setTournament(lobby, member, m, now, out) {
  if (lobby.phase !== "room" || lobby.host !== member.id) return;
  const held = lobby.legs;
  lobby.legs = [];
  if (m.races === 0) {
    if (!lobby.tournament) return;
    lobby.tournament = null;
    lobby.active = now;
    return tellAll(out, lobby);
  }
  const order = GRID_ORDERS.find((o) => o === m.order);
  if (!RACE_COUNTS.includes(m.races) || !whole(m.laps, 1, MAX_LAPS) || !order) return;
  const legs = [];
  for (let i = 0; i < m.races; i++) {
    const leg = held[i];
    if (!leg) return;
    // Someone who cannot read it may have joined since.
    if (!allRead(lobby, leg)) {
      return say(out, member.key, { type: "refused", reason: "bad_track" });
    }
    legs.push(leg);
  }
  if (lobby.members.some((x) => x.tournaments < 1)) {
    return say(out, member.key, { type: "refused", reason: "old_game" });
  }
  const before = suggested(lobby);
  lobby.items = [];
  const t = {
    races: m.races,
    laps: m.laps,
    order,
    legs,
    race: 0,
    done: false,
    standings: [],
    names: {},
  };
  lobby.tournament = t;
  takeLeg(lobby, t);
  for (const other of lobby.members) other.ready = false;
  lobby.active = now;
  tellSuggestions(out, lobby, before);
  tellAll(out, lobby);
}

/** The list in a drawn order (Fisher-Yates), the list itself untouched.
 * @template T @param {readonly T[]} list @param {() => number} random */
function shuffled(list, random) {
  const next = [...list];
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

/** May this member suggest or back now? @param {Lobby} lobby @param {Member} member @param {number} now */
const maySuggest = (lobby, member, now) =>
  lobby.phase === "room" &&
  !running(lobby) &&
  lobby.host !== member.id &&
  (member.suggestedAt === null || now - member.suggestedAt >= SUGGEST_EVERY);

/** Put a member behind this item, and so behind no other. @param {Lobby} lobby @param {Member} member @param {Suggestion} item @param {number} now @param {Out} out */
function moveTo(lobby, member, item, now, out) {
  const before = suggested(lobby);
  member.suggestedAt = now;
  if (!item.backers.includes(member.id)) {
    unback(lobby, member.id);
    item.backers.push(member.id);
    if (!lobby.items.includes(item)) lobby.items.push(item);
  }
  say(out, member.key, { type: "suggested", result: "pending" });
  tellSuggestions(out, lobby, before);
}

/** @param {Lobby} lobby @param {Member} member @param {any} m @param {number} now @param {Out} out */
function suggest(lobby, member, m, now, out) {
  if (!maySuggest(lobby, member, now)) return;
  const read = readTrack(out, m.track, m.laps, "laps", m.layers, m.surfaces);
  if (typeof read === "string") return;
  const { track, layers, surfaces, laps } = read;
  if (!allRead(lobby, read)) return say(out, member.key, { type: "refused", reason: "bad_track" });
  const item = lobby.items.find(
    (i) => i.track === track && i.surfaces === surfaces && i.laps === laps,
  ) ?? {
    id: ++lobby.suggestions,
    name: member.name,
    track,
    layers,
    surfaces,
    laps,
    backers: [],
  };
  moveTo(lobby, member, item, now, out);
}

/** @param {Lobby} lobby @param {Member} member @param {any} m @param {number} now @param {Out} out */
function back(lobby, member, m, now, out) {
  if (!maySuggest(lobby, member, now)) return;
  const item = lobby.items.find((i) => i.id === m.id);
  if (item && !item.backers.includes(member.id)) moveTo(lobby, member, item, now, out);
}

/**
 * The host's yes or no to a pending item, heard by everyone behind it.
 * @param {Lobby} lobby @param {Member} member @param {any} m @param {number} now @param {Out} out
 */
function answerSuggestion(lobby, member, m, now, out) {
  const item = lobby.items.find((i) => i.id === m.id);
  if (lobby.phase !== "room" || lobby.host !== member.id || !item || running(lobby)) return;
  const accepted = m.type === "accept";
  const result = accepted ? "accepted" : "declined";
  for (const other of lobby.members)
    if (item.backers.includes(other.id)) say(out, other.key, { type: "suggested", result });
  const before = suggested(lobby);
  lobby.items = lobby.items.filter((i) => i !== item);
  tellSuggestions(out, lobby, before);
  if (accepted) setTrack(lobby, member, item, now, out);
}

/** @param {Lobby} lobby @param {Member} member @param {number} now @param {() => number} random @param {Out} out */
function start(lobby, member, now, random, out) {
  const refuse = (/** @type {string} */ reason) =>
    say(out, member.key, { type: "refused", reason });
  if (lobby.phase !== "room") return refuse("ignored");
  if (lobby.host !== member.id) return refuse("not_host");
  const drivers = racing(lobby);
  if (drivers.length < 2) return refuse("alone");
  if (drivers.some((m) => m.id !== lobby.host && !m.ready)) return refuse("not_ready");
  lobby.phase = "countdown";
  lobby.at = now + START_DELAY;
  lobby.active = now;
  lobby.racers = drivers.map(({ id, name }) => ({ id, name, steps: null, order: null }));
  if (lobby.tournament?.done) lobby.tournament = null;
  const t = running(lobby);
  if (t && t.race === 0) {
    t.standings = newStandings(drivers.map((d) => d.id));
    t.names = Object.fromEntries(drivers.map((d) => [d.id, d.name]));
  }
  const before = suggested(lobby);
  lobby.items = [];
  tellSuggestions(out, lobby, before);
  tellAll(out, lobby);
  // The start grid, the first at the front, drawn afresh each race; a tournament has its own.
  const ids = drivers.map((m) => m.id);
  const members = t
    ? gridFor(
        t.standings.filter((s) => ids.includes(s.id)),
        t.order,
        random,
      )
    : shuffled(ids, random);
  for (const to of lobby.members) say(out, to.key, { type: "start", at: lobby.at, members });
}

/** @param {Lobby} lobby @param {Member} member @param {any} m @param {number} now @param {Out} out */
function position(lobby, member, m, now, out) {
  if (lobby.phase === "room" || member.spectating || member.finished !== null) return;
  if (JSON.stringify(m).length > POSITION_BYTES) return;
  const { x, y, h, f, n } = m;
  // The brake (spec 29-01) and being in the air (spec 32-03) are passed on as 1 or not at all.
  const flags = { ...(m.b === 1 && { b: 1 }), ...(m.a === 1 && { a: 1 }) };
  const inside =
    whole(x, -MARGIN, lobby.cols * 100 + MARGIN) &&
    whole(y, -MARGIN, lobby.rows * 100 + MARGIN) &&
    whole(h, 0, 999) &&
    whole(f, 0, 300) &&
    whole(n, 0, MAX_STEPS);
  if (!inside) return;
  member.rate = member.rate.filter((t) => t > now - SECOND);
  if (member.rate.length >= POSITIONS_A_SECOND) return;
  member.rate.push(now);
  for (const other of lobby.members) {
    if (other !== member)
      say(out, other.key, { type: "pos", id: member.id, x, y, h, f, n, ...flags });
  }
}

/** @param {Lobby} lobby @param {Member} member @param {any} m @param {number} now @param {Out} out */
function finish(lobby, member, m, now, out) {
  if (lobby.phase !== "race" || member.spectating || member.finished !== null) return;
  if (!whole(m.steps, 0, MAX_STEPS)) return;
  member.finished = m.steps;
  const racer = /** @type {Racer} */ (lobby.racers.find((r) => r.id === member.id));
  racer.steps = m.steps;
  racer.order = lobby.finishes++;
  lobby.firstFinish ??= now;
  lobby.active = now;
  for (const to of lobby.members)
    say(out, to.key, { type: "finished", id: member.id, steps: m.steps });
  if (allFinished(lobby)) endRace(lobby, now, out);
}

/**
 * One message from one sender. `from` is an opaque connection key made by the server: a socket
 * has no member ID before its first `create` or `join`, and an ID inside a message is never
 * trusted. Anything wrong or out of order changes nothing, and only a `create`, `join` or
 * `start` that is ignored is answered.
 * @param {State} state
 * @param {string} from
 * @param {unknown} message
 * @param {number} now
 * @param {() => number} random a number in [0, 1) each call
 * @param {number} [tracks] the track codes the sender's game reads, from its `hello` (spec 25-03);
 *   kept on the member at `create` and `join`
 * @param {number} [surfaces] whether it reads surfaces (spec 27-08), kept the same way
 * @param {number} [tournaments] whether it reads tournaments (spec 31-03), kept the same way
 * @param {typeof TRACKS} [builtIns] the built-in tracks
 * @returns {Out} `outdated` holds the senders to be told to update and closed
 */
export function handle(
  state,
  from,
  message,
  now,
  random,
  tracks = 0,
  surfaces = 0,
  tournaments = 0,
  builtIns = TRACKS,
) {
  /** @type {any} */
  const m = message;
  const readable = (() => {
    try {
      return (
        m !== null &&
        typeof m === "object" &&
        typeof m.type === "string" &&
        JSON.stringify(m).length <= FRAME_BYTES
      );
    } catch {
      return false;
    }
  })();
  if (!readable) return { state, replies: [], closed: [], outdated: [] };
  const next = structuredClone(state);
  /** @type {Out} */
  const out = { state: next, replies: [], closed: [], outdated: [], builtIns };
  const found = locate(next, from);
  if (found) found.member.seen = now;
  const reads = { tracks, surfaces, tournaments };
  if (m.type === "create") create(next, from, m, now, random, reads, out);
  else if (m.type === "join") join(next, from, m, now, random, reads, out);
  else if (!found) {
    if (m.type === "start") say(out, from, { type: "refused", reason: "ignored" });
  } else {
    const { lobby, member } = found;
    if (m.type === "ready") setReady(lobby, member, m, now, out);
    else if (m.type === "spectate") setSpectating(lobby, member, m, out);
    else if (m.type === "track") setTrack(lobby, member, m, now, out);
    else if (m.type === "collision" || m.type === "hits" || m.type === "skid")
      setContact(lobby, member, m, now, out);
    else if (m.type === "start") start(lobby, member, now, random, out);
    else if (m.type === "leg") setLeg(lobby, member, m, out);
    else if (m.type === "tournament") setTournament(lobby, member, m, now, out);
    else if (m.type === "suggest") suggest(lobby, member, m, now, out);
    else if (m.type === "back") back(lobby, member, m, now, out);
    else if (m.type === "accept" || m.type === "decline")
      answerSuggestion(lobby, member, m, now, out);
    else if (m.type === "pos") position(lobby, member, m, now, out);
    else if (m.type === "finish") finish(lobby, member, m, now, out);
    else if (m.type === "leave") remove(next, lobby, member, now, out);
  }
  return out;
}

/**
 * Time passes: silent members go, the countdown turns into the race, a race that is waited on
 * long enough ends, and rooms and lobbies that are idle or old close. Old banned codes go.
 * @param {State} state
 * @param {number} now
 * @returns {Out}
 */
export function tick(state, now) {
  const next = structuredClone(state);
  /** @type {Out} */
  const out = { state: next, replies: [], closed: [], outdated: [] };
  for (const lobby of Object.values(next.lobbies)) {
    for (const member of [...lobby.members]) {
      const patience = member.spectating ? SPECTATOR_SILENCE : SILENCE;
      if (now - member.seen >= patience && next.lobbies[lobby.code])
        remove(next, lobby, member, now, out);
    }
    if (!next.lobbies[lobby.code]) continue;
    if (lobby.phase === "countdown" && now >= /** @type {number} */ (lobby.at))
      lobby.phase = "race";
    if (
      lobby.phase === "race" &&
      (now >= /** @type {number} */ (lobby.at) + RACE_CAP ||
        (lobby.firstFinish !== null && now >= lobby.firstFinish + FINISH_WAIT))
    ) {
      endRace(lobby, now, out);
    }
    if (now - lobby.created >= LIFE) close(next, lobby, now, out, "expired");
    else if (lobby.phase === "room" && now - lobby.active >= ROOM_IDLE)
      close(next, lobby, now, out, "idle");
  }
  for (const [code, until] of Object.entries(next.banned))
    if (until <= now) delete next.banned[code];
  return out;
}

/**
 * Record that a connection is alive: any message, and the server's pong.
 * @param {State} state @param {string} from @param {number} now @returns {State}
 */
export function seen(state, from, now) {
  const next = structuredClone(state);
  const found = locate(next, from);
  if (found) found.member.seen = now;
  return next;
}

/**
 * The clock offset (`server - local`, in whole milliseconds) from time samples: the middle of the
 * sample with the shortest round trip, a tie taking the earlier. Replies that are negative, over
 * 2 seconds or not whole numbers are ignored; with none usable it answers null, and the phone
 * asks again, never starting a race on a guess.
 * @param {Sample[]} samples
 * @returns {number | null}
 */
export function offsetFrom(samples) {
  if (!Array.isArray(samples)) return null;
  /** @type {{ trip: number, offset: number } | null} */
  let best = null;
  for (const s of samples) {
    if (
      !s ||
      !Number.isFinite(s.sent) ||
      !Number.isFinite(s.server) ||
      !Number.isFinite(s.received)
    )
      continue;
    const trip = s.received - s.sent;
    if (trip < 0 || trip > MAX_ROUND_TRIP) continue;
    if (!best || trip < best.trip)
      best = { trip, offset: Math.round(s.server - (s.sent + s.received) / 2) };
  }
  return best ? best.offset : null;
}

/** The server's time on the phone's own clock. @param {number} serverMs @param {number} offset */
export const toLocal = (serverMs, offset) => serverMs - offset;
