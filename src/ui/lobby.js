// The lobby screens (spec 14-03): Multiplayer (Create or Join), the code to join with, the room and
// the notice that ends a lobby. Page elements over the menu, one card with four views. The socket
// is `src/live.js`; this file opens it when Multiplayer is tapped and closes it when the player
// leaves. Names come from other players and are only ever set as text.
import { readCode } from "../game/code.js";
import { CODE_LETTERS } from "../game/lobby.js";
import { onTap, press } from "../input/tap.js";
import { connect, getClient, hooks } from "../live.js";
import { ask } from "./dialog.js";
import { createMapWindow, lapsText } from "./lobby-map.js";

/** @param {string} id */
const byId = (id) => /** @type {HTMLElement} */ (document.getElementById(id));

const UNAVAILABLE = "Not available right now";
const BUSY = "The server is busy";
/** A socket that is not ready after this long is given up on: some browsers never report a refused connection. */
const CONNECT_WAIT = 8000;

/** What a refusal says in the view the player is in; an empty line says nothing. */
/** @type {Record<string, string>} */
const REFUSED = {
  none: "No lobby with that code",
  full: "Lobby is full",
  started: "Race already started",
  busy: BUSY,
  limit: BUSY,
  ignored: "",
  not_ready: "",
  alone: "",
  not_host: "",
};

/** What a socket that closed says. @param {number} code */
export const lostLine = (code) =>
  code === 4000
    ? "Update the game"
    : code === 4003 || code === 4004
      ? BUSY
      : code === 4001 || code === 4002
        ? UNAVAILABLE
        : "Connection lost";

/**
 * @typedef {import("../live.js").Message} Message
 * @typedef {{ key: string, name: string, code: string | null, valid: boolean, mode: string }} Pick
 * @param {{
 *   url: () => string,
 *   name: () => string,
 *   current: () => Pick,
 *   tracks: () => Pick[],
 *   laps: () => number,
 *   show: () => void,
 *   hide: () => void,
 *   look: () => import("../game/cars.js").Look,
 *   say: (text: string) => void,
 *   uncover: () => void,
 *   arm: () => void,
 *   guarded: () => boolean,
 *   settled: () => void,
 * }} options `settled` is called when a connection is given up, `uncover` closes what the player opened over the room, `arm` starts the tap guard,
 *   `current` is the menu's track, `tracks` the lap tracks that can be raced, `show` and
 *   `hide` put the screen over the menu and take it away, `say` writes the menu's own line
 */
export function createLobbyScreen(options) {
  const { url, name, look, current, tracks, laps, show, hide, say } = options;
  const { uncover, arm, guarded, settled } = options;
  const root = byId("lobby");
  const code = /** @type {HTMLInputElement} */ (byId("lobby-code"));
  const button = (/** @type {string} */ id) => /** @type {HTMLButtonElement} */ (byId(id));
  const enter = button("multiplayer");
  const create = button("lobby-create");
  const joinGo = button("lobby-join-go");
  const ready = button("lobby-ready");
  const start = button("lobby-start");
  const spectate = button("lobby-spectate");
  const watch = /** @type {HTMLInputElement} */ (byId("lobby-watch"));
  const members = byId("lobby-members");
  /** @type {ReturnType<typeof connect> | null} */
  let client = null;
  /** @type {Message | null} */
  let last = null;
  /** A request is waiting for its answer, so a second tap sends nothing. */
  let waiting = false;
  /** The screen is up (over the menu). */
  let shown = false;
  let starting = false;
  /** The race has the socket: these screens stay quiet until `showRoom` brings the room back. */
  let handed = false;

  const map = createMapWindow({
    tracks,
    set: (track, count) => !starting && client?.setTrack(track, count),
    suggest: (track, count) => !starting && client?.suggest(track, count),
    answer: (id, yes) => !starting && client?.[yes ? "accept" : "decline"](id),
  });

  /** @param {"entry" | "join" | "room" | "notice"} v */
  const view = (v) => {
    root.dataset.view = v;
    // An update must not take the focus while another screen covers the room.
    const covered = shown && document.body.dataset.dialog !== "lobby";
    if (!covered && document.activeElement instanceof HTMLElement) document.activeElement.blur();
  };
  /** @param {string} id @param {string} text */
  const line = (id, text) => (byId(id).textContent = text);
  /** The line of the view the player is in. @param {string} text */
  const say_ = (text) =>
    line(
      root.dataset.view === "join"
        ? "lobby-join-line"
        : root.dataset.view === "room"
          ? "lobby-line"
          : "lobby-entry-line",
      text,
    );
  const busy = (/** @type {boolean} */ on) => {
    waiting = on;
    create.disabled = on;
    joinGo.disabled = on || code.value.length !== 4;
    ready.disabled = on || ready.dataset.unreadable === "true";
  };
  const open = () => {
    if (!shown) show();
    shown = true;
  };
  /** Leave the screen: the socket ends and the menu is back. */
  const close = () => {
    map.reset();
    client?.close();
    client = null;
    last = null;
    starting = false;
    waiting = false;
    handed = false;
    if (shown) hide();
    shown = false;
    enter.disabled = false;
  };
  /** @param {string} text */
  const notice = (text) => {
    if (!shown) return;
    uncover();
    map.reset();
    byId("lobby-notice-text").textContent = text;
    view("notice");
  };

  /** The track's name from the menu's list, else a stranger's track. @param {string} track */
  const trackName = (track) => tracks().find((t) => t.code === track)?.name ?? "Shared track";

  /** @param {Message} state */
  function room(state) {
    last = state;
    starting = state.phase !== "room";
    const list = /** @type {any[]} */ (state.members);
    const me = list.find((m) => m.id === state.you);
    const host = me?.id === state.host;
    const readable = readCode(/** @type {string} */ (state.track)).ok;
    byId("lobby-code-big").textContent = /** @type {string} */ (state.code);
    const lapCount = /** @type {number} */ (state.laps);
    const [name_, count] = byId("lobby-track").children;
    name_.textContent = trackName(/** @type {string} */ (state.track));
    count.textContent = ` · ${lapsText(lapCount)}`;
    byId("lobby-map").dataset.label = `Map: ${name_.textContent}${count.textContent}`;
    /** @type {HTMLButtonElement} */ (byId("lobby-map")).disabled = starting;
    if (starting) map.close();
    map.update({ track: /** @type {string} */ (state.track), laps: lapCount, host });
    members.replaceChildren(
      ...list.map((m) => {
        const li = document.createElement("li");
        li.dataset.ready = String(m.ready && !m.spectating);
        const who = document.createElement("span");
        who.className = "name";
        who.textContent = m.name;
        li.append(who);
        if (m.id === state.host) {
          const mark = document.createElement("span");
          mark.className = "mark";
          mark.textContent = "Host";
          li.append(mark);
        }
        const mood = document.createElement("span");
        mood.className = "state";
        mood.textContent = m.spectating ? "Spectating" : m.ready ? "Ready" : "Not ready";
        li.append(mood);
        return li;
      }),
    );
    // The host waits on racers only.
    const racers = list.filter((m) => !m.spectating);
    const waitingOn = racers.filter((m) => m.id !== state.host && !m.ready).map((m) => m.name);
    spectate.hidden = host;
    spectate.textContent = me?.spectating ? "Race" : "Spectate";
    spectate.dataset.on = String(!me?.spectating);
    spectate.disabled = starting;
    ready.hidden = host || Boolean(me?.spectating);
    start.hidden = !host;
    ready.setAttribute("aria-pressed", String(Boolean(me?.ready)));
    ready.dataset.unreadable = String(!readable);
    const canStart = host && racers.length >= 2 && waitingOn.length === 0 && !starting;
    start.disabled = !canStart;
    waiting = false;
    busy(false);
    ready.disabled = !readable || starting;
    start.disabled = !canStart;
    byId("lobby-line").textContent = starting
      ? "Starting..."
      : !readable
        ? "Update the game to race this"
        : host && list.length < 2
          ? "Waiting for someone to join"
          : host && racers.length < 2
            ? "Waiting for someone to race"
            : host && waitingOn.length
              ? `Waiting for ${waitingOn.join(", ")}`
              : "";
    view("room");
    open();
  }

  /** @param {Message} message */
  function refused(message) {
    waiting = false;
    busy(false);
    const text = REFUSED[/** @type {string} */ (message.reason)] ?? UNAVAILABLE;
    if (root.dataset.view === "room" && !text) return;
    say_(text);
  }

  /** Tap Multiplayer: open the socket, and show the screen once the handshake is done. */
  function tapEnter() {
    if (client || enter.disabled) return;
    enter.disabled = true;
    say("");
    const mine = connect(url());
    client = mine;
    const mineNow = () => client === mine && !handed;
    const giveUp = setTimeout(() => {
      if (!mineNow() || shown) return;
      mine.close();
      client = null;
      enter.disabled = false;
      say(UNAVAILABLE);
      settled();
    }, CONNECT_WAIT);
    mine.on("ready", () => {
      clearTimeout(giveUp);
      if (!mineNow()) return;
      line("lobby-entry-line", "");
      line("lobby-join-line", "");
      code.value = "";
      busy(false);
      view("entry");
      open();
    });
    mine.on("state", (/** @type {Message} */ state) => mineNow() && room(state));
    // Kept also while the race has the screen: a guest may suggest while the host reads the results.
    mine.on("suggestion", (/** @type {Message} */ m) => client === mine && map.suggestion(m));
    mine.on("suggested", (/** @type {Message} */ m) => client === mine && map.suggested(m));
    mine.on("start", (/** @type {Message} */ message) => {
      if (!mineNow()) return;
      starting = true;
      uncover();
      map.reset();
      button("lobby-map").disabled = true;
      byId("lobby-line").textContent = "Starting...";
      ready.disabled = true;
      start.disabled = true;
      if (hooks.onStart) {
        // The race takes the socket: the screen goes, the socket stays.
        handed = true;
        hide();
        shown = false;
        hooks.onStart(message, last);
      }
    });
    mine.on("refused", (/** @type {Message} */ message) => mineNow() && refused(message));
    mine.on("closed", () => mineNow() && notice("The lobby closed"));
    mine.on("lost", (/** @type {number} */ closeCode) => {
      clearTimeout(giveUp);
      if (client !== mine) return;
      client = null;
      if (handed) return;
      if (!shown) {
        enter.disabled = false;
        say(lostLine(closeCode) === "Connection lost" ? UNAVAILABLE : lostLine(closeCode));
        settled();
      } else if (root.dataset.view !== "notice") notice(lostLine(closeCode));
      enter.disabled = false;
    });
  }

  onTap(enter, tapEnter);
  onTap(create, () => {
    if (waiting || !client) return;
    const pick = current();
    if (!pick.valid || !pick.code || pick.mode !== "laps") return say_("Pick a lap track");
    busy(true);
    client.create(name(), pick.code, laps(), look());
  });
  onTap(button("lobby-join"), () => {
    line("lobby-join-line", "");
    watch.checked = false;
    view("join");
  });
  onTap(button("lobby-entry-back"), close);
  onTap(button("lobby-join-back"), () => {
    line("lobby-entry-line", "");
    view("entry");
  });
  code.addEventListener("input", () => {
    const letters = [...code.value.toUpperCase()].filter((c) => CODE_LETTERS.includes(c));
    code.value = letters.slice(0, 4).join("");
    joinGo.disabled = waiting || code.value.length !== 4;
  });
  code.addEventListener("keydown", (event) => {
    if (event.key === "Enter") press(joinGo);
  });
  onTap(joinGo, () => {
    if (waiting || !client || code.value.length !== 4) return;
    line("lobby-join-line", "");
    busy(true);
    client.join(code.value, name(), look(), watch.checked);
  });
  onTap(ready, () => {
    if (waiting || !client || !last || starting) return;
    const me = /** @type {any[]} */ (last.members).find((m) => m.id === last?.you);
    waiting = true;
    ready.disabled = true;
    client.ready(!me?.ready);
  });
  onTap(start, () => {
    if (!client || starting || start.disabled) return;
    client.start();
  });
  onTap(button("lobby-map"), () => {
    if (!button("lobby-map").disabled) map.open();
  });
  onTap(spectate, () => {
    if (spectate.disabled) return;
    // One message a tap: the next `state` turns the button on again.
    spectate.disabled = true;
    client?.spectate(spectate.dataset.on === "true");
  });
  onTap(button("lobby-leave"), async () => {
    // The room stays behind the question, shut until it is answered (spec 15-07).
    root.dataset.leaving = "";
    root.inert = true;
    arm();
    const left = await ask("Leave the lobby?", "Leave", "Stay", null, guarded);
    delete root.dataset.leaving;
    root.inert = false;
    if (!left) return;
    client?.leave();
    close();
  });
  onTap(button("lobby-notice-menu"), close);
  addEventListener("pagehide", () => client?.close());

  hooks.showRoom = (state) => {
    client ??= getClient();
    if (!client) return;
    handed = false;
    show();
    shown = true;
    room(state);
  };

  return {
    /** Show a panel with a Menu button over everything (the live race's own endings). @param {string} text */
    notice(text) {
      handed = false;
      if (!shown) show();
      shown = true;
      notice(text);
    },
    /** The player left the race and its socket is closed: Multiplayer can be tapped again. */
    release() {
      client = null;
      last = null;
      starting = false;
      waiting = false;
      handed = false;
      enter.disabled = false;
    },
    /** Whether a socket is open or opening for a screen not shown yet. */
    connecting: () => client !== null && !shown && !handed,
    /** The player went elsewhere while connecting: close it, and Multiplayer works again. */
    drop() {
      if (client && !shown && !handed) close();
    },
    /** Whether the lobby screen is over the menu. */
    isOpen: () => shown,
    /** Esc and the browser's Back: the same as the button that goes back from this view. */
    back() {
      if (map.isOpen()) return map.back();
      const v = root.dataset.view;
      press(
        byId(
          v === "join"
            ? "lobby-join-back"
            : v === "room"
              ? "lobby-leave"
              : v === "notice"
                ? "lobby-notice-menu"
                : "lobby-entry-back",
        ),
      );
    },
  };
}
