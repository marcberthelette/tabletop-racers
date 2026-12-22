// The live race (spec 14-04): what happens between the server's `start` and the player going back
// to the lobby. The lights begin at the server's start time (on this phone's clock), the player's
// position goes out every 100 ms, the other cars are drawn from the positions that come in, and
// the results fill the finish panel. The race itself is the solo race, started by `deps.start`;
// nothing here touches a best time, a ghost, a try or Sync.
import { DEFAULT_LOOK } from "./game/cars.js";
import { boxOf, readCode } from "./game/code.js";
import {
  SEND_EVERY,
  createRemotes,
  looksOf,
  lightsAt,
  placeOf,
  positionOf,
  progressOf,
} from "./game/liverace.js";
import { formatTime } from "./game/race.js";
import { getClient, showRoom } from "./live.js";

/** @param {string} id */
const byId = (id) => /** @type {HTMLElement} */ (document.getElementById(id));

/**
 * @typedef {import("./live.js").Message} Message
 * @param {{
 *   scene: {
 *     setNames: (names: string[]) => void,
 *     setLooks: (looks: import("./game/cars.js").Look[]) => void,
 *   },
 *   getRace: () => ReturnType<typeof import("./game/race.js").createRace> | null,
 *   start: (setup: any) => void,
 *   toMenu: () => void,
 *   unpause: () => void,
 *   showFinish: () => void,
 *   isFinishShown: () => boolean,
 *   trackName: (code: string) => string,
 *   notice: (text: string) => void,
 *   lostLine: (code: number) => string,
 * }} deps `start` makes the race (as a solo race), `showFinish` shows the finish panel, `notice`
 *   shows a panel with a Menu button over everything
 */
export function createLiveRace(deps) {
  /**
   * @type {{
   *   client: import("./live.js").Client, remotes: ReturnType<typeof createRemotes> | null,
   *   you: string, ids: Set<string>, names: Map<string, string>, trackName: string,
   *   holdUntil: number, go: boolean, pending: boolean, timer: ReturnType<typeof setInterval> | null,
   *   lastState: Message | null, results: Message | null, finished: boolean, steps: number | null,
   *   noticed: boolean,
   * } | null}
   */
  let live = null;
  /** The clients whose messages are already wired, so a second race on the same one adds nothing. */
  const wired = new WeakSet();

  const stopSending = () => {
    if (live?.timer) clearInterval(live.timer);
    if (live) live.timer = null;
  };
  /** Everything of this race is let go; the socket is not touched. */
  function end() {
    stopSending();
    live = null;
    document.body.removeAttribute("data-live");
    byId("paused-title").textContent = "Paused";
    byId("restart").hidden = false;
    byId("back-to-lobby").hidden = true;
    byId("again").hidden = false;
    byId("live-wait").hidden = true;
    byId("live-results").hidden = true;
    deps.scene.setNames([]);
  }

  /** @param {string} text */
  function notice(text) {
    if (!live || live.noticed) return;
    live.noticed = true;
    stopSending();
    deps.notice(text);
  }

  function send() {
    const race = deps.getRace();
    if (!live || live.finished || !race) return;
    live.client.sendPosition(positionOf(race.state.car, race.state.time));
  }

  /** The finish panel as a live race has it: the player's time, and the wait or the results. */
  function panel() {
    if (!live) return;
    byId("finish-track").textContent = live.trackName;
    byId("finish-time").textContent = live.steps === null ? "–" : formatTime(live.steps);
    for (const id of ["finish-lap", "finish-best", "new-best", "finish-board", "finish-rules"]) {
      byId(id).hidden = true;
    }
    byId("finish-update").hidden = true;
    byId("again").hidden = true;
    byId("back-to-lobby").hidden = live.results === null;
    byId("live-wait").hidden = live.results !== null || live.steps === null;
    byId("live-results").hidden = live.results === null;
    if (!live.results) return;
    const list = /** @type {{ id: string, name: string, steps: number | null }[]} */ (
      live.results.results
    );
    let place = 0;
    byId("live-results").replaceChildren(
      ...list.map((r) => {
        const li = document.createElement("li");
        li.setAttribute("aria-current", String(r.id === live?.you));
        const rank = document.createElement("span");
        rank.textContent = r.steps === null ? "" : String(++place);
        const name = document.createElement("span");
        name.className = "name";
        name.textContent = r.name;
        const time = document.createElement("span");
        time.textContent = r.steps === null ? "Did not finish" : formatTime(r.steps);
        if (r.steps === null) time.className = "none";
        li.append(rank, name, time);
        return li;
      }),
    );
  }

  /** @param {Message} message */
  function onResults(message) {
    if (!live) return;
    live.results = message;
    stopSending();
    deps.unpause();
    if (!deps.isFinishShown()) deps.showFinish();
    panel();
  }

  /** @param {import("./live.js").Client} client */
  function wire(client) {
    if (wired.has(client)) return;
    wired.add(client);
    client.on("pos", (/** @type {any} */ m) => {
      if (live?.client === client && live.ids.has(m.id))
        live.remotes?.add(m.id, m, performance.now());
    });
    client.on("finished", (/** @type {any} */ m) => {
      if (live?.client === client) live.remotes?.finish(m.id);
    });
    client.on("results", (/** @type {Message} */ m) => {
      if (live?.client === client) onResults(m);
    });
    client.on("state", (/** @type {any} */ m) => {
      if (live?.client !== client) return;
      live.lastState = m;
      for (const id of live.ids) {
        if (!m.members.some((/** @type {any} */ x) => x.id === id)) live.remotes?.remove(id);
      }
      // A member left during the countdown and the lobby went back to its room: no race.
      const race = deps.getRace();
      if (m.phase === "room" && !live.results && race?.state.phase === "countdown") {
        end();
        deps.toMenu();
        showRoom(m);
      }
    });
    client.on("closed", () => live?.client === client && notice("The lobby closed"));
    client.on(
      "lost",
      (/** @type {number} */ code) => live?.client === client && notice(deps.lostLine(code)),
    );
  }

  /** @param {Message} message @param {Message} state */
  function launch(message, state) {
    if (!live) return;
    const { client } = live;
    if (client.offset === null) return notice("Not available right now");
    const read = readCode(/** @type {string} */ (state.track));
    if (!read.ok) return notice("Update the game");
    live.pending = false;
    live.holdUntil = lightsAt(/** @type {number} */ (message.at), client.offset);
    const members = /** @type {{ id: string, name: string }[]} */ (state.members);
    live.names = new Map(members.map((m) => [m.id, m.name]));
    live.ids = new Set(/** @type {string[]} */ (message.members));
    live.ids.delete(live.you);
    live.trackName = deps.trackName(/** @type {string} */ (state.track));
    document.body.toggleAttribute("data-live", true);
    byId("paused-title").textContent = "Race is live";
    byId("restart").hidden = true;
    const looks = new Map(looksOf(members));
    deps.start({
      track: read.track,
      mode: "laps",
      laps: state.laps,
      name: live.trackName,
      best: null,
      ghost: null,
      at: boxOf(read.track),
      board: null,
      code: null,
      fromBuilder: false,
      live: true,
      look: looks.get(live.you),
    });
    const race = /** @type {NonNullable<ReturnType<typeof deps.getRace>>} */ (deps.getRace());
    live.remotes = createRemotes(race.path);
    const others = [...live.ids];
    others.forEach((id, slot) => live?.remotes?.join(id, slot));
    deps.scene.setNames(others.map((id) => live?.names.get(id) ?? ""));
    deps.scene.setLooks(others.map((id) => looks.get(id) ?? DEFAULT_LOOK));
    live.timer = setInterval(send, SEND_EVERY);
  }

  return {
    /**
     * The server's `start`. A second one, once a race is on, does nothing; one that comes before the
     * clock offset is known waits for it.
     * @param {Message} message @param {Message | null} state
     */
    begin(message, state) {
      const client = getClient();
      if (!client || live || !state) return;
      wire(client);
      live = {
        client,
        remotes: null,
        you: /** @type {string} */ (state.you),
        ids: new Set(),
        names: new Map(),
        trackName: "",
        holdUntil: 0,
        go: false,
        pending: client.offset === null,
        timer: null,
        lastState: state,
        results: null,
        finished: false,
        steps: null,
        noticed: false,
      };
      if (client.offset !== null) return launch(message, state);
      client.retime();
      client.on("ready", () => live?.pending && live.client === client && launch(message, state));
    },
    active: () => live !== null,
    /**
     * Once a frame: whether the lights may run, the other cars to draw and the player's place.
     * @param {number} now the frame's time
     */
    frame(now) {
      const race = deps.getRace();
      if (!live || !race || !live.remotes) return null;
      if (!live.go && !live.pending && Date.now() >= live.holdUntil) live.go = true;
      const place = placeOf(progressOf(race.state, race.path.length), live.remotes);
      return { go: live.go, others: live.remotes.cars(now), ...place };
    },
    /** The player crossed the line: tell the server and wait for the others. */
    finished() {
      const race = deps.getRace();
      if (!live || !race || live.finished) return;
      live.finished = true;
      live.steps = race.state.time;
      stopSending();
      live.client.finish(live.steps);
      deps.unpause();
      deps.showFinish();
      panel();
    },
    /** Leave the race: the server is told, and the socket closes. */
    leave() {
      if (!live) return;
      const { client } = live;
      end();
      client.leave();
      client.close();
    },
    /** Back to the lobby with the newest state the server sent. */
    backToLobby() {
      if (!live) return;
      const state = live.lastState;
      end();
      deps.toMenu();
      if (state) showRoom(state);
    },
    /** The socket is gone or the lobby closed and the player chose Menu: nothing left to tell. */
    abandon: () => end(),
  };
}
