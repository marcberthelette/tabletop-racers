// The lobby screens (specs 14-03 and 19-05): Multiplayer (Create or Join), the code to join with,
// the room and the notice that ends a lobby. Full screens over the menu, one with four views. The socket
// is `src/live.js`; this file opens it when Multiplayer is tapped and closes it when the player
// leaves. Names come from other players and are only ever set as text.
import { DEFAULT_LOOK, keptLook } from "../game/cars.js";
import { loadLookArt } from "../render/art.js";
import { plainCode, surfacesOf } from "../game/layers.js";
import { CODE_LETTERS, roomTrack } from "../game/lobby.js";
import { onTap, press } from "../input/tap.js";
import { connect, getClient, hooks } from "../live.js";
import { ask } from "./dialog.js";
import { createRoom } from "./room.js";
import { roomChoices } from "../game/collision.js";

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
  old_game: "Someone needs to update the game",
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
 *   layersOf: (code: string) => string,
 *   laps: () => number,
 *   show: () => void,
 *   hide: () => void,
 *   look: () => import("../game/cars.js").Look,
 *   say: (text: string) => void,
 *   uncover: () => void,
 *   world: () => import("../game/worlds.js").World,
 *   pick: (chosen: { code: string, laps: number, onPick: (code: string) => void }) => void,
 *   closePicker: () => void,
 *   openTournament: (done: (chosen: import("./tournament.js").Confirmed) => void) => void,
 *   closeTournament: () => void,
 *   arm: () => void,
 *   guarded: () => boolean,
 *   settled: () => void,
 * }} options `settled` is called when a connection is given up, `uncover` closes what the player opened over the room, `arm` starts the tap guard,
 *   `pick` opens the track picker over the room and `closePicker` shuts it,
 *   `openTournament` opens the tournament setup over the room and `closeTournament` shuts it,
 *   `current` is the menu's track, `layersOf` the removed waypoints the phone's track of a code has, `tracks` the lap tracks that can be raced, `show` and
 *   `hide` put the screen over the menu and take it away, `say` writes the menu's own line
 */
export function createLobbyScreen(options) {
  const { url, name, look, current, tracks, laps, show, hide, say } = options;
  const { uncover, arm, guarded, settled, world, pick, closePicker, layersOf } = options;
  const { openTournament, closeTournament } = options;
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
  /** A tournament's tracks are on their way: a refused one is someone's old game. */
  let sending = false;
  /** The race has the socket: these screens stay quiet until `showRoom` brings the room back. */
  let handed = false;

  const panel = createRoom({
    world,
    tracks,
    set: (track, count, layers) => !starting && client?.setTrack(track, count, layers),
    contact: (message) => !starting && client?.setContact(message),
    suggest: (track, count, layers) => !starting && client?.suggest(track, count, layers),
    layersOf,
    back: (id) => !starting && client?.back(id),
    answer: (id, yes) => !starting && client?.[yes ? "accept" : "decline"](id),
    pick,
    guarded,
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
    panel.reset();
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
    panel.reset();
    byId("lobby-notice-text").textContent = text;
    view("notice");
  };

  /** @param {Message} state */
  function room(state) {
    sending = false;
    // A new host picks: what was being chosen under the old one goes.
    if (last && last.host !== state.host) {
      closePicker();
      closeTournament();
      panel.hidePanels();
    }
    last = state;
    starting = state.phase !== "room";
    const list = /** @type {any[]} */ (state.members);
    // Friends' themes are fetched in the room, ready for the race (spec 37-02).
    for (const m of list) void loadLookArt(keptLook(m.look) ?? DEFAULT_LOOK);
    const me = list.find((m) => m.id === state.you);
    const host = me?.id === state.host;
    const id = /** @type {string} */ (state.track);
    const readable = roomTrack(plainCode(id), state.layers, surfacesOf(id)) !== null;
    const tournament = /** @type {import("./room.js").Tournament | null | undefined} */ (
      state.tournament
    );
    // Once its first race has started, who races is settled.
    const settledRacers = Boolean(tournament && !tournament.done && tournament.standings.length);
    byId("lobby-code-big").textContent = /** @type {string} */ (state.code);
    // A spectator's screen may be a TV that the others read the code from (issue 564).
    byId("room-code").hidden = !me?.spectating;
    byId("room-code-letters").textContent = /** @type {string} */ (state.code);
    panel.update({
      track: /** @type {string} */ (state.track),
      layers: typeof state.layers === "string" ? state.layers : "",
      laps: /** @type {number} */ (state.laps),
      host,
      by: list.find((m) => m.id === state.host)?.name ?? "",
      starting,
      ...roomChoices(state),
      you: /** @type {string} */ (state.you),
      tournament,
    });
    members.replaceChildren(
      ...list.map((m) => {
        const li = document.createElement("li");
        li.dataset.ready = String(m.ready && !m.spectating);
        const who = document.createElement("span");
        who.className = "name";
        who.textContent = m.name;
        li.append(who);
        if (m.id === state.you) {
          const you = document.createElement("span");
          you.className = "you";
          you.textContent = "(you)";
          li.append(you);
        }
        if (m.id === state.host) {
          const mark = document.createElement("span");
          mark.className = "mark";
          mark.textContent = "Host";
          li.append(mark);
          if (!m.spectating) return li;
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
    // The host counts as ready.
    const count = `${racers.length - waitingOn.length}/${racers.length} ready`;
    byId("lobby-count").textContent = count;
    button("lobby-players").setAttribute("aria-label", `Players: ${count}`);
    spectate.hidden = settledRacers;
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
    const reason = /** @type {string} */ (message.reason);
    const text =
      sending && reason === "bad_track" ? REFUSED.old_game : (REFUSED[reason] ?? UNAVAILABLE);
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
    mine.on("suggestions", (/** @type {Message} */ m) => client === mine && panel.suggestions(m));
    mine.on("suggested", (/** @type {Message} */ m) => client === mine && panel.suggested(m));
    mine.on("start", (/** @type {Message} */ message) => {
      if (!mineNow()) return;
      starting = true;
      uncover();
      panel.reset();
      button("lobby-change").disabled = true;
      button("room-laps").disabled = true;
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
    client.create(name(), pick.code, laps(), look(), layersOf(pick.code));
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
    if (waiting || !client || !last || starting || panel.hushed()) return;
    const me = /** @type {any[]} */ (last.members).find((m) => m.id === last?.you);
    waiting = true;
    ready.disabled = true;
    client.ready(!me?.ready);
  });
  onTap(start, () => {
    if (!client || starting || start.disabled || panel.hushed()) return;
    client.start();
  });
  onTap(spectate, () => {
    if (spectate.disabled || panel.hushed()) return;
    // One message a tap: the next `state` turns the button on again.
    spectate.disabled = true;
    client?.spectate(spectate.dataset.on === "true");
  });
  /** A question over the room. @param {string} question @param {string} yes @param {string} no */
  const behind = async (question, yes, no) => {
    // The room stays behind the question, shut until it is answered (spec 15-07).
    root.dataset.leaving = "";
    root.inert = true;
    arm();
    const answer = await ask(question, yes, no, null, guarded);
    delete root.dataset.leaving;
    root.inert = false;
    return answer;
  };
  const leave = async () => {
    if (panel.hushed()) return;
    const t = /** @type {import("./room.js").Tournament | null | undefined} */ (last?.tournament);
    const question =
      t && !t.done && t.standings.length
        ? "Leave the lobby? You cannot rejoin the tournament."
        : "Leave the lobby?";
    const left = await behind(question, "Leave", "Stay");
    if (!left) return;
    client?.leave();
    close();
  };
  onTap(button("lobby-tournament"), () => {
    if (button("lobby-tournament").disabled || panel.quiet()) return;
    openTournament((chosen) => {
      if (starting) return;
      sending = true;
      chosen.tracks.forEach((track, i) => client?.setLeg(i, track));
      client?.setTournament(chosen.races, chosen.laps, chosen.order);
    });
  });
  onTap(button("lobby-end"), async () => {
    if (button("lobby-end").disabled || panel.quiet()) return;
    if (await behind("End the tournament?", "End", "Cancel")) client?.setTournament(0);
  });
  onTap(button("lobby-room-back"), () => void leave());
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
      panel.reset();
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
    /** Something over the room has just gone: the second tap of a double one reaches nothing. */
    hush: () => panel.hush(),
    /** Whether the lobby screen is over the menu. */
    isOpen: () => shown,
    /** Esc and the browser's Back: the same as the button that goes back from this view. */
    back() {
      if (panel.back()) return;
      const v = root.dataset.view;
      press(
        byId(
          v === "join"
            ? "lobby-join-back"
            : v === "room"
              ? "lobby-room-back"
              : v === "notice"
                ? "lobby-notice-menu"
                : "lobby-entry-back",
        ),
      );
    },
  };
}
