// The track builder: the whole grid, a palette to drag tiles from, live problems, saving and a
// test drive, with Open and the More panel (spec 19-04). Touches are followed on the window, never
// by pointer capture.
import {
  emptyTrack,
  move,
  nameKey,
  place,
  remove,
  sameTiles,
  saveCase,
  tileAt,
  turn,
} from "../game/builder.js";
import { writeCode } from "../game/code.js";
import { generateLap } from "../game/generate.js";
import { BREAKFAST_NAMES, joinName, readTrackName } from "../game/track-names.js";
import { checkTrack } from "../game/track.js";
import { onTap as onButton } from "../input/tap.js";
import { tileSvg } from "../render/tiles.js";
import { ask, tell } from "./dialog.js";

/**
 * @typedef {import("../game/track.js").Track} Track
 * @typedef {import("../game/track.js").Mode} Mode
 * @typedef {import("../game/track.js").TileType} TileType
 * @typedef {import("../storage.js").SavedTrack} SavedTrack
 */

/** How far a finger may move, in CSS pixels, and still be a tap that turns a tile. */
const TAP_SLOP = 10;

/** What the player reads when a save is refused. */
const REFUSED = {
  name: "Pick the words from the boxes",
  taken: "That name is taken",
  full: "The list is full: delete a track to save another",
  newer: "Saved by a newer version: reload",
  failed: "Could not save on this phone",
};

/** @param {string} id */
const byId = (id) => /** @type {HTMLElement} */ (document.getElementById(id));

/**
 * @param {{
 *   tracks: ReturnType<typeof import("../storage.js").createTracks>,
 *   world: import("../game/worlds.js").World,
 *   onRace: (track: Track, mode: Mode) => void,
 *   onSaved: (id: string) => void,
 *   onLeave: () => void,
 *   onOpen: (open: { id: string | undefined, code: string | null }) => void,
 *   onNew: () => void,
 *   onDelete: (id: string) => void,
 *   onShare: (code: string) => Promise<string | null>,
 *   publishable: (id: string, code: string) => boolean,
 *   onPublish: (id: string, code: string) => Promise<string | null>,
 *   bestText: (code: string, mode: Mode) => string | null,
 *   hasTimes: (code: string, mode: Mode) => boolean,
 *   isPublished: (code: string) => boolean,
 *   random: () => number,
 *   guarded: () => boolean,
 *   arm: () => void,
 * }} options `onOpen` picks another track, told the one on the grid; `publishable` whether the
 *   saved track may be published; `guarded` and `arm` are the tap guard. `bestText` says a code's best time ("best 0:38.20 · 3 laps"), or null for none;
 *   `hasTimes` whether a code has a best time at any laps, `isPublished` whether it is on the
 *   server's boards; `random` draws a track name
 */
export function createBuilder({
  tracks,
  world,
  onRace,
  onSaved,
  onLeave,
  onOpen,
  onNew,
  onDelete,
  onShare,
  publishable,
  onPublish,
  bestText,
  hasTimes,
  isPublished,
  random,
  guarded,
  arm,
}) {
  const grid = byId("grid");
  const problems = byId("problems");
  const builderEl = byId("builder");
  const raceButton = /** @type {HTMLButtonElement} */ (byId("build-race"));
  const ghost = byId("ghost");
  const picker = /** @type {HTMLSelectElement[]} */ (
    ["name-prefix1", "name-prefix2", "name-noun", "name-postfix"].map(byId)
  );
  const [prefix1, prefix2, noun, postfix] = picker;
  const saveTitle = byId("save-title");
  const saveLead = byId("save-lead");
  const nameLine = byId("name-line");
  const confirmButton = byId("save-confirm");
  const newButton = byId("save-new");
  const saveMessage = byId("save-message");
  const modeButtons = [...document.querySelectorAll("#builder [data-mode]")];
  const deleteButton = byId("build-delete");
  const shareButton = byId("build-share");
  const publishButton = byId("build-publish");

  /** @type {HTMLElement[][]} */
  const cells = [];
  const { cols, rows } = emptyTrack();
  for (let y = 0; y < rows; y++) {
    cells.push([]);
    for (let x = 0; x < cols; x++) {
      const cell = document.createElement("div");
      cell.className = "cell";
      cell.dataset.x = String(x);
      cell.dataset.y = String(y);
      grid.append(cell);
      cells[y].push(cell);
    }
  }

  /** @type {string | undefined} */
  let id;
  let name = "";
  /** @type {Mode} */
  let mode = "laps";
  /** @type {Track} */
  let track = emptyTrack();
  /** What was last saved, to tell unsaved changes. @type {{ mode: Mode, track: Track } | null} */
  let saved = null;

  /** The tiles Generate last put on the grid, to tell whether the player has changed them. @type {Track | null} */
  let generated = null;

  const dirty = () =>
    saved ? saved.mode !== mode || !sameTiles(saved.track, track) : track.tiles.length > 0;

  /** What was just saved shows in the line under the grid until the next edit, or 4 seconds. */
  let noteTimer = 0;
  /** @param {string} text */
  const note = (text) => {
    problems.textContent = text;
    noteTimer = window.setTimeout(render, 4000);
  };

  function render() {
    clearTimeout(noteTimer);
    const check = checkTrack(track, mode);
    const found = check.ok ? [] : check.problems;
    /** @type {Map<string, string>} */
    const marks = new Map();
    for (const p of found) {
      const key = p.cell && `${p.cell.x},${p.cell.y}`;
      if (key && !marks.has(key)) marks.set(key, p.message);
    }
    for (const row of cells) {
      for (const cell of row) {
        const x = Number(cell.dataset.x);
        const y = Number(cell.dataset.y);
        const tile = tileAt(track, x, y);
        const shown = tile ? `${tile.type} ${tile.rotation}` : "";
        if ((cell.dataset.shown ?? "") !== shown) {
          cell.dataset.shown = shown;
          cell.innerHTML = tile ? tileSvg(tile.type, world) : "";
          if (tile) {
            cell.dataset.type = tile.type;
            cell.dataset.rotation = String(tile.rotation);
            /** @type {HTMLElement} */ (cell.firstElementChild).style.transform =
              `rotate(${tile.rotation}deg)`;
          } else {
            delete cell.dataset.type;
            delete cell.dataset.rotation;
          }
        }
        const message = marks.get(`${x},${y}`);
        if (message) cell.dataset.problem = message;
        else delete cell.dataset.problem;
      }
    }
    const messages = [...new Set(found.map((p) => p.message))];
    problems.textContent = `${name || "New track"}: ${messages.join(" · ") || "ready to race"}`;
    raceButton.disabled = !check.ok;
    // Share is for a track with a code: a valid one, saved or not (spec 09-05).
    shareButton.hidden = !check.ok;
    // Delete track is for a saved track only, never an unsaved copy or a new grid.
    deleteButton.hidden = id === undefined;
    for (const b of modeButtons) {
      b.setAttribute("aria-pressed", String(/** @type {HTMLElement} */ (b).dataset.mode === mode));
    }
  }

  // Dragging and tapping. A gesture starts on a palette piece (a new tile) or a placed tile.
  /** @type {{ pointer: number, type: TileType, rotation: number, from: HTMLElement | null, x: number, y: number, moved: boolean } | null} */
  let gesture = null;
  /** @param {PointerEvent} e */
  const showGhost = (e) => {
    if (!gesture) return;
    if (ghost.dataset.type !== gesture.type) {
      ghost.dataset.type = gesture.type;
      ghost.innerHTML = tileSvg(gesture.type, world);
    }
    ghost.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -50%) rotate(${gesture.rotation}deg)`;
    ghost.hidden = false;
  };
  const end = () => {
    gesture?.from?.classList.remove("lit");
    gesture = null;
    ghost.hidden = true;
  };

  for (const piece of document.querySelectorAll("#palette [data-piece]")) {
    piece.innerHTML = tileSvg(
      /** @type {TileType} */ (/** @type {HTMLElement} */ (piece).dataset.piece),
      world,
    );
    piece.addEventListener("pointerdown", (event) => {
      const e = /** @type {PointerEvent} */ (event);
      const type = /** @type {TileType} */ (/** @type {HTMLElement} */ (piece).dataset.piece);
      gesture = {
        pointer: e.pointerId,
        type,
        rotation: 0,
        from: null,
        x: e.clientX,
        y: e.clientY,
        moved: true,
      };
      showGhost(e);
    });
  }
  grid.addEventListener("pointerdown", (e) => {
    const cell = /** @type {HTMLElement | null} */ (
      /** @type {Element} */ (e.target).closest(".cell")
    );
    const tile = cell && tileAt(track, Number(cell.dataset.x), Number(cell.dataset.y));
    if (!cell || !tile) return;
    cell.classList.add("lit");
    gesture = {
      pointer: e.pointerId,
      type: tile.type,
      rotation: tile.rotation,
      from: cell,
      x: e.clientX,
      y: e.clientY,
      moved: false,
    };
  });
  addEventListener("pointermove", (e) => {
    if (!gesture || e.pointerId !== gesture.pointer) return;
    if (!gesture.moved && Math.hypot(e.clientX - gesture.x, e.clientY - gesture.y) > TAP_SLOP) {
      gesture.moved = true;
    }
    if (gesture.moved) showGhost(e);
  });
  addEventListener("pointerup", (e) => {
    if (!gesture || e.pointerId !== gesture.pointer) return;
    const target = /** @type {HTMLElement | null} */ (
      document.elementFromPoint(e.clientX, e.clientY)?.closest("#grid .cell") ?? null
    );
    const to = target && [Number(target.dataset.x), Number(target.dataset.y)];
    const from = gesture.from && [Number(gesture.from.dataset.x), Number(gesture.from.dataset.y)];
    if (!from) {
      if (to) track = place(track, to[0], to[1], gesture.type);
    } else if (!gesture.moved) track = turn(track, from[0], from[1]);
    else if (to) track = move(track, from[0], from[1], to[0], to[1]);
    else track = remove(track, from[0], from[1]);
    end();
    render();
  });
  addEventListener("pointercancel", end);

  /** @param {string} selector @param {() => void} fn */
  const onTap = (selector, fn) => byId(selector).addEventListener("pointerdown", fn);
  for (const b of modeButtons) {
    b.addEventListener("pointerdown", () => {
      mode = /** @type {Mode} */ (/** @type {HTMLElement} */ (b).dataset.mode);
      render();
    });
  }
  /**
   * Fill the grid with a random lap track. Tiles the player placed are replaced only after asking.
   * @param {number} [seed] a whole 32-bit number; a new one for every tap unless a test gives it
   */
  async function generate(seed) {
    const untouched = track.tiles.length === 0 || (generated && sameTiles(generated, track));
    if (!untouched && !(await ask("Replace the tiles on the grid?", "Replace", "Keep editing"))) {
      return;
    }
    mode = "laps";
    track = generateLap(seed ?? crypto.getRandomValues(new Uint32Array(1))[0], track);
    generated = track;
    render();
  }
  onTap("build-generate", () => generate());

  // More: the actions on the whole track. Any choice closes it.
  onTap("build-more", () => {
    if (document.body.dataset.dialog) return;
    const code = writeCode(track, mode);
    publishButton.hidden = id === undefined || code === null || dirty() || !publishable(id, code);
    builderEl.inert = true;
    document.body.dataset.dialog = "more";
    arm();
  });
  const closeMore = () => {
    delete document.body.dataset.dialog;
    builderEl.inert = false;
    arm();
  };
  /**
   * A button of the More panel: it closes the panel, then does its work.
   * @param {string} name @param {() => unknown} action
   */
  const onMore = (name, action) =>
    onButton(byId(name), () => {
      if (guarded() || document.body.dataset.dialog !== "more") return;
      closeMore();
      void action();
    });
  onMore("more-close", () => {});
  onMore("build-share", async () => {
    const code = writeCode(track, mode);
    if (code === null) return;
    const text = await onShare(code);
    if (text) note(text);
  });
  onMore("build-publish", async () => {
    const at = id;
    const code = writeCode(track, mode);
    if (at === undefined || code === null) return;
    const text = await onPublish(at, code);
    // Dropped when another track is on the grid by then.
    if (text && id === at && writeCode(track, mode) === code) note(text);
  });
  onTap("build-open", async () => {
    if (document.body.dataset.dialog) return;
    if (dirty() && !(await ask("Discard changes?", "Discard", "Keep editing"))) return;
    onOpen({ id, code: writeCode(track, mode) });
  });
  onTap("build-race", () => {
    if (!raceButton.disabled) onRace(track, mode);
  });
  onTap("build-menu", async () => {
    if (!dirty() || (await ask("Discard changes?", "Discard", "Keep editing"))) onLeave();
  });

  // New track: an empty grid, after asking when there are changes not saved.
  onMore("build-new", async () => {
    if (!dirty() || (await ask("Discard changes?", "Discard", "Keep editing"))) onNew();
  });
  // Delete track: a saved track only, with the same question as ever.
  onMore("build-delete", async () => {
    const gone = id;
    if (gone === undefined) return;
    if (await ask(`Delete ${name}?`, "Delete", "Cancel")) onDelete(gone);
  });

  // The four boxes of a name: one or two words before the noun, the noun, and an optional last
  // word. Optional boxes start on a dash, for none.
  /** @param {HTMLSelectElement} box @param {readonly string[]} words @param {boolean} optional */
  const fill = (box, words, optional) => {
    if (optional) box.append(new Option("—", ""));
    for (const word of words) box.append(new Option(word, word));
  };
  fill(prefix1, BREAKFAST_NAMES.prefixes, false);
  fill(prefix2, BREAKFAST_NAMES.prefixes, true);
  fill(noun, BREAKFAST_NAMES.nouns, false);
  fill(postfix, BREAKFAST_NAMES.postfixes, true);
  /** The name the boxes show. */
  const picked = () =>
    joinName({
      prefixes: [prefix1.value, prefix2.value].filter((w) => w !== ""),
      noun: noun.value,
      postfix: postfix.value === "" ? null : postfix.value,
    });
  const showPicked = () => (nameLine.textContent = picked());
  /** Set the boxes to a name; one that does not read gets a random free name. @param {string} text */
  const setPicker = (text) => {
    const parts = readTrackName(text) ?? readTrackName(tracks.freeName(random));
    if (!parts) return;
    prefix1.value = parts.prefixes[0];
    prefix2.value = parts.prefixes[1] ?? "";
    noun.value = parts.noun;
    postfix.value = parts.postfix ?? "";
    showPicked();
  };
  for (const box of picker) box.addEventListener("change", showPicked);
  onTap("name-random", () => {
    if (document.body.dataset.dialog === "save") setPicker(tracks.freeName(random));
  });

  // Saving. A track that already exists is said at once, before any name is asked.
  /** @param {string} name @param {string} code */
  const exists = (name, code) =>
    tell(`This track already exists: ${name} · ${bestText(code, mode) ?? "no best time yet"}`);
  /** Which Save the card is for, set when it opens. @type {"new" | "rename" | "changed"} */
  let kind = "new";
  onTap("build-save", () => {
    if (document.body.dataset.dialog) return;
    const same = tracks.existing(id, mode, track);
    if (same) {
      exists(same.name, same.code);
      return;
    }
    kind = saveCase(
      { id, mode: saved?.mode ?? mode, track: saved?.track ?? track },
      { mode, track },
    );
    // A new track offers its own name if it has a good one (a built-in track's copy), else a random one.
    setPicker(kind === "new" && readTrackName(name) === null ? tracks.freeName(random) : name);
    saveTitle.textContent =
      kind === "new" ? "Name your track" : kind === "rename" ? "Rename track" : "Save changes";
    confirmButton.textContent = kind === "changed" ? `Replace ${name}` : "Save";
    newButton.hidden = kind !== "changed";
    // What stays behind with the old layout when it is replaced.
    const old =
      kind === "changed" && id !== undefined
        ? tracks.list().tracks.find((t) => t.id === id)?.code
        : null;
    const lead = [
      old && hasTimes(old, mode) ? "Its best times stay with the old layout" : "",
      old && isPublished(old) ? "Its board stays with the old layout" : "",
    ].filter(Boolean);
    saveLead.textContent = lead.join(". ");
    saveLead.hidden = lead.length === 0;
    saveMessage.textContent = "";
    builderEl.inert = true;
    document.body.dataset.dialog = "save";
  });
  const close = () => {
    delete document.body.dataset.dialog;
    // Shut a moment longer, so a double tap on Save track cannot land on a tile under the dim.
    setTimeout(() => (builderEl.inert = false), 300);
  };
  /**
   * Save under a name: over this track (`over`) or as a new one.
   * @param {string} newName @param {boolean} over
   */
  const write = (newName, over) => {
    const result = tracks.save({ id: over ? id : undefined, name: newName, mode, track });
    if (!result.ok) {
      if (result.reason === "exists") {
        close();
        const same = tracks.existing(id, mode, track);
        if (same) exists(same.name, same.code);
      } else saveMessage.textContent = REFUSED[result.reason];
      return;
    }
    id = result.id;
    onSaved(id);
    name = newName.trim();
    saved = { mode, track };
    close();
    render();
    if (result.code) {
      const best = bestText(result.code, mode);
      note(
        !over || result.gone
          ? `New track: ${name} · ${best ?? "no best time yet"}`
          : best
            ? `Saved: ${best}`
            : result.same
              ? "Saved: no best time yet"
              : "New track: no best time yet",
      );
    }
  };
  // Save and Replace go over this track (a new one has no id yet); a second tap finds the card shut.
  const confirm = () => {
    if (document.body.dataset.dialog === "save") write(picked(), true);
  };
  // Save as new track leaves the original as it was. The original's own name draws a free one.
  const saveNew = () => {
    if (document.body.dataset.dialog !== "save") return;
    const wanted = picked();
    write(nameKey(wanted) === nameKey(name) ? tracks.freeName(random) : wanted, false);
  };
  onTap("save-confirm", confirm);
  onTap("save-new", saveNew);
  onTap("save-cancel", close);

  return {
    /**
     * Open a saved track, a copy with no id (unsaved, offered under its name), or a new empty one.
     * @param {{ id?: string, name: string, mode: Mode, track: Track } | null} entry
     */
    open(entry) {
      id = entry?.id;
      name = entry?.name ?? "";
      mode = entry?.mode ?? "laps";
      track = entry?.track ?? emptyTrack();
      saved = entry ? { mode, track } : null;
      generated = null;
      render();
    },
    generate,
  };
}
