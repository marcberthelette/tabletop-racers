// The track builder's screens and the way between them: the menu with the track on its table
// (spec 34-04), the grid's screens (`editors.js`), Generate (spec 34-08) and Tiles (spec 34-07),
// all on one track in edit (`edit.js`).
import { changeSize, setOption } from "../game/builder.js";
import { generateLap, lengthsFor } from "../game/generate.js";
import { trackId, writeLayers } from "../game/layers.js";
import { paletteOf, FIRST_ORDER } from "../game/palette.js";
import { OPTIONAL_PIECES } from "../game/pieces.js";
import { checkTrack, tableSize } from "../game/track.js";
import { liveSpots } from "../game/spots.js";
import { onTap as onButton } from "../input/tap.js";
import { tableSvg, tileSvg } from "../render/tiles.js";
import { ask, shutBuilder as shut } from "./dialog.js";
import { createEdit } from "./edit.js";
import { createEditors, UNCOVERED } from "./editors.js";
import { createSaving } from "./saving.js";

/**
 * @typedef {import("../game/track.js").Track} Track
 * @typedef {import("../game/track.js").Mode} Mode
 * @typedef {import("../game/track.js").TileType} TileType
 * @typedef {import("../game/track.js").TableSize} TableSize
 * @typedef {import("../game/generate.js").Length} Length
 * @typedef {"menu" | "manual" | "gates" | "obstacles" | "generate" | "tiles"} View
 */

/** The page's screen for each view. */
const SCREEN = /** @type {const} */ ({
  menu: "builder-menu",
  manual: "builder",
  gates: "builder",
  obstacles: "builder",
  generate: "generate",
  tiles: "tiles",
});
const OLD_REMOVED = "The old spills and objects were removed";

/** @param {string} id */
const byId = (id) => /** @type {HTMLElement} */ (document.getElementById(id));
/** @param {string} id */
const buttonById = (id) => /** @type {HTMLButtonElement} */ (byId(id));

/**
 * @param {{
 *   tracks: ReturnType<typeof import("../storage.js").createTracks>,
 *   world: import("../game/worlds.js").World,
 *   show: (screen: "builder-menu" | "builder" | "generate" | "tiles") => void,
 *   onRace: (track: Track, mode: Mode) => void,
 *   onSaved: (id: string) => void,
 *   onCleared: () => void,
 *   onLeave: () => void,
 *   onOpen: (open: { id: string | undefined, code: string | null }) => void,
 *   onNew: () => void,
 *   onDelete: (id: string) => void,
 *   onShare: (code: string, layers: string) => Promise<string | null>,
 *   onTable: (track: Track) => void,
 *   publishing: ReturnType<typeof import("./publishing.js").createPublishing>,
 *   removeWaypoints: (code: string, layers: string) => Promise<{ accepted: boolean, problem: string | null }>,
 *   syncing: () => boolean,
 *   onLoad: (id: string) => void,
 *   bestText: (code: string, mode: Mode) => string | null,
 *   hasTimes: (code: string, mode: Mode) => boolean,
 *   isPublished: (code: string) => boolean,
 *   random: () => number,
 *   car: () => import("../game/cars.js").Car,
 *   length: () => Length,
 *   onLength: (length: Length) => void,
 *   size: () => TableSize,
 *   onSize: (size: TableSize) => void,
 *   off: () => Set<string>,
 *   onOff: (off: string[]) => void,
 *   recent: () => TileType[],
 *   onRecent: (order: TileType[]) => void,
 *   amount: () => import("../game/obstacles.js").Amount,
 *   onAmount: (amount: import("../game/obstacles.js").Amount) => void,
 *   guarded: () => boolean,
 *   arm: () => void,
 * }} options `show` puts a screen up; `onTable` hears the track when its table changes size;
 *   `removeWaypoints` sends a published track's removals and answers whether the server took them
 *   and what went wrong, or null; `onOpen` picks another track, told the one in edit; `publishing`
 *   publishes and renames a saved track; `onLoad` hears each saved track opened; `guarded` and
 *   `arm` are the tap guard. `bestText` says a code's best time, or null for none; `hasTimes`
 *   whether a code has a best time at any laps, `isPublished` whether it is on the server's boards;
 *   `car` is the player's car, drawn while building step by step; `random` draws a track name.
 *   `length` and `amount` are what Generate and Generate obstacles are asked for, `size` the table
 *   last chosen, `off` the pieces switched off and `recent` the palette's order; each `on…` keeps one
 */
export function createBuilder(options) {
  const { tracks, world, show, syncing, publishing, guarded, arm, off } = options;
  const edit = createEdit();
  /** @type {View} */
  let view = "menu";
  /** The view each one was opened from, where its Back goes. @type {Partial<Record<View, View>>} */
  const callers = {};
  /** The size of the table last told to the page. */
  let table = "";

  /** The line of the screen that is up. */
  const line = () =>
    byId(
      view === "menu" ? "menu-problems" : view === "generate" ? "generate-problems" : "problems",
    );
  /** What was just done shows until the next change, or 4 seconds. */
  let noteTimer = 0;
  /** @param {string} text */
  const note = (text) => {
    line().textContent = text;
    clearTimeout(noteTimer);
    noteTimer = window.setTimeout(render, 4000);
  };

  const saving = createSaving({ ...options, edit, note, shut });
  const editors = createEditors({
    ...options,
    edit,
    saving,
    shut,
    tool: () => (view === "manual" || view === "gates" || view === "obstacles" ? view : null),
    redraw: () => render(),
    note: (text) => {
      render();
      note(text);
    },
  });

  /** A track's name and what keeps it from being raced. @param {ReturnType<typeof checkTrack>} check */
  const status = (check) => {
    const messages = [...new Set(check.ok ? [] : check.problems.map((p) => p.message))];
    return `${edit.current().name || "New track"}: ${messages.join(" · ") || "ready to race"}`;
  };

  // The menu.
  const picture = byId("menu-view");
  const undoButton = buttonById("menu-undo");
  const redoButton = buttonById("menu-redo");
  const raceButton = buttonById("build-race");
  const menuScreen = byId("builder-menu");
  const modeButtons = /** @type {HTMLElement[]} */ ([
    ...menuScreen.querySelectorAll("[data-mode]"),
  ]);
  const tableButtons = /** @type {HTMLElement[]} */ ([
    ...menuScreen.querySelectorAll("[data-table]"),
  ]);
  const sizeButtons = /** @type {HTMLButtonElement[]} */ ([
    ...menuScreen.querySelectorAll("[data-size]"),
  ]);
  /** Pictures already drawn, so an unchanged one is left alone. @type {Map<HTMLElement, string>} */
  const drawn = new Map();
  /** @param {HTMLElement} el */
  const drawTrack = (el) => {
    const { track, mode } = edit.current();
    const svg = tableSvg(track, world, mode);
    if (drawn.get(el) !== svg) {
      el.innerHTML = svg;
      drawn.set(el, svg);
    }
  };
  function renderMenu() {
    const { track, mode, canUndo, canRedo } = edit.current();
    const check = checkTrack(track, mode);
    drawTrack(picture);
    line().textContent = status(check);
    undoButton.disabled = !canUndo;
    redoButton.disabled = !canRedo;
    raceButton.disabled = !check.ok;
    for (const id of ["menu-gates", "menu-obstacles"]) buttonById(id).disabled = !check.ok;
    byId("menu-why").hidden = check.ok;
    for (const b of modeButtons) {
      b.setAttribute("aria-pressed", String(b.dataset.mode === mode));
    }
    for (const b of tableButtons) {
      b.setAttribute(
        "aria-pressed",
        String((b.dataset.table === "open") === (track.open === true)),
      );
    }
    for (const b of sizeButtons) {
      const size = /** @type {TableSize} */ (b.dataset.size);
      const on = size === tableSize(track);
      b.setAttribute("aria-pressed", String(on));
      b.disabled = !on && changeSize(track, size) === null;
    }
  }

  // Generate (spec 34-08).
  const lengthButtons = /** @type {HTMLButtonElement[]} */ ([
    ...document.querySelectorAll("#generate [data-length]"),
  ]);
  /** The lengths the table offers, and the one a tap on Generate makes. */
  const lengthNow = () => {
    const offered = lengthsFor(/** @type {TableSize} */ (tableSize(edit.current().track)));
    const kept = options.length();
    return { offered, length: offered.includes(kept) ? kept : offered[offered.length - 1] };
  };
  function renderGenerate() {
    const { track, mode } = edit.current();
    const check = checkTrack(track, mode);
    drawTrack(byId("generate-view"));
    line().textContent = status(check);
    const { offered, length } = lengthNow();
    for (const b of lengthButtons) {
      const value = /** @type {Length} */ (b.dataset.length);
      b.disabled = !offered.includes(value);
      b.setAttribute("aria-pressed", String(value === length));
    }
    for (const id of ["generate-gates", "generate-obstacles"]) {
      buttonById(id).disabled = !check.ok;
    }
  }
  /**
   * Fill the table with a random lap track. Tiles the player placed are replaced only after asking.
   * @param {number} [seed] a whole 32-bit number; a new one for every tap unless a test gives it
   */
  async function generate(seed) {
    if (!edit.untouched.tiles()) {
      if (!(await ask("Replace the tiles on the grid?", "Replace", "Keep editing"))) return;
    }
    const random32 = seed ?? crypto.getRandomValues(new Uint32Array(1))[0];
    const track = generateLap(random32, edit.current().track, {
      length: lengthNow().length,
      road: "both",
      extras: true,
      off: off(),
    });
    if (edit.apply(track, "laps", { generated: true })) note(UNCOVERED);
  }

  // Tiles (spec 34-07).
  const tilesList = byId("tiles-list");
  const names = new Map(
    [...document.querySelectorAll("#palette [data-piece]")].map((b) => [
      /** @type {TileType} */ (/** @type {HTMLElement} */ (b).dataset.piece),
      /** @type {string} */ (b.ariaLabel),
    ]),
  );
  const tileButtons = paletteOf(FIRST_ORDER, new Set(), Infinity).on.map((type) => {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.tile = type;
    const always = !(/** @type {readonly string[]} */ (OPTIONAL_PIECES).includes(type));
    b.innerHTML = `<span>${names.get(type)}</span>${always ? "<small>always on</small>" : ""}`;
    if (always) b.setAttribute("aria-disabled", "true");
    tilesList.append(b);
    onButton(b, () => {
      if (guarded() || document.body.dataset.dialog || always) return;
      const next = off();
      if (!next.delete(type)) next.add(type);
      options.onOff([...next]);
      render();
    });
    return b;
  });
  /** The theme the tiles' pictures are drawn in; they are drawn again for another. */
  let tilesArt = "";
  function renderTiles() {
    const hidden = off();
    const redraw = tilesArt !== world.art;
    tilesArt = world.art;
    for (const b of tileButtons) {
      if (redraw) {
        b.querySelector("svg")?.remove();
        const type = /** @type {TileType} */ (b.dataset.tile);
        b.insertAdjacentHTML("afterbegin", tileSvg(type, world));
      }
      b.setAttribute("aria-pressed", String(!hidden.has(/** @type {string} */ (b.dataset.tile))));
    }
  }

  function render() {
    clearTimeout(noteTimer);
    const { track } = edit.current();
    if (table !== `${track.cols}x${track.rows}`) {
      table = `${track.cols}x${track.rows}`;
      options.onTable(track);
    }
    if (view === "menu") renderMenu();
    else if (view === "generate") renderGenerate();
    else if (view === "tiles") renderTiles();
    else editors.render();
  }
  edit.onChange(() => render());

  /** Put a view up. Taps wait a moment after every change of screen. @param {View} next */
  const put = (next) => {
    editors.leave();
    view = next;
    render();
    show(SCREEN[next]);
    arm();
  };
  /** Open a view from the one that is up, which its Back returns to. @param {View} next */
  const openView = (next) => {
    if (next !== view) callers[next] = view;
    put(next);
  };
  // The manual builder's Back always goes to the menu.
  const back = () => put(view === "manual" ? "menu" : (callers[view] ?? "menu"));
  const openGates = () => {
    openView("gates");
    editors.askAuthor();
  };

  /** A button of a screen: nothing happens while a panel or question is up. @param {string} id @param {() => unknown} fn */
  const onScreen = (id, fn) => {
    const button = buttonById(id);
    onButton(button, () => {
      if (!guarded() && !document.body.dataset.dialog && !button.disabled) return fn();
    });
  };
  for (const id of ["tool-back", "generate-back", "tiles-back"]) onScreen(id, back);
  for (const id of ["build-manual", "generate-manual"]) onScreen(id, () => openView("manual"));
  for (const id of ["menu-gates", "build-gates", "generate-gates"]) {
    onScreen(id, openGates);
  }
  for (const id of ["menu-obstacles", "build-obstacles", "generate-obstacles"]) {
    onScreen(id, () => openView("obstacles"));
  }
  for (const id of ["menu-generate", "build-generate"]) {
    onScreen(id, () => openView("generate"));
  }
  for (const id of ["build-tiles", "generate-tiles"]) onScreen(id, () => openView("tiles"));
  onScreen("generate-go", () => void generate());
  for (const b of lengthButtons) {
    onButton(b, () => {
      if (guarded() || document.body.dataset.dialog || b.disabled) return;
      options.onLength(/** @type {Length} */ (b.dataset.length));
      render();
    });
  }

  onScreen("menu-undo", edit.undo);
  onScreen("menu-redo", edit.redo);
  for (const b of modeButtons) {
    onButton(b, () => {
      const { track } = edit.current();
      edit.apply(track, /** @type {Mode} */ (b.dataset.mode));
    });
  }
  for (const b of tableButtons) {
    onButton(b, () => {
      const open = b.dataset.table === "open";
      const { track } = edit.current();
      if (guarded() || document.body.dataset.dialog || open === (track.open === true)) return;
      if (edit.apply(setOption(track, "open", open))) note(UNCOVERED);
    });
  }
  for (const b of sizeButtons) {
    onButton(b, () => {
      const size = /** @type {TableSize} */ (b.dataset.size);
      const { track } = edit.current();
      if (guarded() || document.body.dataset.dialog || size === tableSize(track)) return;
      const next = changeSize(track, size, edit.saved()?.track);
      if (!next) return;
      options.onSize(size);
      const gone = liveSpots(track).length - liveSpots(next).length;
      const removed = edit.apply(next);
      if (gone > 0) note(`${gone} ${gone === 1 ? "spot" : "spots"} off the table removed`);
      else if (removed) note(UNCOVERED);
    });
  }
  const discard = async () =>
    !edit.current().unsaved || (await ask("Discard changes?", "Discard", "Keep editing"));
  onScreen("build-open", async () => {
    if (!(await discard())) return;
    const { savedId: id, track, mode } = edit.current();
    options.onOpen({ id, code: trackId(track, mode) });
  });
  onScreen("build-save", () => saving.open());
  onScreen("build-menu", async () => {
    if (await discard()) options.onLeave();
  });
  const race = () => {
    const { track, mode } = edit.current();
    options.onRace(track, mode);
  };
  onScreen("build-race", race);
  onScreen("manual-race", race);

  // More: the actions on the whole track. Any choice but a switch closes it.
  const deleteButton = byId("build-delete");
  const shareButton = byId("build-share");
  const publishButton = byId("build-publish");
  const publishAsButton = byId("build-publish-as");
  const renameButton = byId("build-rename");
  const boostsButton = byId("build-boosts");
  /** What More offers for the track as it is: only a saved one is published. */
  const offer = () => {
    const { savedId, unsaved, track, mode } = edit.current();
    const at = unsaved ? undefined : savedId;
    const offered = at === undefined ? null : publishing.actions(at);
    publishButton.hidden = !offered?.publish;
    publishAsButton.hidden = !offered?.publishAs;
    renameButton.hidden = !offered?.rename;
    // Share is for a track with a code: a valid one, saved or not (spec 09-05).
    // Not for a track with old items until it is saved (spec 30-08).
    shareButton.hidden = !checkTrack(track, mode).ok || saving.stored()?.retired === true;
    // Delete track is for a saved track only, never an unsaved copy or a new grid.
    deleteButton.hidden = savedId === undefined;
    boostsButton.setAttribute("aria-pressed", String(track.boosts === true));
    return at;
  };
  onScreen("build-more", () => {
    const at = offer();
    // Whose it is, asked once; what More offers follows at its next opening.
    if (at !== undefined && syncing() && saving.stored()?.pub && publishing.yours(at) === null) {
      void publishing.askOwner(at);
    }
    shut(true);
    document.body.dataset.dialog = "more";
    arm();
  });
  const closeMore = () => {
    delete document.body.dataset.dialog;
    shut(false);
    arm();
  };
  /**
   * A button of the More panel: it closes the panel, then does its work.
   * @param {string} id @param {() => unknown} action
   */
  const onMore = (id, action) =>
    onButton(byId(id), () => {
      if (guarded() || document.body.dataset.dialog !== "more") return;
      closeMore();
      void action();
    });
  onMore("more-close", () => {});
  onButton(boostsButton, () => {
    if (guarded() || document.body.dataset.dialog !== "more") return;
    const { track } = edit.current();
    edit.apply(setOption(track, "boosts", !track.boosts));
    offer();
    arm();
  });
  onMore("build-share", async () => {
    const { track, mode } = edit.current();
    const code = trackId(track, mode);
    if (code === null) return;
    const text = await options.onShare(code, writeLayers(track, mode) ?? "");
    if (text) note(text);
  });
  /**
   * A publish or rename from More: its message shows if the same track is still in edit.
   * @param {(at: string) => Promise<string | null>} action
   */
  const sharing = (action) => async () => {
    const codeNow = () => trackId(edit.current().track, edit.current().mode);
    const at = edit.current().savedId;
    if (at === undefined) return;
    const code = codeNow();
    const text = await action(at);
    if (text && edit.current().savedId === at && codeNow() === code) note(text);
  };
  onMore(
    "build-publish",
    sharing((at) => publishing.publish(at, saving.nameCard)),
  );
  onMore(
    "build-publish-as",
    sharing((at) => publishing.publishAs(at, saving.nameCard, tracks.freeName(options.random))),
  );
  onMore(
    "build-rename",
    sharing((at) => publishing.rename(at, saving.nameCard)),
  );
  // New track: an empty grid, after asking when there are changes not saved.
  onMore("build-new", async () => {
    if (await discard()) options.onNew();
  });
  // Delete track: a saved track only, with the same question as ever.
  onMore("build-delete", async () => {
    const { savedId: gone, name } = edit.current();
    if (gone === undefined) return;
    // Yours, or not known to be another's: it stays published (spec 20-06).
    const kept = syncing() && saving.stored()?.pub && publishing.yours(gone) !== false;
    const question = kept
      ? `Delete ${name}? It stays published. Its times on this device and unpublished changes are lost`
      : `Delete ${name}?`;
    if (await ask(question, "Delete", "Cancel")) options.onDelete(gone);
  });

  return {
    /**
     * Put a saved track in edit, a copy with no id (unsaved, offered under its name), or a new
     * empty one, and show the menu.
     * @param {{ id?: string, name: string, mode: Mode, track: Track } | null} entry
     */
    open(entry) {
      editors.leave();
      view = "menu";
      edit.open(entry, options.size());
      show(SCREEN.menu);
      arm();
      if (saving.stored()?.retired) note(OLD_REMOVED);
      if (entry?.id !== undefined) options.onLoad(entry.id);
    },
    /**
     * The same track as the server has it now: drawn in place, with Undo as it was.
     * @param {{ id?: string, name: string, mode: Mode, track: Track }} entry
     */
    redraw(entry) {
      edit.open(entry, undefined, { keepHistory: true });
    },
    openBuilderMenu: () => openView("menu"),
    openManualBuilder: () => openView("manual"),
    generate,
    generateSpots: editors.scatter,
    /** Say something in the line of the screen that is up. */
    note,
    /** The stored name may have changed: a published one was seen. */
    refresh() {
      const mine = saving.stored();
      if (mine && mine.name !== edit.current().name) edit.rename(mine.name);
    },
    /** The saved track in edit, and whether it was touched since it was opened or saved. */
    shown() {
      const { savedId: id, unsaved: changed, track, mode } = edit.current();
      return { id, edits: edit.edits(), changed, code: trackId(track, mode) };
    },
    /** The line under a test drive's return: the screen it started from. */
    screen: () => SCREEN[view],
  };
}
