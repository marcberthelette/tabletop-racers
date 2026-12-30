// The room (spec 19-05): the host's track and its drawing, every player's suggestion, the laps
// stepper and the players panel. It draws what the server last said and nothing else; names come
// from other players and are only ever set as text.
import { readCode } from "../game/code.js";
import { plainCode, readTrackId, surfacesOf } from "../game/layers.js";
import { roomTrack } from "../game/lobby.js";
import { lapsText } from "../game/race-screen.js";
import { serverRows } from "../game/tournament.js";
import { onTap, press } from "../input/tap.js";
import { trackSvg } from "../render/tiles.js";
import { fillStandings } from "./tournament.js";

/** @param {string} id */
const byId = (id) => /** @type {HTMLElement} */ (document.getElementById(id));
/** @param {string} id */
const button = (id) => /** @type {HTMLButtonElement} */ (byId(id));

const MIN_LAPS = 1;
const MAX_LAPS = 5;
/** Taps are ignored this long after a panel opens or closes, and after rows move. */
const SHUT = 300;
/** Suggest and back are off this long after sending: the server takes one every 2 seconds. */
const LOCK = 2100;
const UNREADABLE = "Update the game to race this";
/** @type {Record<string, string>} */
const RESULTS = {
  pending: "Waiting for the host to accept.",
  accepted: "Accepted",
  declined: "Declined",
};

/**
 * @typedef {{ id: number, name: string, track: string, layers?: string, laps: number, count: number, yours: boolean }} Item
 * @typedef {{ track: string, layers: string, laps: number, host: boolean, by: string, starting: boolean,
 *   collision: boolean, hits: string, skid: string, you: string,
 *   tournament?: Tournament | null }} Room
 *   `host` is whether this player is the host, `by` is the host's name; `tournament` is missing
 *   when the server knows none (spec 31-04)
 * @typedef {{ races: number, race: number, done: boolean,
 *   standings: Parameters<typeof serverRows>[0] }} Tournament
 * @param {{
 *   world: () => import("../game/worlds.js").World,
 *   tracks: () => { name: string, code: string | null }[],
 *   set: (track: string, laps: number, layers: string) => void,
 *   contact: (message: { type: "collision", on: boolean } | { type: "hits", hits: string } |
 *     { type: "skid", skid: string }) => void,
 *   suggest: (track: string, laps: number, layers: string) => void,
 *   layersOf: (code: string) => string,
 *   back: (id: number) => void,
 *   answer: (id: number, accept: boolean) => void,
 *   pick: (chosen: { code: string, laps: number, onPick: (code: string) => void }) => void,
 *   guarded: () => boolean,
 * }} options `tracks` are the lap tracks on this phone, `layersOf` their removed waypoints, `pick` opens the track picker
 */
export function createRoom(options) {
  const { world, tracks, set, contact, suggest, layersOf, back, answer, pick, guarded } = options;
  const contacts = byId("room-contact");
  const open = button("lobby-collision");
  const collisions = /** @type {HTMLButtonElement[]} */ ([
    ...document.querySelectorAll("[data-room-collision]"),
  ]);
  const hitters = /** @type {HTMLButtonElement[]} */ ([
    ...document.querySelectorAll("[data-room-hits]"),
  ]);
  const skids = /** @type {HTMLButtonElement[]} */ ([
    ...document.querySelectorAll("[data-room-skid]"),
  ]);
  const players = byId("room-players");
  const stepper = byId("room-stepper");
  const list = byId("room-suggestions");
  const change = button("lobby-change");
  const lapsButton = button("room-laps");
  const go = button("stepper-go");
  /** @type {Room} */
  let room = {
    track: "",
    layers: "",
    laps: MIN_LAPS,
    host: false,
    by: "",
    starting: false,
    collision: false,
    hits: "normal",
    skid: "none",
    you: "",
  };
  const offer = button("lobby-tournament");
  const end = button("lobby-end");
  /** A tournament set and not over: the room follows it. */
  const running = () => Boolean(room.tournament && !room.tournament.done);
  /** @type {Item[]} */
  let items = [];
  /** What the server last said of this player's own suggestion, a key of `RESULTS`. */
  let result = "";
  /** What the stepper holds; `followsRoom` keeps it on the room's track. */
  let choice = { track: "", layers: "", laps: MIN_LAPS, followsRoom: false, touched: false };
  /** Which rows are shown, in order, and when they last moved. */
  let order = "";
  let armed = 0;
  /** Taps are ignored until then. */
  let shut = 0;
  let lockedUntil = 0;
  let lockTimer = 0;
  /** @type {Set<number>} */
  const answered = new Set();
  /** The drawing shown, so it is made again only when the track changes. */
  let drawn = "";

  const hush = () => (shut = performance.now() + SHUT);
  const quiet = () => guarded() || performance.now() < shut;
  const locked = () => !room.host && performance.now() < lockedUntil;
  const nameOf = (/** @type {string} */ code) =>
    tracks().find((t) => t.code === code)?.name ?? "Shared track";
  const readable = (/** @type {string} */ code, /** @type {string | undefined} */ layers) =>
    roomTrack(plainCode(code), layers, surfacesOf(code)) !== null;
  const drawing = (/** @type {string} */ code) => {
    // Surfaces this game cannot read leave the road clean.
    const surfaced = readTrackId(code);
    const read = surfaced.ok ? surfaced : readCode(plainCode(code));
    // Built from tile types and numbers only.
    return read.ok ? trackSvg(read.track, world()) : "";
  };

  /** Send a suggestion or a backing: the last answer is old, and no other goes for a while. @param {() => void} send */
  const sendAsGuest = (send) => {
    result = "";
    lockedUntil = performance.now() + LOCK;
    clearTimeout(lockTimer);
    lockTimer = window.setTimeout(render, LOCK);
    send();
    render();
  };

  /** @param {string} label @param {boolean} off @param {() => void} action */
  const rowButton = (label, off, action) => {
    const el = document.createElement("button");
    el.type = "button";
    el.textContent = label;
    el.disabled = off;
    onTap(el, () => {
      if (!el.disabled && !quiet() && performance.now() >= armed) action();
    });
    return el;
  };

  /** @param {Item} item @param {boolean} yes */
  const reply = (item, yes) => {
    if (answered.has(item.id)) return;
    answered.add(item.id);
    answer(item.id, yes);
  };

  /** @param {Item} item */
  const row = (item) => {
    const can = readable(item.track, item.layers);
    const li = document.createElement("li");
    const picture = document.createElement("span");
    picture.className = "drawing";
    picture.innerHTML = drawing(item.track);
    const what = document.createElement("span");
    what.className = "what";
    const title = document.createElement("strong");
    title.dir = "auto";
    title.textContent = can ? nameOf(item.track) : "Shared track";
    const from = document.createElement("span");
    from.textContent = `${lapsText(item.laps)} · from ${item.name}`;
    what.append(title, from);
    if (!can) {
      const why = document.createElement("span");
      why.textContent = UNREADABLE;
      what.append(why);
    }
    const count = document.createElement("span");
    count.className = "count";
    count.setAttribute("aria-label", `${item.count} ${item.count === 1 ? "player" : "players"}`);
    count.innerHTML =
      '<svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><use href="#icon-people" /></svg> ';
    count.append(String(item.count));
    const acts = document.createElement("span");
    acts.className = "acts";
    if (room.host) {
      acts.append(
        rowButton("Decline", room.starting, () => reply(item, false)),
        rowButton("Accept", room.starting || !can, () => reply(item, true)),
      );
    } else if (item.yours) {
      const mine = document.createElement("span");
      mine.textContent = "Yours ✓";
      acts.append(mine);
    } else {
      acts.append(
        rowButton("Me too", room.starting || !can || locked(), () =>
          sendAsGuest(() => back(item.id)),
        ),
      );
    }
    li.append(picture, what, count, acts);
    return li;
  };

  const renderStepper = () => {
    if (stepper.hidden) return;
    if (choice.followsRoom) {
      choice.track = room.track;
      choice.layers = room.layers;
      if (!choice.touched) choice.laps = room.laps;
    }
    const can = readable(choice.track, choice.layers);
    byId("stepper-name").textContent = nameOf(choice.track);
    byId("stepper-laps").textContent = lapsText(choice.laps);
    byId("stepper-line").textContent = can ? "" : UNREADABLE;
    button("stepper-fewer").disabled = choice.laps <= MIN_LAPS;
    button("stepper-more").disabled = choice.laps >= MAX_LAPS;
    go.textContent = room.host ? "Set for the room" : "Suggest to host";
    go.disabled = !can || room.starting || locked();
  };

  /** The room's collision, Hits and Skid as everyone sees them; only the host's are on. */
  const renderContact = () => {
    const off = !room.host || room.starting;
    open.textContent = `Collision: ${room.collision ? "On" : "Off"}`;
    for (const [buttons, key, chosen] of /** @type {const} */ ([
      [collisions, "roomCollision", room.collision ? "on" : "off"],
      [hitters, "roomHits", room.hits],
      [skids, "roomSkid", room.skid],
    ])) {
      for (const el of buttons) {
        el.setAttribute("aria-pressed", String(el.dataset[key] === chosen));
        el.disabled = off;
      }
    }
  };

  /** The tournament's part of the room: which race, and the standings (spec 31-04). */
  const renderTournament = () => {
    const t = room.tournament;
    offer.hidden = !room.host || t === undefined || running();
    offer.disabled = room.starting;
    end.hidden = !room.host || !running();
    end.disabled = room.starting;
    byId("room-tour").hidden = !t;
    if (!t) return;
    byId("room-tour-title").textContent = t.done
      ? "Tournament over"
      : `Tournament · Race ${t.race} of ${t.races}`;
    const rows = serverRows(t.standings, room.you);
    const winner = byId("room-tour-winner");
    winner.hidden = !t.done || !rows.length;
    winner.textContent = rows.length ? `Winner: ${rows[0].name}` : "";
    byId("room-tour-empty").hidden = rows.length > 0;
    fillStandings(byId("room-standings"), rows);
  };

  const render = () => {
    renderContact();
    renderTournament();
    byId("room-name").textContent = nameOf(room.track);
    byId("room-by").textContent = `Picked by ${room.by}`;
    lapsButton.textContent = lapsText(room.laps);
    lapsButton.disabled = room.starting || running();
    change.hidden = running();
    change.textContent = room.host ? "Change track" : "Suggest";
    change.disabled = room.starting || locked();
    if (drawn !== room.track) {
      drawn = room.track;
      byId("room-drawing").innerHTML = drawing(room.track);
    }
    byId("room-result").textContent = room.host ? "" : (RESULTS[result] ?? "");
    const next = items.map((i) => i.id).join();
    if (next !== order) {
      order = next;
      armed = performance.now() + SHUT;
    }
    list.replaceChildren(...items.map(row));
    renderStepper();
  };

  /** @param {HTMLElement} panel */
  const show = (panel) => {
    panel.hidden = false;
    byId("lobby-card").inert = true;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    hush();
  };
  /** @returns {boolean} whether a panel was open */
  const hidePanels = () => {
    if (players.hidden && stepper.hidden && contacts.hidden) return false;
    players.hidden = stepper.hidden = contacts.hidden = true;
    byId("lobby-card").inert = false;
    hush();
    return true;
  };

  /** @param {string} track @param {boolean} followsRoom */
  const openStepper = (track, followsRoom) => {
    // A change of laps only keeps the room's waypoints; a track picked sends the phone's.
    const layers = followsRoom ? room.layers : layersOf(track);
    choice = { track, layers, laps: room.laps, followsRoom, touched: false };
    show(stepper);
    renderStepper();
  };

  onTap(change, () => {
    if (change.disabled || quiet()) return;
    pick({ code: room.track, laps: room.laps, onPick: (code) => openStepper(code, false) });
  });
  onTap(open, () => {
    if (!quiet()) show(contacts);
  });
  onTap(button("contact-close"), () => {
    if (!quiet()) hidePanels();
  });
  for (const el of collisions) {
    onTap(el, () => {
      const on = el.dataset.roomCollision === "on";
      if (!el.disabled && !quiet() && on !== room.collision) contact({ type: "collision", on });
    });
  }
  for (const el of hitters) {
    onTap(el, () => {
      const hits = String(el.dataset.roomHits);
      if (!el.disabled && !quiet() && hits !== room.hits) contact({ type: "hits", hits });
    });
  }
  for (const el of skids) {
    onTap(el, () => {
      const skid = String(el.dataset.roomSkid);
      if (!el.disabled && !quiet() && skid !== room.skid) contact({ type: "skid", skid });
    });
  }
  onTap(lapsButton, () => {
    if (!lapsButton.disabled && !quiet()) openStepper(room.track, true);
  });
  for (const [id, step] of /** @type {const} */ ([
    ["stepper-fewer", -1],
    ["stepper-more", 1],
  ])) {
    onTap(button(id), () => {
      choice.laps = Math.min(MAX_LAPS, Math.max(MIN_LAPS, choice.laps + step));
      choice.touched = true;
      renderStepper();
    });
  }
  onTap(button("stepper-cancel"), () => {
    if (!quiet()) hidePanels();
  });
  onTap(go, () => {
    if (go.disabled || quiet()) return;
    const { track, layers, laps } = choice;
    hidePanels();
    // What is set already: setting it again would clear everyone's Ready for nothing.
    if (track === room.track && layers === room.layers && laps === room.laps) return;
    if (room.host) set(track, laps, layers);
    else sendAsGuest(() => suggest(track, laps, layers));
  });
  onTap(button("lobby-players"), () => {
    if (!quiet()) show(players);
  });
  onTap(button("players-close"), () => {
    if (!quiet()) hidePanels();
  });

  return {
    /** The room's state. @param {Room} now */
    update(now) {
      // Becoming host ends this player's own waiting.
      if (now.host) result = "";
      room = now;
      // The server takes no other track now: what was being chosen goes.
      if (running() && !stepper.hidden) hidePanels();
      render();
    },
    /** `suggestions` from the server. @param {Record<string, any>} m */
    suggestions(m) {
      items = Array.isArray(m.items) ? m.items : [];
      render();
    },
    /** `suggested` from the server. @param {Record<string, any>} m */
    suggested(m) {
      result = String(m.result);
      render();
    },
    /** A race started or the lobby is gone: nothing is left for the next time. */
    reset() {
      hidePanels();
      clearTimeout(lockTimer);
      lockedUntil = 0;
      items = [];
      order = "";
      result = "";
      answered.clear();
      list.replaceChildren();
      byId("room-result").textContent = "";
    },
    /** Close the players panel, the stepper and the collision choices. */
    hidePanels,
    /** Taps are ignored for a moment: something over the room has just gone. */
    hush,
    /** Whether a tap on the room's own buttons is to be ignored. */
    quiet,
    /** Whether something over the room has only just gone. */
    hushed: () => performance.now() < shut,
    /** Esc and the browser's Back: a panel closes first. */
    back() {
      if (!stepper.hidden) press(button("stepper-cancel"));
      else if (!players.hidden) press(button("players-close"));
      else if (!contacts.hidden) press(button("contact-close"));
      else return false;
      return true;
    },
  };
}
