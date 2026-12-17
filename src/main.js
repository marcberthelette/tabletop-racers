// Wires the game to the browser: the menu, the builder, the race on its fixed clock, the controls,
// pausing and saving.
import { TILES_HIGH, menuLayout } from "./game/camera.js?v=6ca1e82";
import { RACE_BUTTON, TOY_CAR } from "./game/cars.js?v=6ca1e82";
import { emptyTrack } from "./game/builder.js?v=6ca1e82";
import { boxOf, writeCode } from "./game/code.js?v=6ca1e82";
import { placeProps } from "./game/props.js?v=6ca1e82";
import { STEP, startPose } from "./game/drive.js?v=6ca1e82";
import {
  createRecorder,
  ghostLabel,
  ghostShown,
  nextGhost,
  poseAt,
  shiftSamples,
} from "./game/ghost.js?v=6ca1e82";
import { createMarks } from "./game/marks.js?v=6ca1e82";
import { randomName, readName } from "./game/names.js?v=6ca1e82";
import { pickTrack } from "./game/pick.js?v=6ca1e82";
import { mulberry32 } from "./game/rng.js?v=6ca1e82";
import { createRace, formatTime, hud, nextTile } from "./game/race.js?v=6ca1e82";
import { checkTrack } from "./game/track.js?v=6ca1e82";
import { TRACKS } from "./game/tracks.js?v=6ca1e82";
import { BREAKFAST } from "./game/worlds.js?v=6ca1e82";
import { readControls } from "./input/controls.js?v=6ca1e82";
import { onTap, press } from "./input/tap.js?v=6ca1e82";
import { createScene } from "./render/scene.js?v=6ca1e82";
import { css, useWorldColours } from "./render/tiles.js?v=6ca1e82";
import {
  bestKey,
  createAccount,
  createBests,
  createGhosts,
  createSettings,
  createTracks,
  ghostKey,
} from "./storage.js?v=6ca1e82";
import { createBuilder } from "./ui/builder.js?v=6ca1e82";
import { ask } from "./ui/dialog.js?v=6ca1e82";
import { createUpdateNotice } from "./ui/update-notice.js?v=6ca1e82";
import { createWhatsNew } from "./ui/whatsnew.js?v=6ca1e82";
import { CHOICE_WORDS, createOnlineScreen } from "./ui/online.js?v=6ca1e82";
import { createBoardScreen, fillRows } from "./ui/board.js?v=6ca1e82";
import { createSettingsScreen } from "./ui/settings.js?v=6ca1e82";
import { API, createSync, newPlayerId } from "./sync.js?v=6ca1e82";
import { makeTicks, setSlider, tapAnywhere } from "./ui/slider.js?v=6ca1e82";

/**
 * @typedef {import("./game/track.js?v=6ca1e82").Track} Track
 * @typedef {import("./game/track.js?v=6ca1e82").Mode} Mode
 * @typedef {{ key: string, saved: boolean, random?: boolean, id: string, name: string, mode: Mode, track: Track, valid: boolean, code: string | null }} Choice
 * @typedef {{ track: Track, mode: Mode, laps: number, name: string | null, best: string | null, ghost: string | null, at: { x: number, y: number }, board: { code: string, laps: number } | null, fromBuilder: boolean }} RaceSetup
 */

const params = new URLSearchParams(location.search);
/** @param {string} selector */
const $ = (selector) => /** @type {HTMLElement} */ (document.querySelector(selector));
const host = $("#app");
const notice = $("#notice");
const lapChoice = $("#laps");
const shown = { timer: $("#timer"), lap: $("#lap"), banner: $("#banner"), hint: $("#hint") };
/** What the banner says from the countdown to "Go", when the keyboard hint shows. */
const COUNT = ["3", "2", "1", "Go"];

const keys = readControls(document);
const controls = keys.controls;
const scene = await createScene(host);
// The world and car for now; the browser tests may swap in test-only ones under ?test.
let world = BREAKFAST;
let car = TOY_CAR;
/** Test-only worlds and cars never save a best time. */
let shipped = true;
useWorldColours(world);
/** @param {Track} track @param {boolean} props */
const showTrack = (track, props) =>
  scene.show({ track, world, car, props: props ? placeProps(track, world) : [] });
const bests = createBests(() => localStorage);
const ghosts = createGhosts(() => localStorage);
const tracks = createTracks(() => localStorage);
// What older versions saved moves to keys under each track's code, at every load (spec 10-03).
const merged = tracks.move();
/** The built-in tracks' codes: their best times and ghosts are kept under them. */
const CODES = new Map(TRACKS.map((t) => [t.id, writeCode(t.track, t.mode)]));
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
const sync = createSync({
  account,
  fetch: (url, init) => fetch(url, init),
  base:
    params.has("test") && /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/.test(localApi)
      ? `${localApi}/api/v1`
      : API,
  onChange: () => onlineScreen?.render(),
});
/** After this many finished races the Racer name panel shows once. */
const PANEL_AFTER = 8;
/** The settings now: kept in memory too, so a choice applies even when it cannot be saved. */
document.documentElement.style.setProperty("--race", css(RACE_BUTTON));
let settings = saved.get();
document.body.dataset.size = settings.size;

/** Taps on the menu, its dialogs and Settings are ignored this long after one of them appears, so a
 * second tap never lands on the button underneath. */
const TAP_GUARD = 300;
let guardUntil = 0;
const guarded = () => performance.now() < guardUntil;
/** @param {"menu" | "builder" | "race" | "finish"} name */
const screen = (name) => {
  document.body.dataset.screen = name;
  if (name === "menu" || name === "finish") guardUntil = performance.now() + TAP_GUARD;
  // Every screen starts with nothing focused.
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
};

// The menu card: where it goes, and where the car sits beside it (spec 07-01). Worked out again
// when the screen changes size.
const menuBox = $("#menu");
const finishBox = $("#finish");
/** The finish panel is narrower than the menu card; it shifts by the same rule. */
const FINISH_CARD = 360;
let menuCarX = innerWidth / 2;
let finishCarX = innerWidth / 2;
const layoutMenu = () => {
  const style = getComputedStyle(menuBox);
  const inset = {
    left: parseFloat(style.paddingLeft) || 0,
    right: parseFloat(style.paddingRight) || 0,
  };
  const carSize = (car.length * innerHeight) / TILES_HIGH;
  for (const [box, max] of /** @type {const} */ ([
    [menuBox, undefined],
    [finishBox, FINISH_CARD],
  ])) {
    const layout = menuLayout(innerWidth, carSize, inset, max);
    box.style.setProperty("--card-left", `${layout.cardLeft}px`);
    box.style.setProperty("--card-width", `${layout.cardWidth}px`);
    if (box === menuBox) menuCarX = layout.carX;
    else finishCarX = layout.carX;
  }
};
/** A panel fades in when it appears: the menu on coming back, the pause and finish panels. */
let fading = 0;
const fadeIn = (/** @type {"menu" | "paused" | "finish"} */ name) => {
  document.body.dataset.fade = name;
  clearTimeout(fading);
  // The marker goes when the fade ends, so a slow frame cannot remove it before the panel is drawn;
  // the timer only covers a fade that never starts (the panel hidden again, "reduce motion").
  fading = window.setTimeout(() => delete document.body.dataset.fade, 1000);
};
addEventListener("animationend", (event) => {
  if (
    event.target instanceof Element &&
    event.target.matches("#menu-card, #paused-card, #finish-card")
  ) {
    clearTimeout(fading);
    delete document.body.dataset.fade;
  }
});
/** When Race is pressed the view glides from beside the card back to the car, if it fits. */
const GLIDE = 400;
/** @type {{ from: number, at: number } | null} */
let glide = null;
const calm = () => !matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Where the car is held across the screen now: beside the menu, gliding, or in the middle. */
const anchorNow = (/** @type {number} */ now) => {
  if (document.body.dataset.screen === "menu") return menuCarX;
  if (document.body.dataset.screen === "finish") return finishCarX;
  if (!glide) return null;
  const p = Math.min(1, (now - glide.at) / GLIDE);
  if (p >= 1) {
    glide = null;
    return null;
  }
  return glide.from + (innerWidth / 2 - glide.from) * (1 - (1 - p) ** 2);
};

/** @param {HTMLElement} el @param {string} text */
const write = (el, text) => {
  if (el.textContent !== text) el.textContent = text;
};

// The menu: three sliders choose a race. Track type, then Track name through the tracks of that
// type (the built-in ones, then the player's, then the unfinished ones), then Laps.
/** @type {Choice[]} */
let choices = [];
let chosen = TRACKS[0].id;
let laps = 3;
/** The type the sliders show; an unfinished track keeps whichever type was showing. @type {Mode} */
let type = "laps";
/** The track last chosen under each type during this visit: kept in memory, never saved. @type {Record<Mode, string>} */
const lastChosen = { laps: "", aToB: "" };
const choice = () => choices.find((c) => c.key === chosen) ?? choices[0];
/** The stops of Track name for a type; an unfinished track is last under both. @param {Mode} t */
const stops = (t) => [
  ...choices.filter((c) => c.valid && c.mode === t),
  ...choices.filter((c) => !c.valid),
];
/** Where the car is drawn behind the menu. */
let pose = { x: 0, y: 0, heading: 0 };
/** The track on the table behind the menu, so it is redrawn only when it changes. */
let shownKey = "";
const go = /** @type {HTMLButtonElement} */ ($("#go"));
const editButton = /** @type {HTMLButtonElement} */ ($("#edit"));
const copyButton = /** @type {HTMLButtonElement} */ ($("#copy"));
const deleteButton = /** @type {HTMLButtonElement} */ ($("#delete"));
const menuMessage = $("#menu-message");
const goName = $("#go-name");
const goLaps = $("#go-laps");
const slideType = /** @type {HTMLInputElement} */ ($("#slide-type"));
const slideName = /** @type {HTMLInputElement} */ ($("#slide-name"));
const slideLaps = /** @type {HTMLInputElement} */ ($("#slide-laps"));
const nameTicks = $("#row-name .ticks");

makeTicks($("#row-type .ticks"), 2);
makeTicks($("#laps .ticks"), 5);
/** The mark under the handle shows in bold. @param {string} where @param {number} index */
const boldMark = (where, index) =>
  $(where)
    .querySelectorAll(".marks span")
    .forEach((m, i) => m.classList.toggle("on", i === index));

const fillMenu = () => {
  const saved = tracks.list().tracks;
  choices = [
    // Random races one of the built-in loops, picked when Race is pressed (spec 10-02).
    {
      key: "random",
      saved: false,
      random: true,
      id: "random",
      name: "Random",
      mode: "laps",
      track: emptyTrack(),
      valid: true,
      code: null,
    },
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
      valid: checkTrack(t.track, t.mode).ok,
    })),
  ];
  // A track that is gone (deleted here or in another tab): the first one of the same type.
  if (!choices.some((c) => c.key === chosen)) chosen = (stops(type)[0] ?? choices[0]).key;
  const c = choice();
  if (c.valid) type = c.mode;
  if (!choices.some((t) => t.key === lastChosen[type])) lastChosen[type] = "";
  shownKey = "";
  showChoice();
};
const showChoice = () => {
  const c = choice();
  chosen = c.key;
  const list = stops(type);
  // Tick marks while the type has 10 stops or fewer; a longer list snaps without them.
  if (list.length <= 10) makeTicks(nameTicks, list.length);
  else nameTicks.replaceChildren();
  if (c.valid) lastChosen[type] = c.key;
  const typeWords = type === "laps" ? "Loop" : "A to B";
  setSlider(slideType, type === "laps" ? 0 : 1, 1, typeWords);
  write($("#type-value"), typeWords);
  boldMark("#row-type", type === "laps" ? 0 : 1);
  boldMark("#laps", laps - 1);
  const shownName = c.valid ? c.name : `${c.name} · unfinished`;
  setSlider(
    slideName,
    Math.max(
      0,
      list.findIndex((t) => t.key === c.key),
    ),
    list.length - 1,
    shownName,
  );
  write($("#name-value"), shownName);
  const lapWords = `${laps} ${laps === 1 ? "lap" : "laps"}`;
  slideLaps.value = String(laps);
  slideLaps.setAttribute("aria-valuetext", lapWords);
  slideLaps.parentElement?.style.setProperty("--f", String((laps - 1) / 4));
  write($("#laps-value"), lapWords);
  lapChoice.hidden = type !== "laps";
  go.disabled = !c.valid;
  const count = type === "laps" ? lapWords : "";
  // The name is data, so it goes in as text; the laps are never cut.
  write(goName, c.valid ? c.name : "Unfinished track");
  write(goLaps, c.valid && count ? ` · ${count}` : "");
  go.setAttribute(
    "aria-label",
    c.valid ? `Race, ${c.name}${count ? `, ${count}` : ""}` : "Race, Unfinished track",
  );
  editButton.disabled = !c.saved;
  deleteButton.disabled = !c.saved;
  copyButton.disabled = c.random === true;
  // The table behind follows the name, redrawn only when it lands on a new stop.
  if (shownKey !== c.key) {
    shownKey = c.key;
    showTrack(c.track, true);
  }
  pose =
    c.valid && !c.random
      ? startPose(c.track, c.mode)
      : { x: c.track.cols / 2, y: c.track.rows / 2, heading: 0 };
};
slideType.addEventListener("input", () => {
  type = slideType.value === "1" ? "aToB" : "laps";
  const list = stops(type);
  chosen = (list.find((c) => c.key === lastChosen[type]) ?? list[0]).key;
  showChoice();
});
slideName.addEventListener("input", () => {
  const c = stops(type)[Number(slideName.value)];
  if (c) chosen = c.key;
  showChoice();
});
slideLaps.addEventListener("input", () => {
  laps = Number(slideLaps.value);
  showChoice();
});
for (const input of [slideType, slideName, slideLaps]) tapAnywhere(input);
/** @param {string} text */
const say = (text) => {
  menuMessage.textContent = text;
};
const toMenu = () => {
  race = null;
  setPaused(false);
  say("");
  fillMenu();
  screen("menu");
  fadeIn("menu");
  updateNotice.show("menu");
};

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
/** The notice is a dialog over the menu: the card and the gear behind it cannot be reached. */
const showNotice = (/** @type {boolean} */ on) => {
  savesNotice.hidden = !on;
  menuBox.toggleAttribute("data-notice", on);
  for (const el of [$("#menu-card"), $("#open-settings")]) el.inert = on;
};
showNotice(lines.length > 0 || merged.length > 0);
onTap($("#saves-ok"), () => showNotice(false));
onTap(deleteBroken, async () => {
  const what =
    broken.length > 1 ? "the tracks that could not be read" : "the track that could not be read";
  if (!(await ask(`Delete ${what}?`, "Delete", "Cancel"))) return;
  if (tracks.removeBroken()) showNotice(false);
  else say("Could not delete on this phone");
});

// The builder.
const builder = createBuilder({
  tracks,
  world,
  onRace: (track, mode) =>
    start({
      track,
      mode,
      laps: 1,
      name: null,
      best: null,
      ghost: null,
      at: boxOf(track),
      board: null,
      fromBuilder: true,
    }),
  // The menu selects the track just saved when it is shown again.
  onSaved: (id) => {
    chosen = `saved:${id}`;
  },
  onLeave: toMenu,
  // A save says the best time for the laps last chosen on the menu (3 at first).
  bestText: (code, mode) => {
    const raceLaps = mode === "laps" ? laps : 1;
    const best = bests.get(bestKey(code, mode, raceLaps));
    if (best === null) return null;
    const count = mode === "laps" ? ` · ${raceLaps} ${raceLaps === 1 ? "lap" : "laps"}` : "";
    return `best ${formatTime(best)}${count}`;
  },
});
/** @param {{ id?: string, name: string, mode: Mode, track: Track } | null} entry */
const build = (entry) => {
  builder.open(entry);
  updateNotice.cancel();
  // Behind the builder: the table and the track, never props (owner answer #1 of spec 02-05).
  showTrack(entry?.track ?? { cols: 12, rows: 8, tiles: [] }, false);
  screen("builder");
};
onTap($("#new"), () => build(null));
onTap(editButton, () => {
  const c = choice();
  if (c.saved) build(c);
});
// Copy opens the copy in the builder, unsaved, offered under the next free name (spec 10-03).
onTap(copyButton, () => {
  if (copyButton.disabled) return;
  const c = choice();
  build({ name: tracks.copyName(c.name), mode: c.mode, track: c.track });
});
onTap(deleteButton, async () => {
  const c = choice();
  if (!c.saved || !(await ask(`Delete ${c.name}?`, "Delete", "Cancel"))) return;
  if (!tracks.remove(c.id)) say("Could not delete on this phone");
  fillMenu();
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
    glide = null;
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
/** @type {import("./game/ghost.js?v=6ca1e82").Ghost | null} */
let ghost = null;
/** @type {ReturnType<typeof createRecorder> | null} */
let recorder = null;
/** A board ghost to race against, kept in memory only, and the board it came from (spec 09-02). */
/** @type {{ code: string, laps: number, at: [number, number] | null, time: number, samples: Int16Array, name: string } | null} */
let boardGhost = null;
/** The board ghost of this race, moved onto this race's layout. */
/** @type {import("./game/ghost.js?v=6ca1e82").Ghost | null} */
let rival = null;
/** The racer whose board ghost this race has, or null when it has none. @type {string | null} */
let rivalName = null;
/**
 * The ghost drawn: a leaderboard ghost picked for the race, the player's own best run, or none.
 * Kept in memory; only on or off is saved, and a reload starts on the player's own best run.
 * @type {import("./game/ghost.js?v=6ca1e82").GhostChoice}
 */
let ghostChoice = settings.ghost ? "own" : "off";
/** The pause panel's Leaderboard and Ghost buttons: only where the race has a board and a ghost. */
const showPauseButtons = () => {
  $("#pause-board").hidden = !setup?.board;
  const own = $("#pause-ghost");
  own.hidden = !setup?.ghost;
  own.textContent = ghostLabel({ choice: ghostChoice, boardName: rivalName });
};
/** The tyre marks of this race. */
let marks = createMarks();
/** One step of the race, recorded when this run may become the ghost. @param {import("./game/drive.js?v=6ca1e82").Controls} input */
const advance = (input) => {
  if (!race) return;
  race.step(input);
  recorder?.record(race.state);
  if (race.state.car.sliding && race.state.phase === "racing")
    marks.add(race.state.car, race.state.time);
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
/** @param {RaceSetup} next */
const start = (next) => {
  setup = next;
  updateNotice.cancel();
  showPad();
  keys.releaseKeys();
  race = createRace({ track: next.track, mode: next.mode, laps: next.laps, car, world });
  // The best run so far plays beside this one; this one is recorded to maybe replace it.
  ghost = next.ghost ? ghosts.start(next.ghost, next.at) : null;
  recorder = next.ghost ? createRecorder() : null;
  rival = rivalFor(next);
  // Leaderboard is a choice only while this race has that ghost.
  if (ghostChoice === "board" && !rival) ghostChoice = "own";
  rivalName = rival && boardGhost ? boardGhost.name : null;
  marks = createMarks();
  showTrack(next.track, true);
  for (const el of document.querySelectorAll("[data-to-menu]")) {
    el.textContent = next.fromBuilder ? "Builder" : "Menu";
  }
  setPaused(false);
  const from = { menu: menuCarX, finish: finishCarX }[document.body.dataset.screen ?? ""];
  glide = from !== undefined && calm() ? { from, at: -1 } : null;
  screen("race");
};
const leave = () => {
  // Quitting a race from the pause menu is a try; Menu on the finish panel is not, it was counted.
  if (document.body.dataset.screen === "race" && race?.state.phase !== "finished") countTry();
  if (setup?.fromBuilder) {
    race = null;
    setPaused(false);
    screen("builder");
  } else toMenu();
};
/** @param {NonNullable<typeof race>} done */
const finish = (done) => {
  const { time, lapTimes, mode } = done.state;
  const { best, isNew } = setup?.best
    ? bests.finish(setup.best, time)
    : { best: null, isNew: false };
  // Its own comparison with what is stored: saved even if the best time could not be.
  const run = setup?.ghost ? recorder?.samples(time) : null;
  if (setup?.ghost && run) ghosts.finish(setup.ghost, time, run, setup.at);
  $("#finish-track").textContent = setup?.name ?? "";
  $("#finish-time").textContent = formatTime(time);
  const lap = $("#finish-lap");
  lap.hidden = mode !== "laps";
  $("#finish-lap dd").textContent = formatTime(Math.min(...lapTimes));
  const bestRow = $("#finish-best");
  bestRow.hidden = best === null;
  $("#finish-best dd").textContent = best === null ? "" : formatTime(best);
  $("#new-best").hidden = !isNew;
  finishBoard.hidden = true;
  finishRules.hidden = true;
  screen("finish");
  fadeIn("finish");
  // Update reloads the page, which would lose the builder's unsaved tiles: no notice after a test drive.
  const noticeShown = setup?.fromBuilder ? Promise.resolve(false) : updateNotice.show("finish");
  if (setup?.fromBuilder) return;
  // A finish is a try; it goes with this race's end, with a new best if there is one.
  countTry();
  // Every finished race counts toward the panel; with Sync on, a new best goes to the server.
  const { races, panel } = account.get();
  account.set({ races: races + 1 });
  if (!panel && races + 1 >= PANEL_AFTER) {
    account.set({ panel: true });
    openOnline("panel");
  } else {
    const done = setup;
    void sync.pump().then(async () => {
      // A race on other rules shows the message in place of the board.
      if (await showRulesMessage(done, noticeShown)) return;
      await showFinishBoard(done);
    });
  }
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
  if (!done?.board || account.get().choice !== "sync" || !rules || rules === "ok") return false;
  if (rules === "old-game" && (await noticeShown)) return true;
  if (setup === done && document.body.dataset.screen === "finish") finishRules.hidden = false;
  return true;
};
/** A race on a built-in track that reached Go is a try, when Sync is on: a finish, quit or restart. */
const countTry = () => {
  if (setup?.board && race && race.state.phase !== "countdown") {
    sync.countTry(setup.board.code, setup.mode, setup.laps);
  }
};
/** With Sync on, the board of the track just raced, after the new best has been sent. @param {RaceSetup | null} done */
const showFinishBoard = async (done) => {
  finishBoard.hidden = true;
  if (!done?.board || account.get().choice !== "sync") return;
  const board = await sync.board(done.board.code, done.board.laps);
  // Gone if the player already left the finish panel.
  if (!board.ok || board.top.length === 0 || document.body.dataset.screen !== "finish") return;
  if (setup !== done) return;
  fillRows($("#finish-board-rows"), board, account.get().name, { limit: 3 });
  finishBoard.hidden = false;
};

/** The codes that have a board: the built-in tracks. */
const BUILT_IN_CODES = new Set(CODES.values());

/** The loop Random picked last this visit (never saved), and a number a browser test fixes. */
let lastPick = /** @type {string | null} */ (null);
let fixedPick = /** @type {number | null} */ (null);
const randomNumber = () => fixedPick ?? mulberry32(crypto.getRandomValues(new Uint32Array(1))[0])();
const raceChosen = () => {
  const chosenTrack = choice();
  if (document.body.dataset.screen !== "menu" || !chosenTrack.valid) return;
  // Random races one of the built-in loops, with that loop's own best time and ghost.
  const c = chosenTrack.random
    ? pickTrack(
        TRACKS.filter((t) => t.mode === "laps"),
        lastPick,
        randomNumber(),
      )
    : chosenTrack;
  if (chosenTrack.random) lastPick = c.id;
  const raceLaps = c.mode === "laps" ? laps : 1;
  // Best times and ghosts are kept under the track's code (spec 10-03).
  const code = chosenTrack.random ? (CODES.get(c.id) ?? null) : chosenTrack.code;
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
    board: shipped && code && BUILT_IN_CODES.has(code) ? { code, laps: raceLaps } : null,
    fromBuilder: false,
  });
};
onTap(go, raceChosen);
// Race again and Restart act only while their own screen shows, so a double tap starts one race.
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
  if (paused && (await ask("Leave the race?", "Leave", "Cancel"))) leave();
};
onTap($("#pause"), () => setPaused(true));
onTap($("#resume"), () => setPaused(false));
for (const el of document.querySelectorAll("[data-to-menu]")) {
  onTap(el, el.closest("#paused") ? leaveAsked : leave);
}
// The Ghost button steps through leaderboard (when one is picked), personal best and off; on or off
// is kept (spec 09-04, issue #150).
/** @param {import("./game/ghost.js?v=6ca1e82").GhostChoice} choice */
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
  if (document.body.dataset.screen === "race") setPaused(true);
};
const check = () => {
  notice.hidden = !portrait();
  if (portrait()) {
    glide = null;
    pauseRace();
  }
};
addEventListener("resize", check);
addEventListener("resize", layoutMenu);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pauseRace();
});
layoutMenu();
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
      event.target.closest("#menu, #paused, #settings, #finish, #whatsnew, #online, #board")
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
  },
  onCommit: (patch) => saved.set(patch),
  onBack: () => closeSettings(),
});
/** What Settings covers: unreachable with Tab while it shows. */
const behind = () => document.querySelectorAll("#menu, #paused");
/** Settings shows the racer name and whether Sync is on. */
const showRacer = () => {
  const { name, choice } = account.get();
  $("#open-online").textContent = name;
  $("#racer-sync").textContent = CHOICE_WORDS[choice];
};
const openSettings = () => {
  if (document.body.dataset.dialog === "settings") return;
  keys.releaseAll();
  settingsScreen.show(settings);
  showRacer();
  void sync.pump().then(showRacer);
  for (const el of behind()) /** @type {HTMLElement} */ (el).inert = true;
  document.body.dataset.dialog = "settings";
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  guardUntil = performance.now() + TAP_GUARD;
};
const closeSettings = () => {
  if (document.body.dataset.dialog !== "settings") return;
  delete document.body.dataset.dialog;
  for (const el of behind()) /** @type {HTMLElement} */ (el).inert = false;
  keys.releaseAll();
  showPad();
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  guardUntil = performance.now() + TAP_GUARD;
};
// "What's new": from the "?" in Settings; Back and Esc return to Settings. The live check only runs
// on the real address (a local server would always say Latest), and under ?test for the tests.
const LIVE_HOST = "tabletop-racers.marcberthelette.com";
const canCheck = location.hostname === LIVE_HOST || params.has("test");
const whatsNew = createWhatsNew({ canCheck, onBack: () => closeVersion() });
const updateNotice = createUpdateNotice({ canCheck });
updateNotice.show("menu");
const openVersion = () => {
  if (document.body.dataset.dialog !== "settings") return;
  document.body.dataset.dialog = "version";
  whatsNew.show();
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  guardUntil = performance.now() + TAP_GUARD;
};
const closeVersion = () => {
  if (document.body.dataset.dialog !== "version") return;
  whatsNew.hide();
  document.body.dataset.dialog = "settings";
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  guardUntil = performance.now() + TAP_GUARD;
};
onTap($("#open-version"), openVersion);

// Racer name: from Settings, Back returns to Settings; as the panel after the 8th race, Back
// returns to the finish panel, and closing it keeps Sync as it was (off unless turned on).
/** @type {"settings" | "panel" | null} */
let onlineFrom = null;
/** @param {"settings" | "panel"} from */
const openOnline = (from) => {
  onlineFrom = from;
  keys.releaseAll();
  for (const el of document.querySelectorAll("#settings, #finish, #menu, #paused")) {
    /** @type {HTMLElement} */ (el).inert = true;
  }
  document.body.dataset.dialog = "online";
  onlineScreen?.show({ panel: from === "panel" });
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  guardUntil = performance.now() + TAP_GUARD;
};
const closeOnline = () => {
  if (document.body.dataset.dialog !== "online") return;
  if (onlineFrom === "settings") {
    document.body.dataset.dialog = "settings";
    $("#settings").inert = false;
    showRacer();
  } else {
    delete document.body.dataset.dialog;
    for (const el of document.querySelectorAll("#finish, #menu")) {
      /** @type {HTMLElement} */ (el).inert = false;
    }
  }
  onlineFrom = null;
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  guardUntil = performance.now() + TAP_GUARD;
};
/** Made once the functions it calls exist; sync reports to it after the page has loaded. */
/** @type {ReturnType<typeof createOnlineScreen> | null} */
let onlineScreen = createOnlineScreen({ account, sync, guarded, onBack: closeOnline });
onTap($("#open-online"), () => {
  if (document.body.dataset.dialog === "settings" && !guarded()) openOnline("settings");
});
onTap($("#open-settings"), openSettings);

// The leaderboard: a dialog over the menu, for the track chosen there. Race its ghost closes it and
// starts the race; the ghost stays in memory until it is cleared or the page is closed.
// Opened from the menu, for the track chosen there, or from the pause menu, for the race paused.
/** @type {"menu" | "pause"} */
let boardFrom = "menu";
/** @param {"menu" | "pause"} [from] */
const openBoard = (from = "menu") => {
  if (document.body.dataset.dialog || guarded()) return;
  if (from === "menu" ? document.body.dataset.screen !== "menu" : !paused || !setup?.board) return;
  boardFrom = from;
  const c = choice();
  const code =
    from === "pause"
      ? (setup?.board?.code ?? null)
      : !c.random && c.valid && c.code && BUILT_IN_CODES.has(c.code)
        ? c.code
        : null;
  keys.releaseAll();
  $(from === "pause" ? "#paused" : "#menu").inert = true;
  document.body.dataset.dialog = "board";
  void boardScreen.show(
    from === "pause" && setup
      ? {
          resume: true,
          title: setup.name ?? "",
          code,
          laps: setup.board?.laps ?? 1,
          aToB: setup.mode === "aToB",
          raced: boardGhost !== null && boardGhost.code === code,
        }
      : {
          title: c.random ? "Random" : c.name,
          code,
          laps: c.mode === "laps" ? laps : 1,
          aToB: !c.random && c.mode === "aToB",
          raced: boardGhost !== null && boardGhost.code === code,
        },
  );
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
  onBack: closeBoard,
  onClear: () => {
    boardGhost = null;
    // Also out of the race that is running, which goes back to the player's own best run.
    rival = null;
    rivalName = null;
    if (ghostChoice === "board") ghostChoice = "own";
    showPauseButtons();
  },
  onRace: (ghost) => {
    const from = boardFrom;
    const c = choice();
    const board =
      from === "pause"
        ? setup?.board
        : c.random || !c.code || !BUILT_IN_CODES.has(c.code)
          ? null
          : { code: c.code, laps: c.mode === "laps" ? laps : 1 };
    if (!board) return;
    boardGhost = { ...ghost, code: board.code, laps: board.laps };
    // Picking a ghost to race turns the ghost on, to that ghost.
    chooseGhost("board");
    closeBoard();
    if (from === "pause" && setup) {
      // Resume: the race goes on, and the ghost plays from the race's own clock.
      rival = rivalFor(setup);
      rivalName = ghost.name;
      showPauseButtons();
      setPaused(false);
    } else raceChosen();
  },
});
onTap($("#open-board"), () => openBoard("menu"));
onTap($("#pause-board"), () => openBoard("pause"));
onTap($("#pause-settings"), openSettings);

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
  if (where === "builder") return;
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
  if (document.body.dataset.dialog === "version") {
    if (escape) {
      event.preventDefault();
      if (!event.repeat && !guarded()) press($("#whatsnew-back"));
    }
    return;
  }
  if (document.body.dataset.dialog === "online") {
    if (escape) {
      event.preventDefault();
      if (!event.repeat && !guarded()) press($("#online-back"));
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
  if (document.body.dataset.dialog === "confirm") {
    if (escape) {
      event.preventDefault();
      if (!event.repeat) press($("#confirm-cancel"));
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
  if (where === "menu" && escape && !savesNotice.hidden) {
    event.preventDefault();
    if (!event.repeat && !guarded()) press($("#saves-ok"));
    return;
  }
  if (where === "menu" && event.key === "Enter") {
    event.preventDefault();
    if (!event.repeat && !guarded() && savesNotice.hidden && !go.disabled) press(go);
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

/** @type {import("./game/ghost.js?v=6ca1e82").GhostPose | null} */
let ghostPose = null;
/** @type {ReturnType<typeof poseAt>} */
let rivalPose = null;
/** @type {{ x: number, y: number, alpha: number, look: "tint" | "dim" } | null} */
let tinted = null;
let last = 0;
let owed = 0;
let frames = 0;
/** @param {number} now */
const frame = (now) => {
  const running = race && document.body.dataset.screen === "race" && !paused && !portrait();
  // Nothing is owed for time spent paused, nor on the first frame after it.
  owed += last && running ? Math.min((now - last) / 1000, 0.1) : 0;
  last = running ? now : 0;
  if (race) {
    for (; owed >= STEP && race.state.phase !== "finished"; owed -= STEP) advance(controls);
    if (race.state.phase === "finished" && document.body.dataset.screen === "race") {
      owed = 0;
      finish(race);
    }
    const text = hud(race.state);
    write(shown.timer, text.time);
    write(shown.lap, text.lap);
    write(shown.banner, text.message);
    shown.hint.hidden = !(document.body.dataset.pad === "keys" && COUNT.includes(text.message));
  }
  // The ghost plays from "Go" until its own finish, and is gone when this race is over.
  // One ghost at most: the board ghost picked, else the player's own best run, or none when off.
  const shows = ghostShown({ choice: ghostChoice, board: rival !== null, own: ghost !== null });
  const going = race?.state.phase === "racing" ? race.state.time : null;
  ghostPose = shows === "own" && ghost && going !== null ? poseAt(ghost, going) : null;
  rivalPose = shows === "board" && rival && going !== null ? poseAt(rival, going) : null;
  // The next tile the race waits for, tinted (above 0) or darkened (below it) as strongly as the
  // player chose; 0 is off.
  const tile = race && settings.nextTile !== 0 ? nextTile(race) : null;
  tinted = tile && {
    x: tile.x,
    y: tile.y,
    alpha: Math.abs(settings.nextTile) / 100,
    look: settings.nextTile < 0 ? "dim" : "tint",
  };
  if (glide && glide.at < 0) glide.at = now;
  scene.render(
    race ? race.state.car : pose,
    ghostPose,
    tinted,
    race ? { marks, time: race.state.time } : null,
    anchorNow(now),
    rivalPose,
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
      account: () => account.get(),
      frames: () => frames,
      controls: () => ({ ...controls }),
      paused: () => paused,
      guarded: () => guarded(),
      shown: () => ({ key: shownKey }),
      /** The code of the track chosen on the menu (null for Random). */
      code: () => choice().code,
      ghost: () => (ghostPose ? { ...ghostPose } : null),
      rival: () => (rivalPose ? { ...rivalPose } : null),
      boardGhost: () => (boardGhost ? { name: boardGhost.name, time: boardGhost.time } : null),
      drift: () => ({
        sliding: race?.state.car.sliding ?? false,
        slide: race?.state.car.slide ?? 0,
        hold: race?.state.car.hold ?? 0,
        marks: race ? marks.count(race.state.time) : 0,
      }),
      /** The track Random picked last, and a fixed number for its next picks (null: chance). */
      picked: () => lastPick,
      /** @param {number | null} n */
      fixPick: (n) => (fixedPick = n),
      nextTile: () => (tinted ? { x: tinted.x, y: tinted.y } : null),
      /** Generate with a fixed seed, as a tap does with a new one. @param {number} seed */
      generate: (seed) => builder.generate(seed >>> 0),
      /** One recorded step, as the game takes it. @param {import("./game/drive.js?v=6ca1e82").Controls | null} input */
      step: (input) => advance(input ?? { left: false, right: false, gas: false, brake: false }),
      scene: () => scene.info(),
      /** @param {import("./game/worlds.js?v=6ca1e82").World} test */
      useWorld: (test) => {
        world = test;
        shipped = false;
        useWorldColours(world);
      },
      /** @param {import("./game/cars.js?v=6ca1e82").Car} test */
      useCar: (test) => {
        car = test;
        shipped = false;
      },
    },
  });
}
