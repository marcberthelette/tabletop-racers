// The live race (spec 14-04): what happens between the server's `start` and the player going back
// to the lobby. The lights begin at the server's start time (on this phone's clock), the player's
// position goes out every 100 ms, the other cars are drawn from the positions that come in, and
// the results fill the finish panel. The race itself is the solo race, started by `deps.start`;
// nothing here touches a best time, a ghost, a try or Sync.
import { plainCode, surfacesOf } from "./game/layers.js";
import { roomTrack } from "./game/lobby.js";
import { DEFAULT_LOOK } from "./game/cars.js";
import { boxOf } from "./game/code.js";
import { roomChoices } from "./game/collision.js";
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
import { serverRows } from "./game/tournament.js";
import { getClient, showRoom } from "./live.js";
import { fillStandings } from "./ui/tournament.js";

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
 *   topSpeed: () => number,
 *   braking: () => boolean,
 *   toMenu: () => void,
 *   unpause: () => void,
 *   showFinish: () => void,
 *   isFinishShown: () => boolean,
 *   trackName: (code: string) => string,
 *   notice: (text: string) => void,
 *   dismiss: () => void,
 *   lostLine: (code: number) => string,
 *   celebrate: () => void,
 * }} deps `start` makes the race (as a solo race), `showFinish` shows the finish panel, `notice`
 *   shows a panel with a Menu button over everything, `dismiss` closes an open question, `braking`
 *   says whether the player's car is braking, `celebrate` throws confetti over the finish panel
 */
export function createLiveRace(deps) {
  /**
   * @type {{
   *   client: import("./live.js").Client, remotes: ReturnType<typeof createRemotes> | null,
   *   you: string, ids: Set<string>, names: Map<string, string>, trackName: string,
   *   holdUntil: number, go: boolean, pending: boolean, timer: ReturnType<typeof setInterval> | null,
   *   lastState: Message | null, results: Message | null, finished: boolean, steps: number | null,
   *   noticed: boolean, watching: boolean,
   *   tour: import("./ui/room.js").Tournament | null,
   *   box: { x: number, y: number, cols: number, rows: number } | null,
   * } | null}
   */
  let live = null;
  /** The clients whose messages are already wired, so a second race on the same one adds nothing. */
  const wired = new WeakSet();

  // A spectator touches nothing, so the screen is kept awake, where the browser can.
  /** @type {WakeLockSentinel | null} */
  let lock = null;
  const awake = () => Boolean(live?.watching && !live.results);
  const keepAwake = async () => {
    if (!awake() || document.hidden) return;
    try {
      const got = (await navigator.wakeLock?.request("screen")) ?? null;
      if (awake()) lock = got;
      else void got?.release();
    } catch {
      // Refused, as on a low battery: the screen sleeps as usual.
    }
  };
  const sleep = () => {
    void lock?.release();
    lock = null;
  };
  document.addEventListener("visibilitychange", () => void keepAwake());

  const stopSending = () => {
    if (live?.timer) clearInterval(live.timer);
    if (live) live.timer = null;
  };
  /** Everything of this race is let go; the socket is not touched. */
  function end() {
    stopSending();
    live = null;
    sleep();
    document.body.removeAttribute("data-live");
    document.body.removeAttribute("data-watch");
    byId("finish-time-row").hidden = false;
    byId("paused-title").textContent = "Paused";
    byId("restart").hidden = false;
    byId("back-to-lobby").hidden = true;
    byId("again").hidden = false;
    byId("live-wait").hidden = true;
    byId("live-results").hidden = true;
    byId("live-tour").hidden = true;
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
    if (!live || live.finished || live.watching || !race) return;
    live.client.sendPosition(positionOf(race.state.car, race.state.time, deps.braking()));
  }

  /** The finish panel as a live race has it: the player's time, and the wait or the results. */
  function panel() {
    if (!live) return;
    byId("finish-track").textContent = live.trackName;
    byId("finish-time-row").hidden = live.watching;
    byId("finish-time").textContent = live.steps === null ? "–" : formatTime(live.steps);
    for (const id of [
      "finish-lap",
      "finish-best",
      "new-best",
      "finish-board",
      "finish-rules",
      // Left over from a solo race against the computer.
      "finish-collision",
      "finish-place",
    ]) {
      byId(id).hidden = true;
    }
    byId("finish-update").hidden = true;
    byId("again").hidden = true;
    byId("back-to-lobby").hidden = live.results === null;
    byId("live-wait").hidden = live.results !== null || live.steps === null;
    byId("live-results").hidden = live.results === null;
    byId("live-tour").hidden = live.tour === null;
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
        const scored = live?.tour?.standings.find((s) => s.id === r.id);
        if (scored) {
          const gained = document.createElement("span");
          gained.className = "gained";
          const rows = live?.tour?.standings ?? [];
          gained.textContent = `+${serverRows(rows, "")[rows.indexOf(scored)].gained}`;
          li.append(gained);
        }
        return li;
      }),
    );
  }

  /**
   * A tournament's standings after this race, and after the last one its winner (spec 31-04).
   * @param {import("./ui/room.js").Tournament} t
   */
  function score(t) {
    if (!live) return;
    live.tour = t;
    const rows = serverRows(t.standings, live.you);
    fillStandings(byId("live-standings"), rows);
    const [winner] = rows;
    byId("live-winner").hidden = !t.done || !winner;
    byId("live-winner").textContent = !winner
      ? ""
      : winner.you
        ? "You win!"
        : `${winner.name} wins`;
    panel();
    if (t.done && winner?.you) deps.celebrate();
  }

  /** @param {Message} message */
  function onResults(message) {
    if (!live) return;
    live.results = message;
    stopSending();
    sleep();
    // A spectator's "Leave the race?" goes, so a late tap does not drop them from the lobby.
    if (live.watching) deps.dismiss();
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
    client.on("start", (/** @type {any} */ m) => {
      // A spectator still on the results goes straight to the new race.
      const state = live?.lastState;
      if (live?.client !== client || !live.results || !state) return;
      if (m.members.includes(live.you)) return;
      end();
      deps.toMenu();
      begin(m, state);
    });
    client.on("results", (/** @type {Message} */ m) => {
      if (live?.client === client) onResults(m);
    });
    client.on("state", (/** @type {any} */ m) => {
      if (live?.client !== client) return;
      live.lastState = m;
      // The state after `results` has the race's points; what comes later does not change them.
      if (live.results && !live.tour && m.tournament) score(m.tournament);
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
    // The room's waypoints and surfaces, whatever this phone has saved (specs 21-07 and 27-10).
    const id = /** @type {string} */ (state.track);
    const read = roomTrack(plainCode(id), state.layers, surfacesOf(id));
    if (!read) return notice("Update the game");
    live.pending = false;
    live.holdUntil = lightsAt(/** @type {number} */ (message.at), client.offset);
    const members = /** @type {{ id: string, name: string }[]} */ (state.members);
    live.names = new Map(members.map((m) => [m.id, m.name]));
    live.ids = new Set(/** @type {string[]} */ (message.members));
    live.ids.delete(live.you);
    live.trackName = deps.trackName(/** @type {string} */ (state.track));
    document.body.toggleAttribute("data-live", true);
    document.body.toggleAttribute("data-watch", live.watching);
    live.box = boxOf(read.track);
    void keepAwake();
    byId("paused-title").textContent = "Race is live";
    byId("restart").hidden = true;
    const looks = new Map(looksOf(members));
    // The room's choices at the start (spec 23-04); a spectator has no car to bump.
    const { collision, hits, skid } = roomChoices(state);
    const place = /** @type {string[]} */ (message.members).indexOf(live.you);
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
      // The grid is the order of `start`, whatever the solo Start setting says.
      place: place < 0 ? undefined : place,
      contact: collision && place >= 0 ? { hits, skid } : null,
    });
    const race = /** @type {NonNullable<ReturnType<typeof deps.getRace>>} */ (deps.getRace());
    live.remotes = createRemotes(race.path, deps.topSpeed(), race.sides, race);
    // Drawn in the order they joined: the order of `start` is only the grid's.
    const others = members.map((m) => m.id).filter((id) => live?.ids.has(id));
    others.forEach((id, slot) => live?.remotes?.join(id, slot));
    deps.scene.setNames(others.map((id) => live?.names.get(id) ?? ""));
    deps.scene.setLooks(others.map((id) => looks.get(id) ?? DEFAULT_LOOK));
    live.timer = setInterval(send, SEND_EVERY);
  }

  /**
   * The server's `start`. A second one, once a race is on, does nothing; one that comes before the
   * clock offset is known waits for it.
   * @param {Message} message @param {Message | null} state
   */
  function begin(message, state) {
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
      tour: null,
      // Not among the racers of `start`: a spectator.
      watching: !(/** @type {string[]} */ (message.members).includes(String(state.you))),
      box: null,
    };
    if (client.offset !== null) return launch(message, state);
    client.retime();
    client.on("ready", () => live?.pending && live.client === client && launch(message, state));
  }

  return {
    begin,
    active: () => live !== null,
    /** The other cars where they are drawn now, for collision. @param {number} now */
    others: (now) => live?.remotes?.cars(now) ?? [],
    watching: () => live !== null && live.watching,
    /**
     * Once a frame: whether the lights may run, the other cars to draw and the player's place.
     * @param {number} now the frame's time
     */
    frame(now) {
      const race = deps.getRace();
      if (!live || !race || !live.remotes) return null;
      if (!live.go && !live.pending && Date.now() >= live.holdUntil) live.go = true;
      const own = progressOf(race.state, race.path.length, race.sides, race, race.state.car);
      const place = placeOf(own, live.remotes);
      const watch = live.watching ? live.box : null;
      return { go: live.go, others: live.remotes.cars(now), watch, ...place };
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
