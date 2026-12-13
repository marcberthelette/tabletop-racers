// The track builder: the whole grid, a palette to drag tiles from, live problems, saving and a
// test drive. Touches are followed on the window, never by pointer capture.
import {
  cleanName,
  emptyTrack,
  move,
  place,
  remove,
  sameTiles,
  tileAt,
  turn,
} from "../game/builder.js?v=33b95e5";
import { generateLap } from "../game/generate.js?v=33b95e5";
import { checkTrack } from "../game/track.js?v=33b95e5";
import { tileSvg } from "../render/tiles.js?v=33b95e5";
import { ask } from "./dialog.js?v=33b95e5";

/**
 * @typedef {import("../game/track.js?v=33b95e5").Track} Track
 * @typedef {import("../game/track.js?v=33b95e5").Mode} Mode
 * @typedef {import("../game/track.js?v=33b95e5").TileType} TileType
 * @typedef {import("../storage.js?v=33b95e5").SavedTrack} SavedTrack
 */

/** How far a finger may move, in CSS pixels, and still be a tap that turns a tile. */
const TAP_SLOP = 10;

/** What the player reads when a save is refused. */
const REFUSED = {
  name: "A name is 1 to 30 characters",
  taken: "That name is taken",
  full: "The list is full: delete a track to save another",
  newer: "Saved by a newer version: reload",
  failed: "Could not save on this phone",
};

/** @param {string} id */
const byId = (id) => /** @type {HTMLElement} */ (document.getElementById(id));

/**
 * @param {{
 *   tracks: ReturnType<typeof import("../storage.js?v=33b95e5").createTracks>,
 *   world: import("../game/worlds.js?v=33b95e5").World,
 *   onRace: (track: Track, mode: Mode) => void,
 *   onLeave: () => void,
 * }} options
 */
export function createBuilder({ tracks, world, onRace, onLeave }) {
  const grid = byId("grid");
  const problems = byId("problems");
  const builderEl = byId("builder");
  const raceButton = /** @type {HTMLButtonElement} */ (byId("build-race"));
  const ghost = byId("ghost");
  const nameInput = /** @type {HTMLInputElement} */ (byId("track-name"));
  const saveMessage = byId("save-message");
  const saveConfirm = byId("save-confirm");
  const modeButtons = [...document.querySelectorAll("#builder [data-mode]")];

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

  function render() {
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
  onTap("build-race", () => {
    if (!raceButton.disabled) onRace(track, mode);
  });
  onTap("build-menu", async () => {
    if (!dirty() || (await ask("Discard changes?", "Discard", "Keep editing"))) onLeave();
  });

  // Saving: a name, and a warning first when the save would clear best times.
  let warned = false;
  onTap("build-save", () => {
    nameInput.value = name;
    saveMessage.textContent = "";
    saveConfirm.textContent = "Save track";
    warned = false;
    builderEl.inert = true;
    document.body.dataset.dialog = "save";
  });
  const close = () => {
    delete document.body.dataset.dialog;
    // Shut a moment longer, so a double tap on Save track cannot land on a tile under the dim.
    setTimeout(() => (builderEl.inert = false), 300);
  };
  const confirm = () => {
    if (!warned && id !== undefined && tracks.clearsBests(id, track)) {
      warned = true;
      saveMessage.textContent = "These changes clear this track's best times";
      saveConfirm.textContent = "Save anyway";
      return;
    }
    const result = tracks.save({ id, name: nameInput.value, mode, track });
    if (!result.ok) {
      saveMessage.textContent = REFUSED[result.reason];
      return;
    }
    id = result.id;
    name = cleanName(nameInput.value) ?? name;
    saved = { mode, track };
    close();
    render();
  };
  onTap("save-confirm", confirm);
  onTap("save-cancel", close);
  nameInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") confirm();
  });

  return {
    /**
     * Open a saved track, or a new empty one.
     * @param {SavedTrack | null} entry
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
