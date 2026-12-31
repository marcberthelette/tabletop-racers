// Wires the game to the browser: the menu, the builder, the race on its fixed clock, the controls,
// pausing and saving.
import { findBuilt } from "./game/builder.js";
import { readOff, readOrder } from "./game/palette.js";
import { CARS, RACE_BUTTON, makeCar } from "./game/cars.js";
import { boxOf } from "./game/code.js";
import { makeBurst } from "./game/confetti.js";
import { STEP, startPose } from "./game/drive.js";
import {
  createRecorder,
  ghostLabel,
  ghostShown,
  nextGhost,
  poseAt,
  shiftSamples,
} from "./game/ghost.js";
import { createMarks } from "./game/marks.js";
import { createSpillTracks } from "./game/spill-tracks.js";
import { randomName, readName } from "./game/names.js";
import { HIT_STRENGTHS, SKID_STEPS, bump, bumpLive, createContacts } from "./game/collision.js";
import { startPlace } from "./game/grid.js";
import { createObjects } from "./game/objects.js";
import { createPickups, shownAlpha } from "./game/pickups.js";
import { createOpponents, finishPlace } from "./game/opponents.js";
import { createRace, formatTime, hud, nextGates } from "./game/race.js";
import { checkTrack } from "./game/track.js";
import { readLink } from "./game/link.js";
import {
  joinLayers,
  readLayers,
  readTrackId,
  trackId,
  routeOf,
  writeLayers,
  plainCode,
} from "./game/layers.js";
import { ghostPasses } from "./game/check.js";
import { menuStops } from "./game/stops.js";
import { TRACKS, replacementOf } from "./game/tracks.js";
import { BREAKFAST, WORLDS, themedWorld } from "./game/worlds.js";
import { readControls } from "./input/controls.js";
import { onTap, press } from "./input/tap.js";
import { mulberry32 } from "./game/rng.js";
import { createConfetti } from "./render/confetti.js";
import { createScene } from "./render/scene.js";
import { loadArtOrAsk } from "./ui/art-failure.js";
import { loadLookArt, tryLoadArt } from "./render/art.js";
import { css, useWorldColours } from "./render/tiles.js";
import {
  bestKey,
  createAccount,
  createBests,
  createGhosts,
  createOwners,
  createPublished,
  createSettings,
  createTracks,
  ghostKey,
  runOf,
  isGuest,
  MAX_TRACKS,
  isSyncing,
} from "./storage.js";
import { createBuilder } from "./ui/builder.js";
import { shutBuilder } from "./ui/dialog.js";
import { createGhostCheck } from "./ghost-check.js";
import { createPicker } from "./ui/picker.js";
import { createRenamedNotice } from "./ui/renamed.js";
import { createPublishing } from "./ui/publishing.js";
import { createMyTracks } from "./ui/mine.js";
import { readTrackName } from "./game/track-names.js";
import { ask, tell, dismiss as dismissQuestion } from "./ui/dialog.js";
import { shareTrack } from "./ui/share.js";
import { createUpdateNotice } from "./ui/update-notice.js";
import { createCarScreen } from "./ui/car.js";
import { createWhatsNew } from "./ui/whatsnew.js";
import { createAccountScreen, labelAccountIcon } from "./ui/account.js";
import { createBoardScreen, fillRows } from "./ui/board.js";
import { createLobbyScreen, lostLine } from "./ui/lobby.js";
import { createLiveRace } from "./live-race.js";
import { getClient, hooks as liveHooks, showRoom } from "./live.js";
import { createSettingsScreen } from "./ui/settings.js";
import { API, createSync, newPlayerId } from "./sync.js";
import { createRecordCheck } from "./record-check.js";
import { createAgainst } from "./ui/against.js";
import { createRaceScreen } from "./ui/race.js";
import { lapsText, stepLaps } from "./game/race-screen.js";
import { readSetup } from "./game/tournament.js";
import { generateLap } from "./game/generate.js";
import { emptyTrack } from "./game/builder.js";
import { surfacesOf } from "./game/layers.js";
import { createCup } from "./tournament-race.js";
import { createTournamentSetup } from "./ui/tournament.js";

/**
 * @typedef {import("./game/track.js").Track} Track
 * @typedef {import("./game/track.js").Mode} Mode
 * @typedef {{ key: string, saved: boolean, id: string, name: string, mode: Mode, track: Track, valid: boolean, code: string | null, from?: "link", retired?: true }} Choice
 * @typedef {{ track: Track, mode: Mode, laps: number, name: string | null, best: string | null, ghost: string | null, at: { x: number, y: number }, board: { code: string, laps: number } | null, code: string | null, fromBuilder: boolean, live?: boolean, look?: import("./game/cars.js").Look, place?: number, contact?: { hits: import("./game/collision.js").Hits, skid: import("./game/collision.js").Skid } | null, cup?: import("./tournament-race.js").Grid }} RaceSetup
 * `cup` is a race of a tournament against the computer (spec 31-02)
 */

const params = new URLSearchParams(location.search);
// Where track names come from (spec 10-04). Under ?test, `names=<number>` seeds it, so the browser
// tests get the same names every time.
const nameRandom =
  /^\d+$/.test(params.get("names") ?? "") && params.has("test")
    ? mulberry32(Number(params.get("names")))
    : Math.random;
/** The draw behind a random start (spec 23-06). Under ?test a browser test may fix it. */
let startDraw = Math.random;
/** @param {string} selector */
const $ = (selector) => /** @type {HTMLElement} */ (document.querySelector(selector));
const host = $("#app");
const notice = $("#notice");
const shown = {
  timer: $("#timer"),
  lap: $("#lap"),
  banner: $("#banner"),
  hint: $("#hint"),
  lights: $("#lights"),
};
const lamps = [...shown.lights.querySelectorAll(".lamp")];

const keys = readControls(document);
const controls = keys.controls;
// The art is there before anything draws a car or a track; it loads while the scene starts.
const [scene] = await Promise.all([
  createScene(host),
  loadArtOrAsk([...CARS.map((c) => `cars/${c.art}`), ...WORLDS.map((w) => `worlds/${w.art}`)]),
]);
const confetti = createConfetti($("#finish"));
// The world and car for now; the browser tests may swap in test-only ones under ?test.
/** The player's world, one object so that all who draw it follow a change of theme (spec 37-03). */
const playerWorld = { ...BREAKFAST };
let world = playerWorld;
/** A test-only car; the player's own is built from the look they keep (spec 13-01). @type {import("./game/cars.js").Car | null} */
let testCar = null;
/** The car for the next scene: the look kept on the phone, read when a scene is shown. */
const currentCar = () => testCar ?? makeCar(settings.look);
/** Test-only worlds and cars never save a best time. */
let shipped = true;
useWorldColours(world);
/**
 * @param {Track} track @param {boolean} gated the builder shows no gates
 * @param {ReturnType<typeof currentCar>} [car]
 */
const showTrack = (track, gated, car = currentCar(), opponents = 0, mode = modeShown(track)) => {
  // A theme that failed to load is tried again, for the next scene.
  void loadLookArt(car.look);
  if (world === playerWorld && world.art !== themedWorld(settings.theme).art) void wearTheme();
  scene.show({
    track,
    mode,
    world,
    car,
    gated,
    opponents,
    objects: createObjects(track, mode, car).objects(),
  });
};
/**
 * The way a track with no race about it is raced, by its pieces.
 * @param {Track} track @returns {Mode}
 */
const modeShown = (track) => (track.tiles.some((t) => t.type === "start") ? "aToB" : "laps");
const bests = createBests(() => localStorage);
const ghosts = createGhosts(() => localStorage);
const published = createPublished(() => localStorage);
const tracks = createTracks(() => localStorage, undefined, {
  isPublished: published.published,
  random: nameRandom,
});
const owners = createOwners(() => localStorage);
// What older versions saved moves to keys under each track's code, at every load (spec 10-03).
const merged = tracks.move();
// Tracks saved with a typed name, or one a list has lost, get a list name (spec 10-04).
const renamed = tracks.renameOld(nameRandom);
/** The built-in tracks' codes: their best times and ghosts are kept under them. */
const CODES = new Map(TRACKS.map((t) => [t.id, trackId(t.track, t.mode)]));
const saved = createSettings(() => localStorage);
// The player as the server knows them: made the first time the game opens, sent only once Sync is
// on (spec 09-01). Under ?test, `api=` may point the game at a server on this computer only.
const account = createAccount(() => localStorage, {
  newId: newPlayerId,
  newName: () => randomName(Math.random),
  isName: (name) => readName(name) !== null,
});
account.get();
const localApi = params.get("api") ?? "";
const apiBase =
  params.has("test") && /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/.test(localApi)
    ? `${localApi}/api/v1`
    : API;
const sync = createSync({
  account,
  fetch: (url, init) => fetch(url, init),
  base: apiBase,
  onChange: () => {
    accountScreen.render();
    showRecord();
  },
  onNames: (seen) => namesSeen(seen),
  onWaypoints: (seen) => waypointsSeen(seen),
  // The look of spec 13-02: the phone's own, and the one an account gives it at login.
  look: () => settings.look,
  onLook: (look) => {
    settings = { ...settings, look };
    saved.set({ look });
    carScreen.show(look, settings.theme);
  },
});
/** After this many finished races the Racer name panel shows once. */
const PANEL_AFTER = 8;
/** The settings now: kept in memory too, so a choice applies even when it cannot be saved. */
document.documentElement.style.setProperty("--race", css(RACE_BUTTON));
let settings = saved.get();
/** Wear the kept track theme if its files can be loaded, else the breakfast table. */
async function wearTheme() {
  const { theme } = settings;
  const wanted = themedWorld(theme);
  const ok = await tryLoadArt([`worlds/${wanted.art}`]);
  // A newer choice is on its way.
  if (settings.theme !== theme) return;
  Object.assign(playerWorld, ok ? wanted : BREAKFAST);
  if (world === playerWorld) useWorldColours(world);
}
// The kept themes, before anything is drawn; the game plays in today's art if one cannot be loaded.
await Promise.all([loadLookArt(settings.look), wearTheme()]);
document.body.dataset.size = settings.size;
scene.setNameSize(settings.names);

/** Taps on the menu, its dialogs and Settings are ignored this long after one of them appears, so a
 * second tap never lands on the button underneath. */
const TAP_GUARD = 300;
let guardUntil = 0;
const guarded = () => performance.now() < guardUntil;
// The finish confetti (spec 07-09): the burst being drawn and when it began, or none.
/** @type {ReturnType<typeof makeBurst> | null} */
let burst = null;
let burstStart = 0;
const stopConfetti = () => {
  if (burst === null) return;
  burst = null;
  confetti.draw(null, null);
};
/** `home` is the main menu (spec 19-03), `menu` the Race screen.
 * @param {"home" | "menu" | "builder-menu" | "builder" | "generate" | "tiles" | "race" | "finish" | "tour"} name */
const screen = (name) => {
  document.body.dataset.screen = name;
  // Leaving the Race screen cancels the record's one-second wait.
  if (name !== "menu") records.cancel();
  // The finish confetti never carries into another screen or the next race.
  if (name !== "finish") stopConfetti();
  if (name === "home" || name === "menu" || name === "finish" || name === "tour")
    guardUntil = performance.now() + TAP_GUARD;
  // Every screen starts with nothing focused.
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
};

/** A panel fades in when it appears: the menu on coming back, the pause and finish panels. */
let fading = 0;
const fadeIn = (/** @type {"home" | "menu" | "paused" | "finish"} */ name) => {
  document.body.dataset.fade = name;
  clearTimeout(fading);
  // The marker goes when the fade ends, so a slow frame cannot remove it before the panel is drawn;
  // the timer only covers a fade that never starts (the panel hidden again, "reduce motion").
  fading = window.setTimeout(() => delete document.body.dataset.fade, 1000);
};
addEventListener("animationend", (event) => {
  if (
    event.target instanceof Element &&
    event.target.matches("#home-card, #menu-card, #paused-card, #finish")
  ) {
    clearTimeout(fading);
    delete document.body.dataset.fade;
  }
});
const calm = () => !matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Confetti behind the finish panel, bigger for a new best; none with "reduce motion". @param {boolean} big */
const celebrate = (big) => {
  if (!calm()) return;
  burst = makeBurst(big, Math.floor(performance.now()), world.confetti ?? []);
  burstStart = performance.now();
  confetti.draw(burst.pieces, 0);
};

/** @param {HTMLElement} el @param {string} text */
const write = (el, text) => {
  if (el.textContent !== text) el.textContent = text;
};

// The Race screen (spec 19-02) shows one track: a built-in or saved one, or an online one the phone
// does not have.
/** @type {Choice[]} */
let choices = [];
/** An online track the phone does not have. @type {Choice | null} */
let foreign = null;
/** The key of the track shown, "" until the first fill. */
let chosen = "";
let laps = 3;
const choice = () =>
  foreign && chosen === foreign.key
    ? foreign
    : (choices.find((c) => c.key === chosen) ?? choices[0]);
/** The loop tracks the lobby offers; A to B is switched off for now. */
const stops = () => menuStops(choices);
/** A saved or built-in loop that can be raced. @param {(c: Choice) => boolean} is */
const loopWhere = (is) => choices.find((c) => c.valid && c.mode === "laps" && is(c));
/** Where the car is drawn behind the dialogs that show the table. */
let pose = { x: 0, y: 0, heading: 0 };
/** The track on the table behind them, so it is redrawn only when it changes. */
let shownKey = "";
const go = /** @type {HTMLButtonElement} */ ($("#go"));
const menuMessage = $("#menu-message");
const homeMessage = $("#home-message");
const raceScreen = createRaceScreen();
const records = createRecordCheck({
  syncing: () => isSyncing(account.get()),
  guest: () => account.get().token === null,
  ask: (code, n) => sync.record(code, n),
  show: (line) => raceScreen.record(line),
});

// Times removed outside the builder's own warning are told, once no dialog or race is up (spec
// 21-05).
let clearedOwed = false;
const tellCleared = () => {
  const { screen: on, dialog } = document.body.dataset;
  if (!clearedOwed || on === "race" || dialog || !$("#saves-notice").hidden) return;
  clearedOwed = false;
  void tell("Its checkpoints changed: your best times were cleared");
};
const timesCleared = () => {
  clearedOwed = true;
  queueMicrotask(tellCleared);
};
new MutationObserver(tellCleared).observe(document.body, {
  attributeFilter: ["data-screen", "data-dialog"],
});

/** Forget a kept track record, at every lap count. @param {string} code */
const dropRecord = (code) => records.drop(code);

/** The saved track with these tiles. @param {string} code */
const savedFor = (code) => tracks.list().tracks.find((t) => t.code === code);
/** A best time under a code, at any lap count. @param {string} code @param {Mode} mode */
const hasBest = (code, mode) =>
  [1, 2, 3, 4, 5].some((n) => bests.get(bestKey(code, mode, mode === "laps" ? n : 1)) !== null);

/** My published tracks, for the builder (spec 20-06). */
const myTracks = createMyTracks({
  tracks,
  published,
  owners,
  sync,
  player: () => account.get().id,
  syncing: () => isSyncing(account.get()),
  now: () => performance.now(),
  cleared: () => timesCleared(),
  renamed: (change) => renamedNotice.renamed(change),
  changed: () => {
    redrawNames();
    redrawPicker();
  },
});

/** Publish, Publish as and Rename (spec 20-04). */
const publishing = createPublishing({
  tracks,
  published,
  owners,
  sync,
  player: () => account.get().id,
  syncing: () => isSyncing(account.get()),
  hasBest,
  openAccount: (note) => openAccount("menu", note),
  renamed: (change) => renamedNotice.renamed(change),
  changed: (code) => {
    // A kept "Not published", and the list of my tracks, are out of date now.
    dropRecord(code);
    myTracks.forget();
    redrawNames();
    showRecord();
  },
  stale: (code) => myTracks.stale(code),
});

/** Whether the Leaderboard offers Publish for a code. @param {string} code */
const publishableCode = (code) => {
  const t = savedFor(code);
  return !!t && isSyncing(account.get()) && publishing.actions(t.id).publish !== null;
};

/** Short loop, 3 laps: what shows when nothing else can. */
const shortLoop = () => ({
  code: /** @type {string} */ (CODES.get(TRACKS[0].id)),
  mode: TRACKS[0].mode,
  laps: 3,
  name: TRACKS[0].name,
});
/**
 * The last track raced from the Race screen, or Short loop when there is none, or it was deleted or
 * cannot be read. It always has a name.
 */
const lastRaced = () => {
  const last = settings.last;
  if (!last) return shortLoop();
  const { code, mode, laps: n, name } = last;
  const own = loopWhere((c) => c.code === code);
  if (own) return { code, mode, laps: n, name: own.name };
  // A built-in that has been redrawn: the new one of the same name.
  const next = TRACKS.find((t) => t.id === replacementOf(code));
  if (next) {
    return { code: /** @type {string} */ (CODES.get(next.id)), mode, laps: n, name: next.name };
  }
  const read = readTrackId(code);
  if (last.kept || !read.ok || read.mode !== "laps") return shortLoop();
  return { code, mode, laps: n, name };
};
/** The track the Race screen shows, or showed last. */
const currentTrack = () => {
  const c = choice();
  return { code: /** @type {string} */ (c.code), mode: c.mode, laps, name: c.name };
};
/**
 * Make a track the one shown: the phone's own when it has the code, else an online one under the
 * name given. A code that cannot be raced changes nothing.
 * @param {{ code: string, laps: number, name?: string }} what
 */
const setShown = ({ code, laps: n, name }) => {
  const own = loopWhere((c) => c.code === code);
  if (own) chosen = own.key;
  else {
    const read = readTrackId(code);
    if (!read.ok || read.mode !== "laps") return;
    foreign = {
      key: `code:${code}`,
      saved: false,
      id: "",
      name: name ?? "Shared track",
      mode: read.mode,
      track: read.track,
      valid: true,
      code,
    };
    chosen = foreign.key;
  }
  laps = n;
};

/** The built-in and saved tracks, as they are now. */
const readChoices = () => {
  const saved = tracks.list().tracks;
  choices = [
    ...TRACKS.map((t) => ({
      key: t.id,
      saved: false,
      ...t,
      valid: true,
      code: CODES.get(t.id) ?? null,
    })),
    ...saved.map((t) => ({
      key: `saved:${t.id}`,
      saved: true,
      ...t,
      // One with old items is never raced (spec 30-08).
      valid: !t.retired && checkTrack(t.track, t.mode).ok,
    })),
  ];
};
const fillMenu = () => {
  readChoices();
  // An online track saved since is the phone's own now.
  if (foreign && chosen === foreign.key) {
    const code = foreign.code;
    chosen = loopWhere((c) => c.code === code)?.key ?? chosen;
  }
  // A track that is gone (deleted here or in another tab) or unfinished is never shown.
  const there = foreign && chosen === foreign.key ? true : loopWhere((c) => c.key === chosen);
  if (!there) setShown(lastRaced());
  shownKey = "";
  showChoice();
};
const showRecord = () => {
  const { code } = choice();
  if (document.body.dataset.screen === "menu" && code !== null) records.choose(code, laps);
};
/** Write the track shown on the main menu and the Race screen. */
const drawChoice = () => {
  const c = choice();
  write($("#home-track"), c.name);
  write($("#home-laps"), c.mode === "laps" ? lapsText(laps) : "");
  raceScreen.show({
    name: c.name,
    track: c.track,
    mode: c.mode,
    laps,
    best: c.code === null ? null : bests.get(bestKey(c.code, c.mode, laps)),
    world,
  });
};
/** Saved names changed: show them, without asking the server for anything. */
const redrawNames = () => {
  readChoices();
  drawChoice();
  builder.refresh();
};
/**
 * Published names a list or board answered: saved tracks take them (spec 20-03), and so do the
 * unsaved online track and the last raced one.
 * @param {{ code: string, name: string }[]} seen
 */
const namesSeen = (seen) => {
  const mine = tracks.list().tracks;
  let changed = false;
  for (const { code, name } of seen) {
    if (readTrackName(name) === null) continue;
    if (foreign?.code === code && foreign.name !== name) {
      foreign.name = name;
      changed = true;
    }
    if (mine.some((t) => (t.code === code || t.pub === code) && (t.name !== name || !t.pub))) {
      const result = tracks.adopt(code, name);
      if (result.renamed) renamedNotice.renamed(result.renamed);
      changed ||= result.changed || result.renamed !== null;
    }
    const last = settings.last;
    // The phone's own copy of that layout has its own name.
    const own = tracks.list().tracks.find((t) => t.code === code)?.name ?? name;
    if (last?.code === code && last.name !== own) {
      settings = { ...settings, last: { ...last, name: own } };
      saved.set({ last: settings.last });
      changed = true;
    }
  }
  if (changed) redrawNames();
};
/** The gates each online layout was last answered with. @type {Map<string, string>} */
const heard = new Map();
/**
 * The gates a code is raced with now: the phone's own or the server's kept set, else what the
 * server last said, else what it was last raced with. Its surfaces are those of its id.
 * @param {string} code
 */
const currentLayers = (code) =>
  joinLayers(
    routeOf(
      tracks.layersOf(code) ??
        heard.get(code) ??
        (settings.last?.code === code ? settings.last.layers : undefined) ??
        "",
    ),
    code,
  );
/** The track of a code as the phone would race it. @param {string} code */
const localTrack = (code) => {
  const read = readTrackId(code);
  if (!read.ok) return null;
  const held = BUILT_INS.find((t) => t.code === code) ?? savedFor(code);
  const track = held?.track ?? read.track;
  const marked = readLayers(track, read.mode, currentLayers(code));
  return { track: marked.ok ? marked.track : track, mode: read.mode };
};
/**
 * Whether a ghost passes the gates of its code's track as it is now (spec 36-04).
 * @param {string} code @param {number} n laps
 * @param {{ time: number, samples: Int16Array, at: [number, number] | null }} found
 */
const ghostFits = (code, n, found) => {
  const local = localTrack(code);
  return !local || ghostPasses(local.track, local.mode, n, found);
};
/** What a kept ghost's check answered, for each set of gates. @type {Map<string, boolean>} */
const fitted = new Map();
/**
 * Whether the stored ghost passes the gates now, or there is none. Checked once for each set of
 * gates, as its track is chosen, so a race does not wait for it.
 * @param {string} key a ghost key
 */
const storedFits = (key) => {
  const held = ghosts.read(key);
  if (!held) return true;
  const { code, laps: n } = runOf(key);
  const id = `${key}:${held.time}:${routeOf(currentLayers(code))}`;
  let fits = fitted.get(id);
  if (fits === undefined) {
    fits = ghostFits(code, n, held);
    fitted.set(id, fits);
  }
  return fits;
};
/**
 * Gates an answer named: the phone takes the server's (spec 36-04).
 * @param {{ code: string, layers: string }[]} seen
 */
const waypointsSeen = (seen) => {
  let cleared = false;
  let changed = false;
  for (const { code, layers } of seen) {
    const read = readTrackId(code);
    if (!read.ok || !readLayers(read.track, read.mode, layers).ok) continue;
    const before = currentLayers(code);
    cleared = tracks.published(code, layers) || cleared;
    heard.set(code, layers);
    if (currentLayers(code) === before) continue;
    changed = true;
    if (boardGhost?.code === code && !ghostFits(code, boardGhost.laps, boardGhost)) clearGhost();
  }
  if (cleared) timesCleared();
  const { screen: on, dialog } = document.body.dataset;
  if ((changed || cleared) && on === "menu" && !dialog) fillMenu();
};
const showChoice = () => {
  const c = choice();
  chosen = c.key;
  drawChoice();
  showRecord();
  // The table behind the dialogs, redrawn only when the track changes.
  if (shownKey !== c.key) {
    shownKey = c.key;
    showTrack(c.track, true);
  }
  pose = startPose(c.track, c.mode);
  // The main menu downloads no ghost.
  if (c.code && document.body.dataset.screen === "menu") {
    checkGhost(c.code, c.mode, c.mode === "laps" ? laps : 1);
  }
};
for (const [button, step] of /** @type {const} */ ([
  ["#laps-less", -1],
  ["#laps-more", 1],
])) {
  onTap($(button), () => {
    if (guarded() || document.body.dataset.dialog) return;
    laps = stepLaps(laps, step);
    showChoice();
  });
}

const FETCHING = "Downloading latest ghost...";
const ghostNote = $("#ghost-note");
/** With Sync on, a chosen track's ghost is brought up to date (spec 18-02). */
const ghostCheck = createGhostCheck({
  wanted: () => settings.ghost && isSyncing(account.get()),
  // One that misses a gate counts as none, so the server's replaces it even when slower.
  held: (key) => (storedFits(key) ? ghosts.time(key) : null),
  fetch: (code, n, have) => sync.ownGhost(code, n, have),
  keep: (key, found) => {
    const at = found.at ? { x: found.at[0], y: found.at[1] } : undefined;
    const { code, laps: n } = runOf(key);
    if (!ghostFits(code, n, found)) return void misfits.add(misfit(key));
    keepGates(code);
    const stale = !storedFits(key);
    if (!ghosts.finish(key, found.time, found.samples, at, { stale, downloaded: true })) return;
    // Before "Go" the race for that track draws it already.
    if (setup?.ghost !== key || race?.state.phase !== "countdown") return;
    ghost = ghosts.start(key, setup.at);
    recorder ??= createRecorder();
  },
  busy: (on) => {
    ghostNote.hidden = !on;
    if (on) write(menuMessage, FETCHING);
    else if (menuMessage.textContent === FETCHING) write(menuMessage, "");
  },
});
/** Own ghosts that missed a gate: not downloaded again this visit. @type {Set<string>} */
const misfits = new Set();
/** A ghost key with its track's gates, which a change forgets. @param {string} key */
const misfit = (key) => `${key}:${routeOf(currentLayers(runOf(key).code))}`;
/** A downloaded ghost was run with its track's gates. @param {string} code */
const keepGates = (code) => {
  const read = readTrackId(code);
  if (!read.ok) return;
  const marked = readLayers(read.track, read.mode, currentLayers(code));
  if (marked.ok && tracks.setTimesLayers(code, marked.track, read.mode)) timesCleared();
};
/** @param {string} code @param {Mode} mode @param {number} n laps */
const checkGhost = (code, mode, n) => {
  // A code whose times were cleared here keeps the server's old ghost away (spec 21-05).
  const key = ghostKey(code, mode, n);
  // The stored ghost is checked now, not at the start of a race.
  storedFits(key);
  if (shipped && !tracks.waypoints(code).cleared && !misfits.has(misfit(key))) {
    ghostCheck.choose(key, code, n);
  }
};
/** @param {string} text */
const say = (text) => {
  menuMessage.textContent = text;
};
/** Show the main menu or the Race screen. @param {"home" | "menu"} name */
const enter = (name) => {
  // Leaving for a menu, by whatever way, drops the tournament (spec 31-02).
  cup.drop();
  race = null;
  setPaused(false);
  say("");
  write(homeMessage, "");
  screen(name);
  // After the switch: the Race screen asks for its record and ghost, the main menu for nothing.
  fillMenu();
  fadeIn(name);
  if (name === "home") {
    showRenamed();
    updateNotice.show("menu");
  }
  void openLink();
};
const toMenu = () => enter("menu");
/** Lines queued since the notice was last shown go up once the main menu is free (spec 20-03). */
const showRenamed = () => {
  if (document.body.dataset.screen !== "home" || document.body.dataset.dialog) return;
  if (!savesNotice.hidden) return;
  const lines = renamedNotice.take();
  if (lines.length === 0) return;
  renamedCard.hidden = false;
  savesCard.hidden = true;
  renamedNotice.show(lines);
  showNotice(true);
};
const toHome = () => enter("home");

// Saved tracks that cannot be read, or that a newer version wrote: told once per load.
const { broken, newer } = tracks.list();
const savesNotice = $("#saves-notice");
const deleteBroken = $("#saves-delete");
const lines = [
  broken.length === 1 ? "1 saved track could not be read" : "",
  broken.length > 1 ? `${broken.length} saved tracks could not be read` : "",
  newer > 0 ? "Saved by a newer version: reload" : "",
].filter(Boolean);
// One line per saved track the move merged away; told once, at the load that merged it.
$("#saves-text").textContent = [lines.join(". "), ...merged].filter(Boolean).join("\n");
deleteBroken.hidden = broken.length === 0;
deleteBroken.textContent = broken.length > 1 ? "Delete them" : "Delete it";
/** The notice is a dialog over the main menu: the card behind it cannot be reached. */
const showNotice = (/** @type {boolean} */ on) => {
  savesNotice.hidden = !on;
  $("#home-card").inert = on;
};
const hasSaves = lines.length > 0 || merged.length > 0;
/** The saves notice is told once per load. */
let savesDone = false;
// The rename notice comes first, in the same overlay: pages of five lines, then the saves notice.
const renamedCard = $("#renamed-card");
const savesCard = $("#saves-card");
const renamedNotice = createRenamedNotice({
  card: renamedCard,
  lines: $("#renamed-lines"),
  page: $("#renamed-page"),
  prev: $("#renamed-prev"),
  next: $("#renamed-next"),
  ok: $("#renamed-ok"),
  onOk: () => {
    const next = hasSaves && !savesDone;
    renamedCard.hidden = true;
    savesCard.hidden = !next;
    if (!next) {
      showNotice(false);
      void openLink();
    }
  },
});
if (renamed.length > 0) {
  renamedCard.hidden = false;
  savesCard.hidden = true;
  renamedNotice.show(renamed);
}
showNotice(renamed.length > 0 || hasSaves);
onTap($("#saves-ok"), () => {
  savesDone = true;
  showNotice(false);
  void openLink();
});
onTap(deleteBroken, async () => {
  const what =
    broken.length > 1 ? "the tracks that could not be read" : "the track that could not be read";
  if (!(await ask(`Delete ${what}?`, "Delete", "Cancel"))) return;
  if (tracks.removeBroken()) {
    savesDone = true;
    showNotice(false);
  } else write(homeMessage, "Could not delete on this phone");
});

// The best time for the laps last chosen on the menu (3 at first), as a save and a link say it.
/** @param {string} code @param {Mode} mode */
const bestText = (code, mode) => {
  const raceLaps = mode === "laps" ? laps : 1;
  const best = bests.get(bestKey(code, mode, raceLaps));
  if (best === null) return null;
  const count = mode === "laps" ? ` · ${raceLaps} ${raceLaps === 1 ? "lap" : "laps"}` : "";
  return `best ${formatTime(best)}${count}`;
};

// Opening a link (spec 09-05): `#t=<code>` in the address. Handled on the main menu and the Race
// screen only: a link that arrives elsewhere, over a dialog or while a lobby connects waits, in the
// address. A track added or already there is shown on the Race screen.
let linking = false;
/** Open the Race screen on a track of the phone's, with the laps last raced. @param {string} code */
const showShared = (code) => {
  toMenu();
  setShown({ code, laps: lastRaced().laps });
  showChoice();
};
const clearLink = () => history.replaceState(null, "", location.pathname + location.search);
const openLink = async () => {
  const read = readLink(location.hash);
  if (!read || linking) return;
  const where = document.body.dataset.screen;
  // A link opened between the races of a tournament drops it.
  if ((where === "tour" || where === "finish") && cup.active() && !document.body.dataset.dialog) {
    toMenu();
    return;
  }
  if (
    (where !== "home" && where !== "menu") ||
    document.body.dataset.dialog ||
    !savesNotice.hidden ||
    lobbyScreen.connecting()
  )
    return;
  linking = true;
  try {
    if (!read.ok) {
      clearLink();
      await tell(
        read.reason === "newer"
          ? "This link needs a newer version of the game: reload"
          : read.reason === "retired"
            ? "This track uses old items and cannot be raced"
            : "This link does not work",
      );
      return;
    }
    if (read.mode === "aToB") {
      clearLink();
      await tell("This track type is not available yet");
      return;
    }
    // A track the phone has, built-in or saved: chosen, nothing saved.
    const have = tracks.existing(undefined, read.mode, read.track);
    if (have) {
      clearLink();
      showShared(/** @type {string} */ (have.code));
      say(
        `You already have ${have.name} · ${bestText(have.code, read.mode) ?? "no best time yet"}`,
      );
      return;
    }
    if (tracks.list().tracks.length >= MAX_TRACKS) {
      clearLink();
      await tell("Your phone is full of tracks: delete one first");
      return;
    }
    // The server's set of gates beats the link's (spec 21-05).
    const code = /** @type {string} */ (trackId(read.track, read.mode));
    const kept = tracks.waypoints(code);
    const layers = joinLayers(kept.server ? kept.layers : routeOf(read.layers), code);
    const marked = readLayers(read.track, read.mode, layers);
    const track = marked.ok ? marked.track : read.track;
    const clears = () => {
      const timed = tracks.timesLayers(code);
      return timed !== null && timed !== routeOf(layers);
    };
    // The card shows the name the track will have, a random one from the lists.
    const sharedName = tracks.freeName(nameRandom);
    let warned = clears();
    for (;;) {
      const warning = warned ? " Your best times for this track will be cleared" : "";
      if (!(await ask(`Add ${sharedName}?${warning}`, "Add", "Cancel"))) {
        clearLink();
        return;
      }
      // Times set while the card waited are asked about first.
      if (warned || !clears()) break;
      warned = true;
    }
    const result = tracks.save({
      name: sharedName,
      mode: read.mode,
      track,
      from: "link",
    });
    if (result.ok && result.cleared && !warned) timesCleared();
    clearLink();
    fillMenu();
    if (result.ok) {
      const added = choices.find((c) => c.key === `saved:${result.id}`);
      if (added?.code) showShared(added.code);
      say(`New track from a link: ${added?.name ?? ""}`);
    } else if (result.reason === "exists") say(`You already have ${result.name}`);
    else if (result.reason === "full") {
      await tell("Your phone is full of tracks: delete one first");
    } else await tell("Could not save on this phone");
  } finally {
    linking = false;
  }
};
addEventListener("hashchange", () => void openLink());

/** Change settings and keep them. @param {Partial<import("./storage.js").Settings>} patch */
const keep = (patch) => {
  settings = { ...settings, ...patch };
  saved.set(patch);
};

// The builder.
/** The builder's screen a test drive started from. @type {ReturnType<typeof builder.screen>} */
let testDrive = "builder-menu";
const builder = createBuilder({
  tracks,
  world,
  show: (name) => screen(name),
  onTable: (track) => showTrack(track, false),
  onRace: (track, mode) => {
    testDrive = builder.screen();
    start({
      track,
      mode,
      laps: 1,
      name: null,
      best: null,
      ghost: null,
      at: boxOf(track),
      board: null,
      code: null,
      fromBuilder: true,
    });
  },
  // The Race screen shows the track just saved, if it is finished, when it comes back.
  onSaved: (id) => {
    const saved = tracks.list().tracks.find((t) => t.id === id);
    if (saved && checkTrack(saved.track, saved.mode).ok) chosen = `saved:${id}`;
    rememberBuilt({ id });
  },
  onLeave: () => toHome(),
  onOpen: (open) => pickForBuilder(open),
  // New track opens an empty grid; Delete track removes the saved track and goes to the main menu.
  onNew: () => build(null),
  onDelete: (id) => {
    if (!tracks.remove(id)) return void tell("Could not delete on this phone");
    rememberBuilt(undefined);
    toHome();
  },
  // A built-in code is always raced with its default gates.
  onShare: (code, layers) => shareTrack(code, BUILT_INS.some((t) => t.code === code) ? "" : layers),
  onCleared: () => timesCleared(),
  publishing,
  removeWaypoints: async (code, layers) => {
    const answer = await sync.removeWaypoints(code, layers);
    /** @param {string | null} problem */
    const told = (problem) => ({ accepted: answer.ok, problem });
    if (answer.ok || answer.reason === "addsWaypoint") {
      // The server's set, taken without clearing the times it only removes from (spec 21-08).
      waypointsSeen([{ code, layers: answer.layers }]);
      if (!answer.ok) return told("Its checkpoints changed");
      const mine = savedFor(code);
      return told(
        mine && routeOf(writeLayers(mine.track, mine.mode) ?? "") === routeOf(answer.layers)
          ? null
          : "Removed for everyone, but this phone could not save it",
      );
    }
    if (answer.reason === "sync") return told("Turn Sync on to change checkpoints");
    if (answer.reason !== "notAuthor") return told("Not saved: try again later");
    owners.set(code, account.get().id, { yours: false });
    return told("Only its author can change these checkpoints");
  },
  syncing: () => isSyncing(account.get()),
  onLoad: (id) => void loaded(id),
  bestText,
  hasTimes: (code, mode) =>
    [1, 2, 3, 4, 5].some((n) => bests.get(bestKey(code, mode, mode === "laps" ? n : 1)) !== null),
  isPublished: (code) => published.published(code),
  random: nameRandom,
  car: () => currentCar(),
  length: () => settings.genLength ?? "medium",
  onLength: (genLength) => keep({ genLength }),
  size: () => settings.table ?? "medium",
  onSize: (table) => keep({ table }),
  off: () => readOff(settings.off),
  onOff: (off) => keep({ off }),
  recent: () => readOrder(settings.recent),
  onRecent: (recent) => keep({ recent }),
  amount: () => settings.genAmount ?? "some",
  onAmount: (genAmount) => keep({ genAmount }),
  guarded: () => guarded(),
  arm: () => (guardUntil = performance.now() + TAP_GUARD),
});
const NEWER = "A newer version is available: delete this copy, then open the track again to get it";
/** The screens of the builder. */
const BUILDER_SCREENS = ["builder-menu", "builder", "generate", "tiles"];
const inBuilder = () => BUILDER_SCREENS.includes(document.body.dataset.screen ?? "");
/**
 * The builder put a saved track on the grid: a published one of mine is checked against the server
 * (spec 20-06). A late answer changes nothing once the grid was touched or another track opened.
 * @param {string} id
 */
const loaded = async (id) => {
  const first = tracks.list().tracks.find((t) => t.id === id);
  if (!first?.pub) return;
  const cut = writeLayers(first.track, first.mode);
  const before = builder.shown().edits;
  await myTracks.refresh();
  const row = myTracks.of(id);
  const t = tracks.list().tracks.find((o) => o.id === id);
  const now = builder.shown();
  if (!row || !t?.pub || now.id !== id || now.edits !== before) return;
  if (!inBuilder() || document.body.dataset.dialog) return;
  if (row.code === t.pub) {
    // Checkpoints the answer brought are put on an untouched grid.
    const entry = writeLayers(t.track, t.mode) === cut || now.changed ? null : builtEntry({ id });
    if (entry) builder.redraw(entry);
    return;
  }
  // The newest layout saved beside an older copy: the older one stays.
  if (tracks.list().tracks.some((o) => o.id !== id && o.code === row.code)) return;
  if (t.code !== t.pub || now.changed) return void tell(NEWER);
  const updated = tracks.update(id, row.code, row.layers);
  if (!updated.ok) return;
  if (updated.cleared) timesCleared();
  published.markPublished(row.code);
  owners.set(row.code, account.get().id, { yours: true });
  tracks.adopt(row.code, row.name, id);
  myTracks.forget();
  const entry = builtEntry({ id });
  if (entry) builder.redraw(entry);
  builder.note("Updated to the latest version");
};
/** The builder opens here next time, after a reload too. @param {import("./game/builder.js").BuiltRef | undefined} built */
const rememberBuilt = (built) => {
  settings = { ...settings, built };
  saved.set({ built });
};
/**
 * Show a track in the builder, or an empty grid; a built-in one is given with its code.
 * @param {{ id?: string, code?: string | null, name: string, mode: Mode, track: Track } | null} entry
 */
const build = (entry) => {
  rememberBuilt(entry?.id ? { id: entry.id } : entry?.code ? { code: entry.code } : undefined);
  updateNotice.cancel();
  builder.open(entry);
  // Behind the builder: the table and the track, without gates.
  showTrack(entry?.track ?? emptyTrack(settings.table), false);
};
/** The last raced track, when the phone has it: what a lobby is created with. */
const lastOwn = () => loopWhere((c) => c.code === lastRaced().code);
/** The built-in tracks as the builder and the picker know them. */
const BUILT_INS = TRACKS.map((t) => ({ ...t, code: CODES.get(t.id) ?? null, valid: true }));
/**
 * A saved track as itself, a built-in one as an unsaved copy under a random free name (spec 10-04),
 * or null when the reference points to nothing.
 * @param {import("./game/builder.js").BuiltRef | null} ref
 */
const builtEntry = (ref) => {
  const found = findBuilt(ref, tracks.list().tracks, BUILT_INS);
  if (!found) return null;
  if ("saved" in found) return found.saved;
  const { code, mode, track } = found.builtIn;
  return { code, mode, track, name: tracks.freeName(nameRandom) };
};
onTap($("#track-editor"), () => {
  if (guarded() || document.body.dataset.screen !== "home" || document.body.dataset.dialog) return;
  lobbyScreen.drop();
  build(builtEntry(settings.built ?? null));
});

// The main menu's Race tile and the Race screen's way back.
onTap($("#home-race"), () => {
  if (guarded() || document.body.dataset.screen !== "home" || document.body.dataset.dialog) return;
  lobbyScreen.drop();
  toMenu();
});
onTap($("#race-back"), () => {
  if (guarded() || document.body.dataset.screen !== "menu" || document.body.dataset.dialog) return;
  toHome();
});

// The race. A test drive from the builder saves no best time and goes back to the builder.
/** @type {ReturnType<typeof createRace> | null} */
let race = null;
/** @type {RaceSetup | null} */
let setup = null;
let paused = false;
/**
 * The driving buttons show when asked for, or on a touch screen when left on Auto; otherwise the
 * keyboard drives and the hint shows.
 */
const showPad = () => {
  const touch = matchMedia("(pointer: coarse)").matches;
  const buttons = settings.controls === "always" || (settings.controls === "auto" && touch);
  document.body.dataset.pad = buttons ? "touch" : "keys";
};
/** @param {boolean} on */
const setPaused = (on) => {
  paused = on;
  if (on) {
    fadeIn("paused");
    showPauseButtons();
  }
  document.body.toggleAttribute("data-paused", on);
  // Auto is checked again on resume, so a change made from the pause menu shows at once.
  if (!on) showPad();
  // Behind the pause menu nothing can be reached with Tab.
  for (const el of document.querySelectorAll("#pause, .pad.race-only")) {
    /** @type {HTMLElement} */ (el).inert = on;
  }
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
};
/** The ghost to race against, and the recording of this run, while a race that keeps ghosts runs. */
/** @type {import("./game/ghost.js").Ghost | null} */
let ghost = null;
/** @type {ReturnType<typeof createRecorder> | null} */
let recorder = null;
/** A board ghost to race against, kept in memory only, and the board it came from (spec 09-02). */
/** @type {{ code: string, laps: number, at: [number, number] | null, time: number, samples: Int16Array, name: string } | null} */
let boardGhost = null;
/** The board ghost of this race, moved onto this race's layout. */
/** @type {import("./game/ghost.js").Ghost | null} */
let rival = null;
/** The racer whose board ghost this race has, or null when it has none. @type {string | null} */
let rivalName = null;
/**
 * The ghost drawn: a leaderboard ghost picked for the race, the player's own best run, or none.
 * Kept in memory; only on or off is saved, and a reload starts on the player's own best run.
 * @type {import("./game/ghost.js").GhostChoice}
 */
let ghostChoice = settings.ghost ? "own" : "off";
/** No buttons held: what a live race's car is given while its menu is open. */
const IDLE = { left: false, right: false, gas: false, brake: false };
/** The pause panel's Leaderboard and Ghost buttons: only where the race has a board and a ghost. */
const showPauseButtons = () => {
  // A tournament race has no ghost and no Restart (spec 31-02): the style sheet hides Restart, whose
  // `hidden` is the live race's.
  document.body.toggleAttribute("data-cup", Boolean(setup?.cup));
  $("#pause-board").hidden = !setup?.board || Boolean(setup.cup);
  const own = $("#pause-ghost");
  own.hidden = !setup?.ghost || Boolean(setup.cup);
  own.textContent = ghostLabel({ choice: ghostChoice, boardName: rivalName });
};
/** The tyre marks of this race. */
let marks = createMarks();
/** The tracks brought out of spills in this race. @type {ReturnType<typeof createSpillTracks> | null} */
let spillTracks = null;
/** The computer's cars of this race, or null when it has none (spec 16-02). */
/** @type {ReturnType<typeof createOpponents> | null} */
let computer = null;
/** Their cars as the scene takes them, made once for the race. */
/** @type {import("./game/drive.js").DriveState[]} */
let computerCars = [];
/**
 * Who is braking (spec 29-02) and, of those, who is backing up, filled in place: the player's car
 * follows the input of the last step, so a pause keeps it and a menu over a live race, which gives
 * no input, puts it out.
 */
const brakes = {
  car: false,
  computer: /** @type {boolean[]} */ ([]),
  back: { car: false, computer: /** @type {boolean[]} */ ([]) },
};
/** The computer's lights as its cars are braking now: none once the player has finished. */
const computerBrakes = () => {
  brakes.computer.length = brakes.back.computer.length = computer?.controls.length ?? 0;
  const over = race?.state.phase === "finished";
  for (let i = 0; i < brakes.computer.length; i++) {
    brakes.computer[i] = !over && Boolean(computer?.controls[i].brake);
    brakes.back.computer[i] = brakes.computer[i] && computerCars[i].speed < 0;
  }
};
/** The hits of this race, or null when collision does not act in it (spec 23-02). */
/** @type {ReturnType<typeof createContacts> | null} */
let contacts = null;
/** The cups and cereal of this race (spec 27-03), and the cars among them this step. */
/** @type {ReturnType<typeof createObjects> | null} */
let objects = null;
/** The random boosts of this race (spec 30-03). @type {ReturnType<typeof createPickups> | null} */
let pickups = null;
/** @type {(import("./game/objects.js").Car & { boost: () => void })[]} */
let riders = [];
/** The cups and loops as the scene takes them each frame, filled in place. */
const solidShown = {
  list: /** @type {readonly import("./game/objects.js").Thing[]} */ ([]),
  moved: 0,
};
/** @param {NonNullable<typeof objects>} now */
const solidNow = (now) => {
  solidShown.list = now.objects();
  solidShown.moved = now.moved();
  return solidShown;
};
/** @type {typeof riders} */
const racing = [];
/** The finished race's place among its cars, or null when there is none to show. @type {number | null} */
let place = null;
/** One step of the race, recorded when this run may become the ghost. @param {import("./game/drive.js").Controls} input */
const advance = (input) => {
  if (!race) return;
  // The computer's cars stop where they are when the player finishes.
  const over = race.state.phase === "finished";
  race.step(input);
  brakes.car = input.brake && race.state.phase !== "finished";
  brakes.back.car = brakes.car && race.state.car.speed < 0;
  if (!over) computer?.step();
  // Every car has driven: now they hit each other. Never once the player has finished.
  if (contacts && computer && race.state.phase === "racing")
    bump(contacts, race, computer, currentCar());
  // In a live race only the player's own car takes a push (spec 23-04).
  else if (contacts && setup?.live)
    bumpLive(contacts, race, liveRace.others(performance.now()), currentCar());
  // Only cars that are racing touch the cups and cereal; in a live race only the player's own.
  racing.length = 0;
  for (const [i, car] of riders.entries()) {
    const state = i === 0 ? race.state : computer?.states[i - 1];
    if (state?.phase === "racing") racing.push(car);
  }
  objects?.step(racing);
  pickups?.step(racing, race.state.time);
  recorder?.record(race.state);
  if (race.state.car.sliding && race.state.phase === "racing")
    marks.add(race.state.car, race.state.time);
  if (race.state.phase === "racing") spillTracks?.step(race.state.car, race.state.time);
};
/** The picked board ghost, moved onto a race's layout, or null if none is picked for its track. @param {RaceSetup} next */
const rivalFor = (next) => {
  const bg = boardGhost;
  if (!bg || next.board?.code !== bg.code || next.board.laps !== bg.laps) return null;
  return {
    time: bg.time,
    samples: bg.at
      ? shiftSamples(bg.samples, next.at.x - bg.at[0], next.at.y - bg.at[1])
      : bg.samples,
  };
};
/**
 * A race's track with the waypoints its code has now, so Race again and Restart take a change
 * (spec 21-05). A test drive has the grid's, a live race the lobby's.
 * @param {RaceSetup} next
 */
const waypointsNow = (next) => {
  if (next.fromBuilder || next.live || next.cup) return next.track;
  const code = trackId(next.track, next.mode);
  if (code === null) return next.track;
  const read = readLayers(next.track, next.mode, currentLayers(code));
  return read.ok ? read.track : next.track;
};
/** A lap track's tiles in race order. @param {Track} track */
const gridPath = (track) => {
  const found = checkTrack(track, "laps");
  if (!found.ok) throw new Error("This track cannot be raced");
  return found.path;
};
/**
 * The hits of a race about to start, or null when collision does not act in it: in a live race the
 * room's choices (spec 23-04), against the computer the player's own.
 * @param {RaceSetup} next
 */
const contactsFor = (next) => {
  const chosen = next.live
    ? next.contact
    : !next.fromBuilder && (next.cup || settings.opponents) && settings.collision
      ? settings
      : null;
  return chosen ? createContacts(HIT_STRENGTHS[chosen.hits], SKID_STEPS[chosen.skid]) : null;
};
// Back from the background, a car now over this one must not shove it: the contacts start afresh.
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && setup?.live && contacts) contacts = contactsFor(setup);
});
/** @param {RaceSetup} entry */
const start = (entry) => {
  const next = { ...entry, track: waypointsNow(entry) };
  setup = next;
  updateNotice.cancel();
  showPad();
  keys.releaseKeys();
  // The choices are read here, so a change made while paused waits for the next start.
  const { cup: entered } = next;
  const count = entered ? entered.count : next.fromBuilder || next.live ? 0 : settings.opponents;
  // Whether collision acts is fixed here, not read again at the finish (spec 23-02).
  contacts = contactsFor(next);
  // Against the computer a lap race starts on the grid (spec 23-06), and a live race on the
  // place the server drew (spec 23-04).
  const playerPlace = entered
    ? entered.playerPlace
    : next.live
      ? next.place
      : count && next.mode === "laps"
        ? startPlace({
            start: settings.start,
            count,
            path: gridPath(next.track),
            random: startDraw,
            track: next.track,
            mode: next.mode,
          })
        : undefined;
  race = createRace({
    track: next.track,
    mode: next.mode,
    laps: next.laps,
    car: currentCar(),
    world,
    place: playerPlace,
  });
  // The best run so far plays beside this one; this one is recorded to maybe replace it.
  // One that misses a gate is not shown.
  ghost =
    next.ghost && !entered && storedFits(next.ghost) ? ghosts.start(next.ghost, next.at) : null;
  recorder = next.ghost && !contacts ? createRecorder() : null;
  rival = entered ? null : rivalFor(next);
  // Leaderboard is a choice only while this race has that ghost.
  if (ghostChoice === "board" && !rival) ghostChoice = "own";
  rivalName = rival && boardGhost ? boardGhost.name : null;
  marks = createMarks();
  spillTracks = createSpillTracks(next.track);
  computer = count
    ? createOpponents({
        track: next.track,
        mode: next.mode,
        laps: next.laps,
        car: currentCar(),
        world,
        count,
        level: entered?.level ?? settings.level,
        playerPlace,
        places: entered?.places,
      })
    : null;
  computerCars = computer?.states.map((s) => s.car) ?? [];
  brakes.car = brakes.back.car = false;
  computerBrakes();
  objects = createObjects(next.track, next.mode, currentCar());
  pickups = createPickups(
    next.track,
    next.mode,
    trackId(next.track, next.mode) ?? "",
    currentCar(),
  );
  const drivers = computer;
  riders = [
    { state: race.state.car, push: race.push, boost: race.boost },
    ...computerCars.map((state, slot) => ({
      state,
      push: (/** @type {import("./game/collision.js").Push} */ by) => drivers?.push(slot, by),
      boost: () => drivers?.boost(slot),
    })),
  ];
  place = null;
  $("#finish-place").hidden = true;
  // A live race draws the player in the look the lobby gave (spec 15-03), never saved as their own.
  showTrack(next.track, true, next.look ? makeCar(next.look) : undefined, count, next.mode);
  for (const el of document.querySelectorAll("[data-to-menu]")) {
    el.textContent = next.fromBuilder ? "Builder" : "Menu";
  }
  setPaused(false);
  screen("race");
};
const leave = () => {
  if (liveRace.active()) {
    liveRace.leave();
    lobbyScreen.release();
    toHome();
    return;
  }
  // A second tap on Menu, after a live race has been left, does nothing.
  if (setup?.live && document.body.dataset.screen === "home") return;
  // Quitting a race from the pause menu is a try; Menu on the finish panel is not, it was counted.
  if (document.body.dataset.screen === "race" && race?.state.phase !== "finished") countTry();
  // Leaving a tournament goes to the Race screen.
  if (cup.active()) toMenu();
  else if (setup?.fromBuilder) {
    race = null;
    setPaused(false);
    screen(testDrive);
  } else if (document.body.dataset.screen === "finish" && setup?.code) {
    // The Race screen shows the track and laps just raced (spec 19-07).
    openRace({
      code: setup.code,
      mode: setup.mode,
      laps: setup.laps,
      name: setup.name ?? undefined,
    });
  } else toMenu();
};
/** @param {NonNullable<typeof race>} done */
const finish = (done) => {
  const { time, lapTimes, mode } = done.state;
  // A time is kept only if the waypoints did not change while it was run; those kept beside the
  // code's times are this run's.
  let keep = true;
  // With collision no time is saved, nor the track's waypoints touched (spec 23-02).
  const code = setup?.best && !contacts ? trackId(setup.track, setup.mode) : null;
  if (setup && code !== null) {
    keep = routeOf(currentLayers(code)) === routeOf(writeLayers(setup.track, setup.mode) ?? "");
    // An online track's waypoints are the server's: a time on them keeps them so.
    const online = !BUILT_INS.some((t) => t.code === code) && !savedFor(code);
    if (keep && tracks.setTimesLayers(code, setup.track, setup.mode, online)) timesCleared();
  }
  const { best, isNew } =
    setup?.best && keep && !contacts
      ? bests.finish(setup.best, time)
      : { best: setup?.best && contacts ? bests.get(setup.best) : null, isNew: false };
  // Its own comparison with what is stored: saved even if the best time could not be.
  const run = setup?.ghost ? recorder?.samples(time) : null;
  if (setup?.ghost && run && keep) {
    ghosts.finish(setup.ghost, time, run, setup.at, { stale: !storedFits(setup.ghost) });
  }
  $("#finish-track").textContent = setup?.name ?? "";
  $("#finish-time").textContent = formatTime(time);
  // A tournament places the computer's cars at once (spec 31-02).
  const tour = setup?.cup && computer ? cup.finished(time, computer) : null;
  place = computer ? finishPlace(time, computer.states) : null;
  $("#finish-place").hidden = place === null;
  $("#finish-collision").hidden = !contacts;
  if (place !== null)
    $("#finish-place dd").textContent =
      `${["1st", "2nd", "3rd", "4th"][place - 1]} of ${computerCars.length + 1}`;
  const lap = $("#finish-lap");
  // A best that is the time itself is not said twice.
  lap.hidden = mode !== "laps" || formatTime(Math.min(...lapTimes)) === formatTime(time);
  $("#finish-lap dd").textContent = formatTime(Math.min(...lapTimes));
  const bestRow = $("#finish-best");
  bestRow.hidden = best === null || formatTime(best) === formatTime(time);
  $("#finish-best dd").textContent = best === null ? "" : formatTime(best);
  $("#new-best").hidden = !isNew;
  finishBoard.hidden = true;
  finishRules.hidden = true;
  screen("finish");
  fadeIn("finish");
  // Confetti behind the panel, bigger for a new best; none after a test drive or with "reduce motion".
  // The last race of a tournament has confetti only for the winner.
  if (!setup?.fromBuilder && (!tour?.last || tour.won)) celebrate(isNew);
  // Update reloads the page, which would lose the builder's unsaved tiles: no notice after a test drive.
  // Nor during a tournament: the reload would drop it.
  const noticeShown =
    setup?.fromBuilder || tour ? Promise.resolve(false) : updateNotice.show("finish");
  if (setup?.fromBuilder) return;
  // A finish is a try; it goes with this race's end, with a new best if there is one.
  countTry();
  const raced = setup?.code;
  // Every finished race counts toward the guest Account screen, shown once after the 8th; with
  // Sync on, a new best goes to the server.
  const { races, panel } = account.get();
  account.set({ races: races + 1 });
  // The Account screen waits for an ordinary race while a tournament runs.
  const eighth = !tour && !panel && races + 1 >= PANEL_AFTER;
  if (eighth) account.set({ panel: true });
  if (eighth && isGuest(account.get())) openAccount("panel");
  else {
    const done = setup;
    const upload = sync.pump();
    // The record is asked again once this race's time has been sent.
    if (raced) records.raced(raced, upload);
    // No board and no publish question in a tournament.
    if (tour) {
      void openLink();
      return;
    }
    void upload.then(async () => {
      // A race on other rules shows the message in place of the board.
      if (await showRulesMessage(done, noticeShown)) return;
      await showFinishBoard(done);
      if (isNew && done) await askToPublish(done);
    });
  }
};
/**
 * After the first best time on a track the player saved, asked once per track (spec 09-06).
 * @param {RaceSetup} done
 */
const askToPublish = async (done) => {
  const code = done.code;
  if (code === null || done.fromBuilder || BUILT_IN_CODES.has(code)) return;
  if (!isSyncing(account.get()) || published.asked(code)) return;
  const t = savedFor(code);
  if (!t || t.from === "link") return;
  // A changed track of a published one: whose it is decides what to ask.
  if (t.pub && t.pub !== code && publishing.yours(t.id) === null) await publishing.askOwner(t.id);
  const { publish } = publishing.actions(t.id);
  const version = publish === "version";
  if (!publish || (version && publishing.yours(t.id) === null)) return;
  if (setup !== done || document.body.dataset.screen !== "finish") return;
  published.markAsked(code);
  const name = savedFor(code)?.name ?? t.name;
  const question = !version
    ? "Publish this track? Anyone can then race it on its leaderboard"
    : t.pub && myTracks.stale(t.pub)
      ? "This replaces a newer version. Publish?"
      : `Publish the new version of ${name}? It starts an empty board`;
  if (!(await ask(question, "Publish", "Not now"))) return;
  const text = await publishing.publish(t.id, null, { asked: true });
  if (text !== null) void tell(text);
};
const finishBoard = $("#finish-board");
const finishRules = $("#finish-rules");
/**
 * A race on other rules than the server's sends nothing (spec 09-02): the card says to update when
 * a newer game is live, and otherwise that the leaderboard is not available.
 * Answers whether the rules differ, so the board is left out.
 * @param {RaceSetup | null} done @param {Promise<boolean>} noticeShown
 * @returns {Promise<boolean>}
 */
const showRulesMessage = async (done, noticeShown) => {
  const rules = sync.status().rules;
  if (!done?.board || !isSyncing(account.get()) || !rules || rules === "ok") return false;
  if (rules === "old-game" && (await noticeShown)) return true;
  if (setup === done && document.body.dataset.screen === "finish") finishRules.hidden = false;
  return true;
};
/**
 * A race on any track with a code that reached Go is a try, when Sync is on: a finish, quit or
 * restart (spec 09-06: a player's track counts like a built-in one). The builder's test drive has
 * no code and counts nothing.
 */
const countTry = () => {
  if (setup?.code && race && race.state.phase !== "countdown") {
    sync.countTry(setup.code, setup.mode, setup.laps);
  }
};
/** With Sync on, the board of the track just raced, after the new best has been sent. @param {RaceSetup | null} done */
const showFinishBoard = async (done) => {
  finishBoard.hidden = true;
  if (!done?.board || !isSyncing(account.get())) return;
  const board = await sync.board(done.board.code, done.board.laps);
  // Gone if the player already left the finish panel.
  if (!board.ok || board.top.length === 0 || document.body.dataset.screen !== "finish") return;
  if (setup !== done) return;
  fillRows($("#finish-board-rows"), board, account.get().name, { limit: 3 });
  finishBoard.hidden = false;
};

/** The built-in tracks' codes: published from the first start, with no author. */
const BUILT_IN_CODES = new Set(CODES.values());

const raceChosen = () => {
  const c = choice();
  if (document.body.dataset.screen !== "menu" || !c.valid) return;
  const raceLaps = c.mode === "laps" ? laps : 1;
  // Best times and ghosts are kept under the track's code (spec 10-03).
  const code = c.code;
  if (code) {
    const layers = currentLayers(code);
    const last = {
      code,
      mode: c.mode,
      laps: raceLaps,
      name: c.name,
      kept: c.saved,
      ...(layers ? { layers } : {}),
    };
    settings = { ...settings, last };
    saved.set({ last });
  }
  const best = shipped && code ? bestKey(code, c.mode, raceLaps) : null;
  const ghost = shipped && code ? ghostKey(code, c.mode, raceLaps) : null;
  start({
    track: c.track,
    mode: c.mode,
    laps: raceLaps,
    name: c.name,
    best,
    ghost,
    at: boxOf(c.track),
    board: shipped && code ? { code, laps: raceLaps } : null,
    code: shipped ? code : null,
    fromBuilder: false,
  });
};
onTap(go, () => {
  if (!document.body.dataset.dialog) raceChosen();
});

/** The leaderboard ghost picked, for its own track and laps, or null. */
const pickedGhost = () => boardGhost;
/** Forget the picked ghost, also in a paused race, which goes back to the player's own best run. */
const clearGhost = () => {
  boardGhost = null;
  rival = null;
  rivalName = null;
  if (ghostChoice === "board") ghostChoice = "own";
  showPauseButtons();
};
/** Keep a ghost picked from the pause menu and go on with the race. @param {NonNullable<typeof boardGhost>} ghost */
const resumeWithGhost = (ghost) => {
  if (!setup?.board) return;
  boardGhost = ghost;
  chooseGhost("board");
  // The ghost plays from the race's own clock.
  rival = rivalFor(setup);
  rivalName = ghost.name;
  showPauseButtons();
  setPaused(false);
};
/**
 * Show a track on the Race screen, from anywhere but a race; with none, the last one raced.
 * A ghost given is picked, with My ghost on; `start` races at once; `message` goes on the screen.
 * @param {{ code?: string, mode?: Mode, laps?: number, name?: string, start?: boolean,
 *   message?: string, ghost?: { time: number, samples: Int16Array, at: [number, number] | null,
 *   name: string } | null }} [what]
 */
const openRace = (what = {}) => {
  if (document.body.dataset.screen === "race") return;
  if (document.body.dataset.screen !== "menu") {
    lobbyScreen.drop();
    toMenu();
  }
  const last = lastRaced();
  const { code, laps: n, name } = what.code ? { laps: last.laps, ...what } : last;
  setShown({ code: /** @type {string} */ (code), laps: /** @type {number} */ (n), name });
  if (what.ghost) {
    boardGhost = { ...what.ghost, code: /** @type {string} */ (choice().code), laps };
    chooseGhost("board");
  }
  shownKey = "";
  showChoice();
  if (what.message) say(what.message);
  if (what.start) raceChosen();
};

// Change track opens the picker (spec 19-01): a card becomes the track shown.
const {
  openPicker,
  closePicker,
  redraw: redrawPicker,
} = createPicker({
  world: () => world,
  builtIn: () => BUILT_INS,
  saved: () => choices.filter((c) => c.saved).map((c) => ({ ...c, id: c.key.slice(6) })),
  isPublished: (code) => published.published(code),
  onServer: () => myTracks.missing(),
  best: (code, n) => bests.get(bestKey(code, "laps", n)),
  syncing: () => isSyncing(account.get()),
  player: () => account.get().id,
  find: (query) => sync.find(query),
  authors: () => sync.authors(),
  guarded: () => guarded(),
  opened: () => {
    keys.releaseAll();
    $("#menu").inert = true;
    shutBuilder(true);
    $("#lobby").inert = true;
    $("#tournament").inert = true;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    guardUntil = performance.now() + TAP_GUARD;
  },
  closed: () => {
    $("#tournament").inert = false;
    $("#lobby").inert = false;
    shutBuilder(false);
    // Over the lobby room, the room comes back and the menus stay shut.
    if (tourSetup.isOpen()) {
      document.body.dataset.dialog = "tournament";
    } else if (lobbyScreen.isOpen()) {
      document.body.dataset.dialog = "lobby";
      lobbyScreen.hush();
    } else {
      $("#menu").inert = false;
    }
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    guardUntil = performance.now() + TAP_GUARD;
  },
});
const changeTrack = () => {
  const c = choice();
  const source = c === foreign ? "online" : c.saved ? "mine" : "builtIn";
  openPicker({
    tabs: ["builtIn", "mine", "online"],
    tab: source,
    laps,
    chosen: { source, id: c.saved ? c.key.slice(6) : null, code: c.code, laps },
    resume: true,
    onPick: (picked) => {
      const key = picked.source === "mine" ? `saved:${picked.id}` : null;
      if (picked.source === "online") {
        if (picked.code !== null && picked.laps !== null) {
          setShown({ code: picked.code, laps: picked.laps, name: picked.name });
        }
      } else {
        chosen = key ?? loopWhere((o) => !o.saved && o.code === picked.code)?.key ?? chosen;
      }
      showChoice();
    },
    onBack: () => showChoice(),
  });
};
/** The builder's Open: the picker over the builder. @param {{ id: string | undefined, code: string | null }} open the track on the grid */
const pickForBuilder = ({ id, code }) => {
  readChoices();
  const builtIn = id === undefined && BUILT_INS.some((t) => t.code === code);
  const source = id === undefined ? "builtIn" : "mine";
  const n = lastRaced().laps;
  void myTracks.refresh();
  openPicker({
    tabs: ["builtIn", "mine"],
    tab: source,
    laps: n,
    chosen: id !== undefined || builtIn ? { source, id: id ?? null, code, laps: n } : null,
    allowUnfinished: true,
    server: true,
    // The Race screen's online list stays as it was.
    resume: true,
    onPick: (picked) => {
      if (picked.onServer) return takeMine(/** @type {string} */ (picked.code));
      // Gone meanwhile: the grid stays as it was.
      const entry = builtEntry(
        picked.source === "mine" ? { id: picked.id ?? "" } : { code: picked.code ?? "" },
      );
      if (entry) build(entry);
    },
    onBack: () => {},
  });
};
/** A track of mine picked from the server: saved on the device, then opened. @param {string} code */
const takeMine = (code) => {
  const result = myTracks.take(code);
  if (!result.ok) {
    void tell(
      result.reason === "full"
        ? "The list is full: delete a track to save another"
        : "Could not save on this phone",
    );
    return;
  }
  const entry = builtEntry({ id: result.id });
  if (entry) build(entry);
};
/**
 * The room's Change track or Suggest (spec 19-05): the picker over the room.
 * @param {{ code: string, laps: number, onPick: (code: string) => void }} room
 */
const pickForRoom = ({ code, laps: n, onPick }) => {
  readChoices();
  const builtIn = BUILT_INS.some((t) => t.code === code);
  const saved = tracks.list().tracks.find((t) => t.code === code);
  const source = !builtIn && saved ? "mine" : "builtIn";
  openPicker({
    tabs: ["builtIn", "mine"],
    tab: source,
    laps: n,
    // A track this phone lacks outlines no card.
    chosen: builtIn || saved ? { source, id: saved?.id ?? null, code, laps: n } : null,
    // The Race screen's online list stays as it was.
    resume: true,
    onPick: (picked) => {
      if (picked.code !== null) onPick(picked.code);
    },
    onBack: () => {},
  });
};
onTap($("#change-track"), () => {
  if (guarded() || document.body.dataset.screen !== "menu" || document.body.dataset.dialog) return;
  changeTrack();
});

// Race against (spec 19-02): the computer's cars, and the player's own or a picked ghost.
const pickedHere = () => {
  const ghost = pickedGhost();
  return ghost && ghost.code === choice().code && ghost.laps === laps ? ghost.name : null;
};
const against = createAgainst({
  settings: () => settings,
  picked: pickedHere,
  guarded,
  onChange: (patch) => {
    settings = { ...settings, ...patch };
    saved.set(patch);
  },
  onGhost: (on) => chooseGhost(on ? (pickedHere() !== null ? "board" : "own") : "off"),
  onClear: clearGhost,
  onDone: () => closeAgainst(),
});
const openAgainst = () => {
  keys.releaseAll();
  against.show();
  $("#menu").inert = true;
  document.body.dataset.dialog = "against";
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  guardUntil = performance.now() + TAP_GUARD;
};
const closeAgainst = () => {
  if (document.body.dataset.dialog !== "against") return;
  delete document.body.dataset.dialog;
  $("#menu").inert = false;
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  guardUntil = performance.now() + TAP_GUARD;
  // My ghost turned on may want the ghost brought up to date.
  showChoice();
};
onTap($("#open-against"), () => {
  if (guarded() || document.body.dataset.screen !== "menu" || document.body.dataset.dialog) return;
  openAgainst();
});
// Race again and Restart act only while their own screen shows, so a double tap starts one race.
// The tournament against the computer (spec 31-02).
const cup = createCup({
  start: (track, name, raceLaps, grid) => {
    const code = trackId(track, "laps");
    if (code === null) return;
    start({
      track,
      mode: "laps",
      laps: raceLaps,
      name,
      best: shipped ? bestKey(code, "laps", raceLaps) : null,
      ghost: shipped ? ghostKey(code, "laps", raceLaps) : null,
      at: boxOf(track),
      board: shipped ? { code, laps: raceLaps } : null,
      code: shipped ? code : null,
      fromBuilder: false,
      cup: grid,
    });
  },
  showCard: () => {
    race = null;
    setPaused(false);
    updateNotice.cancel();
    screen("tour");
  },
  guarded,
  random: () => Math.random(),
  world: () => world,
});
/** @param {string} name @param {string} code an id the phone can read @returns {import("./game/tournament.js").Chosen} */
const chosenTrack = (name, code) => ({
  name,
  code: plainCode(code),
  layers: routeOf(currentLayers(code)),
  surfaces: surfacesOf(code),
});
const tourSetup = createTournamentSetup({
  settings: () => readSetup(settings.tournament),
  onChange: (patch) => {
    const tournament = { ...readSetup(settings.tournament), ...patch };
    settings = { ...settings, tournament };
    saved.set({ tournament });
  },
  guarded,
  world: () => world,
  builtIn: () =>
    BUILT_INS.filter((t) => t.mode === "laps").map((t) => ({
      name: t.name,
      code: plainCode(/** @type {string} */ (t.code)),
      layers: "",
      surfaces: surfacesOf(/** @type {string} */ (t.code)),
    })),
  mine: () =>
    choices
      .filter((c) => c.saved && c.valid && c.mode === "laps" && c.code !== null)
      .map((c) => chosenTrack(c.name, /** @type {string} */ (c.code))),
  fresh: (seed, length, road) => {
    const track = generateLap(seed, emptyTrack(), { length, road });
    const id = /** @type {string} */ (trackId(track, "laps"));
    return {
      name: "New track",
      code: plainCode(id),
      layers: routeOf(writeLayers(track, "laps") ?? ""),
      surfaces: surfacesOf(id),
    };
  },
  pick: (raceLaps, onPick) => {
    readChoices();
    openPicker({
      tabs: ["builtIn", "mine", "online"],
      tab: "builtIn",
      laps: raceLaps,
      chosen: null,
      resume: true,
      // The laps of an online card are not taken: the tournament has its own.
      onPick: (picked) => {
        if (picked.code !== null && readTrackId(picked.code).ok) {
          onPick(chosenTrack(picked.name, picked.code));
        }
      },
      onBack: () => {},
    });
  },
  random: () => Math.random(),
});
/** Where the tournament setup was opened from: the main menu or the friends' room. */
let setupOver = "menu";
const closeTournament = () => {
  if (document.body.dataset.dialog !== "tournament") return;
  tourSetup.close();
  backTo(setupOver);
  if (setupOver === "room") lobbyScreen.hush();
  else $("#menu").inert = false;
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  guardUntil = performance.now() + TAP_GUARD;
};
onTap($("#open-tournament"), () => {
  if (guarded() || document.body.dataset.screen !== "menu" || document.body.dataset.dialog) return;
  keys.releaseAll();
  readChoices();
  $("#menu").inert = true;
  setupOver = "menu";
  document.body.dataset.dialog = "tournament";
  tourSetup.open({
    computer: true,
    label: "Start",
    confirm: (chosen) => {
      const { opponents, level } = readSetup(settings.tournament);
      closeTournament();
      cup.begin(chosen, { opponents, level });
    },
    back: closeTournament,
  });
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  guardUntil = performance.now() + TAP_GUARD;
});
onTap($("#cup-done"), () => {
  if (!guarded() && document.body.dataset.screen === "finish") toMenu();
});
/** Menu on a tournament's screens drops it, after asking. */
const leaveCup = async () => {
  if (guarded() || document.body.dataset.dialog) return;
  if (await ask("Leave the tournament?", "Leave", "Cancel")) leave();
};
onTap($("#again"), () => setup && document.body.dataset.screen === "finish" && start(setup));
// Restart and Menu on the pause panel ask first (spec 09-04); Cancel changes nothing.
const restartRace = () => {
  if (!setup) return;
  countTry();
  start(setup);
};
onTap($("#restart"), async () => {
  if (!setup || !paused) return;
  if (await ask("Restart this race?", "Restart", "Cancel")) restartRace();
});
const leaveAsked = async () => {
  const question = setup?.cup ? "Leave the tournament?" : "Leave the race?";
  if (paused && (await ask(question, "Leave", "Cancel"))) leave();
};
onTap($("#pause"), () => setPaused(true));
onTap($("#resume"), () => setPaused(false));
for (const el of document.querySelectorAll("[data-to-menu]")) {
  if (el.closest("#paused")) onTap(el, leaveAsked);
  else onTap(el, () => (cup.active() ? void leaveCup() : leave()));
}
// The Ghost button steps through leaderboard (when one is picked), personal best and off; on or off
// is kept (spec 09-04, issue #150).
/** @param {import("./game/ghost.js").GhostChoice} choice */
const chooseGhost = (choice) => {
  ghostChoice = choice;
  const on = choice !== "off";
  if (on !== settings.ghost) {
    settings = { ...settings, ghost: on };
    saved.set({ ghost: on });
  }
  showPauseButtons();
};
onTap($("#pause-ghost"), () => {
  if (paused) chooseGhost(nextGhost(ghostChoice, rival !== null));
});

// Landscape only. Turning to portrait or hiding the tab pauses a race; it waits on the pause menu.
const portrait = () => innerHeight > innerWidth;
const pauseRace = () => {
  // A spectator has no pause panel: it has buttons.
  if (document.body.dataset.screen === "race" && !liveRace.watching()) setPaused(true);
};
const check = () => {
  notice.hidden = !portrait();
  if (portrait()) {
    pauseRace();
  }
};
addEventListener("resize", check);
// Safari's own pinch events: refusing them stops a zoom where `touch-action` does not (issue #247).
for (const type of ["gesturestart", "gesturechange"]) {
  document.addEventListener(type, (event) => event.preventDefault(), { passive: false });
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pauseRace();
});
fillMenu();
check();

// Settings: from the menu's gear or the pause menu. Back returns to whichever it came from, which
// is still there underneath; a race opened from the pause menu stays paused.
addEventListener(
  "pointerdown",
  (event) => {
    if (
      guarded() &&
      event.target instanceof Element &&
      event.target.closest(
        "#home, #menu, .builder-screen, #more, #pieces, #obstacles, #save-dialog, #confirm, #paused, #settings, #finish, #whatsnew, #car, #account, #login, #create, #board, #against, #tournament, #tour",
      )
    ) {
      event.stopPropagation();
      // A native slider would still move under the finger.
      if (event.target instanceof HTMLInputElement && event.target.type === "range") {
        event.preventDefault();
      }
    }
  },
  true,
);
const settingsScreen = createSettingsScreen({
  settings,
  guarded,
  // Applied while a handle is dragged; saved when it is let go.
  onChange: (patch) => {
    settings = { ...settings, ...patch };
    document.body.dataset.size = settings.size;
    scene.setNameSize(settings.names);
  },
  onCommit: (patch) => saved.set(patch),
  onBack: () => closeSettings(),
});
/** Leaving Settings or Account: the lobby room comes back, else no dialog. @param {string} [from] */
const backTo = (from) => {
  if (from === "room") document.body.dataset.dialog = "lobby";
  else delete document.body.dataset.dialog;
};
/** What Settings covers: unreachable with Tab while it shows. */
const behind = () => document.querySelectorAll("#home, #menu, .builder-screen, #paused, #lobby");
/**
 * @param {"menu" | "pause" | "room"} [from] Settings from the pause menu has Back only; from the
 * lobby room, Back returns to the room.
 */
const openSettings = (from = "menu") => {
  if (document.body.dataset.dialog === "settings") return;
  keys.releaseAll();
  settingsScreen.show(settings);
  $("#settings").dataset.from = from;
  for (const el of behind()) /** @type {HTMLElement} */ (el).inert = true;
  document.body.dataset.dialog = "settings";
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  guardUntil = performance.now() + TAP_GUARD;
};
const closeSettings = () => {
  if (document.body.dataset.dialog !== "settings") return;
  backTo($("#settings").dataset.from);
  for (const el of behind()) /** @type {HTMLElement} */ (el).inert = false;
  keys.releaseAll();
  showPad();
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  guardUntil = performance.now() + TAP_GUARD;
  void openLink();
};
// "What's new": from the "?" beside Account and Settings; Back and Esc return to that screen. The live
// check only runs on the real address (a local server would always say Latest), and under ?test.
const LIVE_HOST = "tabletop-racers.marcberthelette.com";
const canCheck = location.hostname === LIVE_HOST || params.has("test");
const whatsNew = createWhatsNew({ canCheck, onBack: () => closeVersion() });
const updateNotice = createUpdateNotice({ canCheck });
updateNotice.show("menu");
/** The dialogs with a "?": Back returns to the one it was opened from, or to the menu under none. */
const VERSION_FROM = [undefined, "settings", "account", "lobby"];
const openVersion = () => {
  const from = document.body.dataset.dialog;
  if (!VERSION_FROM.includes(from)) return;
  if (!from) {
    lobbyScreen.drop();
    keys.releaseAll();
    for (const el of behind()) /** @type {HTMLElement} */ (el).inert = true;
  }
  $("#whatsnew").dataset.from = from ?? "";
  document.body.dataset.dialog = "version";
  whatsNew.show();
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  guardUntil = performance.now() + TAP_GUARD;
};
const closeVersion = () => {
  if (document.body.dataset.dialog !== "version") return;
  whatsNew.hide();
  const from = $("#whatsnew").dataset.from;
  if (from) document.body.dataset.dialog = from;
  else {
    delete document.body.dataset.dialog;
    for (const el of behind()) /** @type {HTMLElement} */ (el).inert = false;
    keys.releaseAll();
    void openLink();
  }
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  guardUntil = performance.now() + TAP_GUARD;
};

// The Car screen (spec 13-03): from the "Car" row on the Account screen, since the look is kept with
// the account; each tap keeps the look, Back and Esc return to Account. A look chosen applies from the next scene shown.
/** How long after the last tap on the Car screen the look is sent. */
const LOOK_WAIT = 700;
/** @type {ReturnType<typeof setTimeout> | undefined} */
let lookTimer;
const carScreen = createCarScreen({
  look: settings.look,
  theme: settings.theme,
  // The track theme stays on the phone (spec 37-04). What shows behind is redrawn once it is worn.
  onTheme: (theme) => {
    settings = { ...settings, theme };
    saved.set({ theme });
    void wearTheme().then(redrawBehind);
  },
  onChange: (look) => {
    settings = { ...settings, look };
    saved.set({ look });
    void loadLookArt(look).then(redrawBehind);
    // Owed to the account when logged in, and sent after a short wait so quick taps send once.
    sync.lookChanged();
    clearTimeout(lookTimer);
    lookTimer = setTimeout(() => void sync.pump(), LOOK_WAIT);
  },
  onBack: () => closeCar(),
});
/** Draw again the track and car that show behind the Account screen, when it is over a menu. */
const redrawBehind = () => {
  if (["home", "menu"].includes(document.body.dataset.screen ?? "")) fillMenu();
};
const openCar = () => {
  if (document.body.dataset.dialog !== "account") return;
  document.body.dataset.dialog = "car";
  carScreen.show(settings.look, settings.theme);
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  guardUntil = performance.now() + TAP_GUARD;
};
const closeCar = () => {
  if (document.body.dataset.dialog !== "car") return;
  document.body.dataset.dialog = "account";
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  guardUntil = performance.now() + TAP_GUARD;
};
onTap($("#open-car"), openCar);

// Account (spec 07-07): from the menu or Settings, Back returns to the menu; as the guest screen
// after the 8th race, Back returns to the finish panel.
/** @param {"menu" | "panel" | "room"} from @param {string} [note] the first line the screen shows */
const openAccount = (from, note) => {
  keys.releaseAll();
  for (const el of document.querySelectorAll(
    "#settings, #finish, #home, #menu, .builder-screen, #paused, #lobby",
  )) {
    /** @type {HTMLElement} */ (el).inert = true;
  }
  document.body.dataset.dialog = "account";
  accountScreen.show({ panel: from === "panel", room: from === "room", note });
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  guardUntil = performance.now() + TAP_GUARD;
};
const closeAccount = () => {
  if (document.body.dataset.dialog !== "account") return;
  backTo($("#account").dataset.from);
  for (const el of document.querySelectorAll(
    "#settings, #finish, #home, #menu, .builder-screen, #paused, #lobby",
  )) {
    /** @type {HTMLElement} */ (el).inert = false;
  }
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  guardUntil = performance.now() + TAP_GUARD;
  void openLink();
};
/** Made once the functions it calls exist; sync reports to it after the page has loaded. */
const accountScreen = createAccountScreen({
  account,
  sync,
  guarded,
  arm: () => (guardUntil = performance.now() + TAP_GUARD),
});
/** @param {() => void} action runs once the tap guard is down */
const unguarded = (action) => () => {
  if (!guarded()) action();
};
for (const icon of document.querySelectorAll(".open-version")) {
  onTap(/** @type {HTMLElement} */ (icon), unguarded(openVersion));
}
onTap($("#open-settings"), () => openSettings("menu"));
onTap(
  $("#open-account"),
  unguarded(() => openAccount("menu")),
);
onTap($("#account-back"), unguarded(closeAccount));
// The icons move between the menu's screens: Settings and Account replace each other.
onTap(
  $("#settings-account"),
  unguarded(() => {
    const from = $("#settings").dataset.from === "room" ? "room" : "menu";
    closeSettings();
    openAccount(from);
  }),
);
onTap(
  $("#account-settings"),
  unguarded(() => {
    const from = $("#account").dataset.from === "room" ? "room" : "menu";
    closeAccount();
    openSettings(from);
  }),
);
onTap(
  $("#home-settings"),
  unguarded(() => (lobbyScreen.drop(), openSettings("menu"))),
);
onTap(
  $("#home-account"),
  unguarded(() => (lobbyScreen.drop(), openAccount("menu"))),
);
labelAccountIcon($("#home-account"), $("#home-tip"), account);
labelAccountIcon($("#open-account"), $("#account-tip"), account);
labelAccountIcon($("#settings-account"), $("#settings-tip"), account);
for (const [icon, tip] of /** @type {const} */ ([
  ["#lobby-account", "#lobby-tip"],
  ["#lobby-entry-account", "#lobby-entry-tip"],
])) {
  labelAccountIcon($(icon), $(tip), account);
  onTap(
    $(icon),
    unguarded(() => openAccount("room")),
  );
}
for (const icon of ["#lobby-settings", "#lobby-entry-settings"]) {
  onTap(
    $(icon),
    unguarded(() => openSettings("room")),
  );
}

// The leaderboard: a dialog over the menu, for the track chosen there. Race its ghost closes it and
// starts the race; the ghost stays in memory until it is cleared or the page is closed.
// The Leaderboard screen (spec 19-08), opened from the Race screen, for the track shown there, or
// from the pause menu, for the race paused.
/** @typedef {{ code: string, mode: Mode, laps: number, name: string, resume?: boolean }} BoardOf */
/** The board open now, or opened last. @type {BoardOf | null} */
let boardOf = null;
/** @param {BoardOf} of `resume` is true from the pause menu */
const openLeaderboard = (of) => {
  if (document.body.dataset.dialog || guarded()) return;
  const { code, mode, laps: n, name, resume = false } = of;
  if (resume ? !paused || !setup?.board : document.body.dataset.screen !== "menu") return;
  const read = readTrackId(code);
  if (!read.ok) return;
  boardOf = of;
  keys.releaseAll();
  $(resume ? "#paused" : "#menu").inert = true;
  document.body.dataset.dialog = "board";
  const picked = pickedGhost();
  void boardScreen.show({
    name,
    code,
    laps: mode === "laps" ? n : 1,
    track: read.track,
    aToB: mode === "aToB",
    resume,
    raced: picked !== null && picked.code === code && picked.laps === (mode === "laps" ? n : 1),
    publishable: publishableCode(code),
  });
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  guardUntil = performance.now() + TAP_GUARD;
};
const closeBoard = () => {
  if (document.body.dataset.dialog !== "board") return;
  delete document.body.dataset.dialog;
  $("#menu").inert = false;
  $("#paused").inert = false;
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  guardUntil = performance.now() + TAP_GUARD;
};
const boardScreen = createBoardScreen({
  account,
  sync,
  world: () => world,
  guarded,
  onBack: closeBoard,
  onPublish: async (code) => {
    const t = savedFor(code);
    const text = t ? await publishing.publish(t.id, null) : "Not published: try again later";
    // Publishing changes what the Race screen shows behind the board.
    if (text !== null) showChoice();
    return text;
  },
  onClear: clearGhost,
  fits: ghostFits,
  onRace: (ghost) => {
    if (!boardOf) return;
    const { code, mode, laps: n, name, resume } = boardOf;
    closeBoard();
    if (resume) return resumeWithGhost({ ...ghost, code, laps: mode === "laps" ? n : 1 });
    openRace({ code, mode, laps: n, name, ghost, start: true });
  },
});
onTap($("#open-board"), () => openLeaderboard(currentTrack()));

// Multiplayer (specs 14-03 and 14-04): the lobby screens over the main menu; the socket opens when the
// button is tapped. The live race starts from the server's `start` message.
const lobbyScreen = createLobbyScreen({
  url: () => `${apiBase.replace(/^http/, "ws")}/live`,
  name: () => account.get().name,
  look: () => settings.look,
  // Create starts with the last raced track and laps; Short loop when the phone does not have it.
  current: () => lastOwn() ?? choices[0],
  tracks: () => stops().filter((c) => c.valid && c.code !== null && c.mode === "laps"),
  // A built-in track has its default gates.
  layersOf: (code) => (BUILT_INS.some((t) => t.code === code) ? "" : routeOf(currentLayers(code))),
  laps: () => lastRaced().laps,
  say: (text) => write(homeMessage, text),
  settled: () => void openLink(),
  guarded,
  arm: () => (guardUntil = performance.now() + TAP_GUARD),
  // The race or the lobby's end: whatever the player opened over the room goes at once.
  world: () => world,
  pick: pickForRoom,
  closePicker: () => closePicker(),
  openTournament: (done) => {
    keys.releaseAll();
    readChoices();
    setupOver = "room";
    document.body.dataset.dialog = "tournament";
    tourSetup.open({
      computer: false,
      label: "Set for the room",
      confirm: (chosen) => {
        closeTournament();
        done(chosen);
      },
      back: closeTournament,
    });
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    guardUntil = performance.now() + TAP_GUARD;
  },
  closeTournament: () => closeTournament(),
  uncover: () => {
    closePicker();
    closeTournament();
    dismissQuestion();
    closeVersion();
    accountScreen.dismiss();
    closeCar();
    closeAccount();
    closeSettings();
  },
  show: () => {
    keys.releaseAll();
    $("#home").inert = true;
    $("#menu").inert = true;
    document.body.dataset.dialog = "lobby";
    guardUntil = performance.now() + TAP_GUARD;
  },
  hide: () => {
    // A live race that ends on its panel (the lobby closed, the connection lost) goes to the main menu.
    if (liveRace.active()) {
      liveRace.abandon();
      toHome();
    }
    if (document.body.dataset.dialog === "lobby") delete document.body.dataset.dialog;
    $("#home").inert = false;
    $("#menu").inert = false;
    $("#paused").inert = false;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    guardUntil = performance.now() + TAP_GUARD;
    // Once the screen is gone, so a link that waited behind it is read.
    queueMicrotask(() => void openLink());
  },
});

// A link in the address at load: read once the lobby it may have to wait for exists.
void openLink();

// The live race (spec 14-04): started by the server's `start`, it is the solo race with the lights on
// the server's clock, the other cars drawn, and the results on the finish panel.
const liveRace = createLiveRace({
  scene,
  getRace: () => race,
  start: (next) => start(next),
  toMenu: () => toHome(),
  topSpeed: () => currentCar().topSpeed * currentCar().boostSpeed,
  braking: () => brakes.car,
  unpause: () => setPaused(false),
  showFinish: () => {
    screen("finish");
    fadeIn("finish");
  },
  isFinishShown: () => document.body.dataset.screen === "finish",
  trackName: (code) => stops().find((c) => c.code === code)?.name ?? "Shared track",
  notice: (text) => lobbyScreen.notice(text),
  lostLine,
  dismiss: () => dismissQuestion(),
  celebrate: () => celebrate(false),
});
/** A spectator's Esc or tap: there is no button on the screen. */
const stopWatching = async () => {
  if (guarded() || document.body.dataset.dialog || portrait()) return;
  if (document.body.dataset.screen !== "race") return;
  guardUntil = performance.now() + TAP_GUARD;
  if (await ask("Leave the race?", "Leave", "Cancel", null, guarded)) leave();
};
// Captured, so a tap on the question's own buttons is seen while the question is still open.
addEventListener(
  "pointerdown",
  () => {
    if (liveRace.watching()) void stopWatching();
  },
  true,
);
liveHooks.onStart = (message, state) => liveRace.begin(message, state);
onTap($("#back-to-lobby"), () => liveRace.backToLobby());
onTap($("#pause-board"), () => {
  const board = setup?.board;
  if (!setup || !board) return;
  openLeaderboard({
    code: board.code,
    mode: setup.mode,
    laps: board.laps,
    name: setup.name ?? "",
    resume: true,
  });
});
onTap($("#pause-settings"), () => openSettings("pause"));

// The keyboard. One handler decides from the screen showing when the key goes down, and takes one
// action at most. Key-ups always count, so a key is never left held.
/** The button last clicked or tapped: a key press makes it match `:focus-visible`, but Tab did not reach it. @type {Element | null} */
let clicked = null;
addEventListener(
  "pointerdown",
  (event) => {
    clicked = event.target instanceof Element ? event.target.closest("button") : null;
  },
  true,
);
/** A button reached with Tab: focused, showing a focus ring, usable and on the screen. */
const reached = () => {
  const el = document.activeElement;
  return el instanceof HTMLButtonElement &&
    el !== clicked &&
    el.matches(":focus-visible") &&
    !el.disabled &&
    el.getClientRects().length > 0
    ? el
    : null;
};
/** @param {KeyboardEvent} event */
const keyDown = (event) => {
  if (
    event.ctrlKey ||
    event.altKey ||
    event.metaKey ||
    event.isComposing ||
    event.keyCode === 229
  ) {
    return;
  }
  const where = document.body.dataset.screen;
  if (event.key === "Tab") clicked = null;
  // The builder takes no keys of its own: Esc is Back there, and works on what opens over it.
  const over = document.body.dataset.dialog;
  if (inBuilder() && !over) {
    if (event.key === "Escape") {
      event.preventDefault();
      // The menu's Back asks before changes are lost.
      const back = /** @type {Record<string, string>} */ ({
        "builder-menu": "#build-menu",
        builder: "#tool-back",
        generate: "#generate-back",
        tiles: "#tiles-back",
      })[/** @type {string} */ (where)];
      if (!event.repeat && !guarded()) press($(back));
    }
    return;
  }
  if (inBuilder() && (over === "save" || over === "confirm")) return;
  // While "Turn your phone" shows no key acts, but a driving key is still noted as held, as the
  // buttons are, so a control held through the pause stays held.
  const away = portrait();
  const button = reached();
  const toggle = event.key === "Enter" || event.key === " ";
  const escape = event.key === "Escape";
  const pausing = escape || event.key.toLowerCase() === "p";

  // Enter or Space on a button reached with Tab runs that button's action.
  if (away) {
    if (where === "race" && keys.keyDown(event)) event.preventDefault();
    return;
  }
  if (toggle && button) {
    event.preventDefault();
    if (!event.repeat) press(button);
    return;
  }
  if (document.body.dataset.dialog === "settings") {
    // Esc means Back, to the screen that opened it; nothing else acts here.
    if (escape) {
      event.preventDefault();
      if (!event.repeat && !guarded()) press($("#settings-back"));
    }
    return;
  }
  if (document.body.dataset.dialog === "car") {
    if (escape) {
      event.preventDefault();
      if (!event.repeat && !guarded()) press($("#car-back"));
    }
    return;
  }
  if (document.body.dataset.dialog === "version") {
    if (escape) {
      event.preventDefault();
      if (!event.repeat && !guarded()) press($("#whatsnew-back"));
    }
    return;
  }
  // Esc is Back: a pop-up closes before the Account screen does.
  for (const [dialog, back] of /** @type {const} */ ([
    ["account", "#account-back"],
    ["login", "#login-back"],
    ["create", "#create-back"],
  ])) {
    if (document.body.dataset.dialog === dialog) {
      if (escape) {
        event.preventDefault();
        if (!event.repeat && !guarded()) press($(back));
      }
      return;
    }
  }
  const panel = document.body.dataset.dialog;
  if (panel === "more" || panel === "pieces" || panel === "obstacles") {
    if (escape) {
      event.preventDefault();
      if (!event.repeat && !guarded()) press($(`#${panel}-close`));
    }
    return;
  }
  if (document.body.dataset.dialog === "picker") {
    if (escape) {
      event.preventDefault();
      if (!event.repeat && !guarded()) press($("#picker-back"));
    }
    return;
  }
  if (document.body.dataset.dialog === "tournament") {
    if (escape) {
      event.preventDefault();
      if (!event.repeat && !guarded()) press($("#tournament-back"));
    }
    return;
  }
  if (document.body.dataset.dialog === "against") {
    if (escape) {
      event.preventDefault();
      if (!event.repeat && !guarded()) press($("#against-done"));
    }
    return;
  }
  if (document.body.dataset.dialog === "board") {
    if (escape) {
      event.preventDefault();
      if (!event.repeat && !guarded()) press($("#board-back"));
    }
    return;
  }
  if (document.body.dataset.dialog === "lobby") {
    if (escape) {
      event.preventDefault();
      if (!event.repeat && !guarded()) lobbyScreen.back();
    }
    return;
  }
  if (document.body.dataset.dialog === "confirm") {
    if (escape) {
      event.preventDefault();
      if (!event.repeat) press($("#confirm-cancel"));
    }
    return;
  }
  if (where === "tour") {
    if (escape || event.key === "Enter") {
      event.preventDefault();
      if (!event.repeat && !guarded()) {
        press($(escape ? "#tour [data-to-menu]" : "#tour-start"));
      }
    }
    return;
  }
  if (where === "race" && liveRace.watching()) {
    if (escape) {
      event.preventDefault();
      if (!event.repeat) void stopWatching();
    }
    return;
  }
  if (where === "race") {
    if (pausing) {
      event.preventDefault();
      if (!event.repeat && !guarded()) setPaused(!paused);
    } else if (keys.keyDown(event)) event.preventDefault();
    return;
  }
  if (where === "home" && escape && !savesNotice.hidden) {
    event.preventDefault();
    if (!event.repeat && !guarded()) press(renamedCard.hidden ? $("#saves-ok") : $("#renamed-ok"));
    return;
  }
  if (where === "home" && event.key === "Enter") {
    event.preventDefault();
    if (!event.repeat && !guarded() && savesNotice.hidden) press($("#home-race"));
    return;
  }
  if (where === "menu" && escape) {
    event.preventDefault();
    if (!event.repeat && !guarded()) press($("#race-back"));
    return;
  }
  if (where === "menu" && event.key === "Enter") {
    event.preventDefault();
    if (!event.repeat && !guarded() && !go.disabled) press(go);
  }
};
addEventListener("keydown", keyDown);
addEventListener("keyup", (event) => {
  keys.keyUp(event);
  // macOS sends no key-up for a key let go while Cmd is down.
  if (event.key === "Meta") keys.releaseKeys();
});
// A window that loses focus lets go of every key; it does not pause the race.
addEventListener("blur", keys.releaseKeys);

/** @type {import("./game/ghost.js").GhostPose | null} */
let ghostPose = null;
/** @type {ReturnType<typeof poseAt>} */
let rivalPose = null;
let last = 0;
let owed = 0;
let frames = 0;
/** @param {number} now */
const frame = (now) => {
  const liveNow = liveRace.frame(now);
  // A live race never waits for a menu or a turned phone: it runs from the lights time on.
  const running =
    race &&
    document.body.dataset.screen === "race" &&
    (liveNow ? liveNow.go : !paused && !portrait());
  // Nothing is owed for time spent paused, nor on the first frame after it.
  owed += last && running ? Math.min((now - last) / 1000, 0.1) : 0;
  last = running ? now : 0;
  if (race) {
    // Behind the live-race menu the car gets no input.
    const input = liveNow && (paused || liveNow.watch) ? IDLE : controls;
    for (; owed >= STEP && race.state.phase !== "finished"; owed -= STEP) advance(input);
    if (race.state.phase === "finished" && document.body.dataset.screen === "race") {
      owed = 0;
      if (liveNow) liveRace.finished();
      else finish(race);
    }
    const text = hud(race.state);
    write(shown.timer, text.time);
    write(shown.lap, liveNow ? `${text.lap} · ${liveNow.place} / ${liveNow.total}` : text.lap);
    write(shown.banner, text.message);
    // The start lights: one more lit every half second, the whole board gone at the start (spec 07-08).
    shown.lights.hidden = text.lights === null;
    lamps.forEach((lamp, i) =>
      lamp.classList.toggle("on", text.lights !== null && i < text.lights),
    );
    shown.hint.hidden = !(document.body.dataset.pad === "keys" && text.lights !== null);
  }
  // The ghost plays from "Go" until its own finish, and is gone when this race is over.
  // One ghost at most: the board ghost picked, else the player's own best run, or none when off.
  const shows = ghostShown({ choice: ghostChoice, board: rival !== null, own: ghost !== null });
  const going = race?.state.phase === "racing" ? race.state.time : null;
  ghostPose = shows === "own" && ghost && going !== null ? poseAt(ghost, going) : null;
  rivalPose = shows === "board" && rival && going !== null ? poseAt(rival, going) : null;
  computerBrakes();
  // The finish burst falls until its last piece is down, drawn apart from the scene.
  if (burst !== null) {
    const seconds = Math.max(0, (now - burstStart) / 1000);
    if (seconds > burst.seconds) stopConfetti();
    else confetti.draw(null, seconds);
  }
  const found = race && pickups ? pickups.current(race.state.time) : null;
  const boostHere = found && {
    ...found,
    alpha: shownAlpha(/** @type {NonNullable<typeof race>} */ (race).state.time, !calm()),
  };
  scene.render(
    race ? race.state.car : pose,
    ghostPose,
    race ? nextGates(race) : null,
    race && spillTracks ? { marks, spilt: spillTracks.marks, time: race.state.time } : null,
    rivalPose,
    race ? { boost: race.state.car.boost, time: race.state.time, still: !calm() } : null,
    liveNow?.others ?? null,
    race ? computerCars : null,
    liveNow?.watch ?? null,
    race && objects ? solidNow(objects) : null,
    race ? brakes : null,
    boostHere,
  );
  frames += 1;
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);

// What the browser tests look at. Only with ?test in the address.
if (params.has("test")) {
  Object.assign(window, {
    __game: {
      state: () => (race ? structuredClone(race.state.car) : null),
      race: () => race,
      screen: () => document.body.dataset.screen,
      setup: () => {
        if (!setup) return null;
        const { code, laps: n, mode, name, best, ghost: key } = setup;
        return { code, laps: n, mode, name, best, ghost: key };
      },
      account: () => account.get(),
      frames: () => frames,
      controls: () => ({ ...controls }),
      paused: () => paused,
      guarded: () => guarded(),
      shown: () => ({ key: shownKey }),
      openRace,
      lastRaced,
      currentTrack,
      /** The code of the track chosen on the menu. */
      code: () => choice().code,
      ghost: () => (ghostPose ? { ...ghostPose } : null),
      rival: () => (rivalPose ? { ...rivalPose } : null),
      boardGhost: () => (boardGhost ? { name: boardGhost.name, time: boardGhost.time } : null),
      drift: () => ({
        sliding: race?.state.car.sliding ?? false,
        slide: race?.state.car.slide ?? 0,
        hold: race?.state.car.hold ?? 0,
        boost: race?.state.car.boost ?? 0,
        marks: race ? marks.count(race.state.time) : 0,
      }),
      /** How many spill tracks can be seen, and their colours. */
      tracks: () => {
        if (!race || !spillTracks) return { count: 0, colours: [] };
        const { marks: laid } = spillTracks;
        const { time } = race.state;
        const seen = [...laid.tint].filter((_, i) => laid.alpha(i, time) > 0);
        return { count: seen.length, colours: [...new Set(seen)] };
      },
      /** Hide or show the gates, to measure what they cost. @param {boolean} on */
      showGates: (on) => scene.showGates(on),
      /** Generate with a fixed seed, as a tap does with a new one. @param {number} seed */
      generate: (seed) => builder.generate(seed >>> 0),
      /** Generate obstacles with a fixed seed, past its panel. @param {number} seed */
      generateSpots: (seed) => builder.generateSpots(seed >>> 0),
      /** One recorded step, as the game takes it. @param {import("./game/drive.js").Controls | null} input */
      step: (input) => advance(input ?? { left: false, right: false, gas: false, brake: false }),
      scene: () => ({ ...scene.info(), confetti: confetti.shown() }),
      opponents: () => scene.info().opponents,
      place: () => place,
      /** The room's Hits and Skid this live race bumps with, or null. */
      contact: () => (setup?.live && contacts ? setup.contact : null),
      /** The computer's cars as they are now; `opponents` is what was last drawn. */
      computer: () => computer?.states.map((s) => ({ ...s.car })) ?? [],
      /**
       * Put a car somewhere: 0 is the player's, 1 to 3 the computer's.
       * @param {number} slot @param {Partial<import("./game/drive.js").DriveState>} pose
       */
      put: (slot, pose) => {
        const state = slot ? computer?.states[slot - 1] : race?.state;
        if (state) Object.assign(state.car, pose);
      },
      /** Fix the random start's draw. @param {number} value */
      useDraw: (value) => {
        startDraw = () => value;
      },
      /** The live race: whether it may run, the other cars drawn now and the player's place. */
      live: () => liveRace.frame(performance.now()),
      /** The lobby's two hooks, so a test can stand in for the live race (spec 14-03). */
      hooks: liveHooks,
      client: getClient,
      showRoom,
      /** @param {import("./game/worlds.js").World} test */
      useWorld: (test) => {
        world = test;
        shipped = false;
        useWorldColours(world);
      },
      /** @param {import("./game/cars.js").Car} test */
      useCar: (test) => {
        testCar = test;
        shipped = false;
      },
    },
  });
}
