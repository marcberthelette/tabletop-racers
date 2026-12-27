// The track builder: the whole grid, a palette to drag tiles from, live problems, saving and a
// test drive, with Open and the More panel (spec 19-04). Touches are followed on the window, never
// by pointer capture.
import {
  dragSpot,
  emptyTrack,
  flip,
  move,
  nameKey,
  place,
  remove,
  resurfaced,
  sameEdit,
  saveCase,
  setOption,
  spotAt,
  tapSpot,
  tileAt,
  toggleWaypoint,
  turn,
  uncover,
} from "../game/builder.js";
import { canFlip, footprint, isBend, sizeOf } from "../game/pieces.js";
import { isWaypoint, trackId, waypointsOf, writeLayers } from "../game/layers.js";
import { generateLap } from "../game/generate.js";
import { generateSpots } from "../game/obstacles.js";
import { extrasOf } from "../game/spots.js";
import { guide, placeStart, turnStart } from "../game/guide.js";
import { emptyHistory, record, redo, undo } from "../game/history.js";
import { BREAKFAST_NAMES, joinName, readTrackName } from "../game/track-names.js";
import { checkTrack } from "../game/track.js";
import { onTap as onButton } from "../input/tap.js";
import { courseLayerSvg, itemIconSvg, pieceItemsSvg, spotsSvg, tileSvg } from "../render/tiles.js";
import { ask, tell } from "./dialog.js";
import { createSteps, isLoneStart } from "./steps.js";

/**
 * @typedef {import("../game/track.js").Track} Track
 * @typedef {import("../game/track.js").Mode} Mode
 * @typedef {import("../game/track.js").TileType} TileType
 * @typedef {import("../game/track.js").Tile} Tile
 * @typedef {import("../storage.js").SavedTrack} SavedTrack
 * @typedef {{ length: import("../game/generate.js").Length, road: import("../game/generate.js").Road, extras: boolean }} GenerateChoices
 */

const NO_ROOM = "No room to turn";
const TURN_INSTEAD = "Turn this piece instead";
const SAME_FLIPPED = "This piece looks the same flipped";
/** What the Step by step button reads on a track it cannot build (spec 32-13). */
const NO_STEPS = "Step by step cannot build split roads";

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

const NOT_AUTHOR = "Only its author can change these waypoints";
const NOT_ADDED = "A removed waypoint cannot be added back";
const NOT_SAVED = "Not saved: try again later";
const SYNC_OFF = "Turn Sync on to change waypoints";
const CLOSED = "Loop closed: ready to race";
const NO_START = "No room for a start line here";
const CLEAN_LINE = "No cup or cereal on the start or finish";
const NO_MORE_SPOTS = "No more room for spills";
const OLD_REMOVED = "The old spills and objects were removed";
const UNCOVERED = "A cup or cereal under the start or finish was removed";
/** How long after a piece lands the next tap is ignored, so a double tap places one (spec 26-03). */
const PLACE_PAUSE = 300;
const CLEARS = "Your best times for this track will be cleared";
/** Why a tile's waypoint cannot be changed. */
const LOCKED = {
  empty: "",
  locked: "The start and finish are always waypoints",
  last: "A lap needs one waypoint besides the start/finish",
};

/** Why a piece that is always a waypoint stays one. @type {Partial<Record<TileType, string>>} */
const ALWAYS = {
  jump: "A jump is always a waypoint",
  cross: "A cross is always a waypoint",
  junction: "A junction is always a waypoint",
};

/** @param {string} id */
const byId = (id) => /** @type {HTMLElement} */ (document.getElementById(id));

/**
 * @param {{
 *   tracks: ReturnType<typeof import("../storage.js").createTracks>,
 *   world: import("../game/worlds.js").World,
 *   onRace: (track: Track, mode: Mode) => void,
 *   onSaved: (id: string) => void,
 *   onCleared: () => void,
 *   onLeave: () => void,
 *   onOpen: (open: { id: string | undefined, code: string | null }) => void,
 *   onNew: () => void,
 *   onDelete: (id: string) => void,
 *   onShare: (code: string, layers: string) => Promise<string | null>,
 *   publishing: ReturnType<typeof import("./publishing.js").createPublishing>,
 *   removeWaypoints: (code: string, layers: string) => Promise<{ accepted: boolean, problem: string | null }>,
 *   syncing: () => boolean,
 *   onLoad: (id: string) => void,
 *   bestText: (code: string, mode: Mode) => string | null,
 *   hasTimes: (code: string, mode: Mode) => boolean,
 *   isPublished: (code: string) => boolean,
 *   random: () => number,
 *   car: () => import("../game/worlds.js").Part[],
 *   choices: () => GenerateChoices,
 *   onChoose: (picked: GenerateChoices) => void,
 *   amount: () => import("../game/obstacles.js").Amount,
 *   onAmount: (amount: import("../game/obstacles.js").Amount) => void,
 *   guarded: () => boolean,
 *   arm: () => void,
 * }} options `removeWaypoints` sends a published track's removals and answers whether the server
 *   took them and what went wrong, or null; `onOpen` picks another track, told the one on the grid; `publishing` publishes and
 *   renames a saved track; `onLoad` hears each saved track put on the grid; `guarded` and `arm` are the tap guard. `bestText` says a code's best time ("best 0:38.20 · 3 laps"), or null for none;
 *   `hasTimes` whether a code has a best time at any laps, `isPublished` whether it is on the
 *   server's boards; `car` is the player's car, drawn while building step by step; `random` draws a track name; `choices` is what Generate is asked for and `onChoose` keeps it, `amount` and `onAmount` the same for Generate obstacles
 */
export function createBuilder({
  tracks,
  world,
  onRace,
  onSaved,
  onCleared,
  onLeave,
  onOpen,
  onNew,
  onDelete,
  onShare,
  publishing,
  removeWaypoints,
  syncing,
  onLoad,
  bestText,
  hasTimes,
  isPublished,
  random,
  car,
  choices,
  onChoose,
  amount,
  onAmount,
  guarded,
  arm,
}) {
  const grid = byId("grid");
  const problems = byId("problems");
  const builderEl = byId("builder");
  const raceButton = /** @type {HTMLButtonElement} */ (byId("build-race"));
  const waypointsButton = /** @type {HTMLButtonElement} */ (byId("build-waypoints"));
  const pieces = /** @type {HTMLButtonElement[]} */ ([
    ...document.querySelectorAll("#palette [data-piece]"),
  ]);
  /** The grid edits waypoints, not tiles (spec 21-08). */
  let waypointing = false;
  /** A tap mirrors a piece (spec 22-05); never together with waypoints. */
  let flipping = false;
  const flipButton = /** @type {HTMLButtonElement} */ (byId("build-flip"));
  /** A tap places what is picked on the table (spec 30-05); never with Flip or waypoints. */
  let surfacing = false;
  /** @typedef {import("../game/spots.js").SpotKind} Pick */
  /** @type {Pick} */
  let pick = "honey";
  const surfaceButton = /** @type {HTMLButtonElement} */ (byId("build-surfaces"));
  const itemButtons = /** @type {HTMLButtonElement[]} */ ([
    ...document.querySelectorAll("#palette [data-item]"),
  ]);
  const generateButton = byId("build-generate");
  const undoButton = /** @type {HTMLButtonElement} */ (byId("build-undo"));
  const redoButton = /** @type {HTMLButtonElement} */ (byId("build-redo"));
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
  const publishAsButton = byId("build-publish-as");
  const renameButton = byId("build-rename");
  const tableButtons = /** @type {HTMLElement[]} */ ([
    ...document.querySelectorAll("#builder [data-table]"),
  ]);
  const boostsButton = byId("build-boosts");
  const namePicker = byId("name-picker");
  const randomButton = byId("name-random");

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

  // An open table's cereal, in one layer under the spots (spec 33-01).
  const courseLayer = document.createElement("div");
  courseLayer.id = "course-layer";
  grid.append(courseLayer);
  let courseShown = "";
  /** How a piece is drawn outside the grid's cells, by the table of the track on it. */
  const tableOf = (/** @type {"piece" | "grid"} */ as = "piece") => (track.open ? as : null);
  /** Which table the palette is drawn for. */
  let paletteTable = "";
  function drawPalette() {
    const table = tableOf();
    if (paletteTable === String(table)) return;
    paletteTable = String(table);
    for (const piece of pieces) {
      piece.innerHTML = tileSvg(/** @type {TileType} */ (piece.dataset.piece), world, false, table);
    }
  }

  // Everything placed anywhere on the table, in one layer over the whole grid (spec 30-04).
  const spotLayer = document.createElement("div");
  spotLayer.id = "spot-layer";
  grid.append(spotLayer);
  let spotsShown = "";

  /** @type {string | undefined} */
  let id;
  let name = "";
  /** @type {Mode} */
  let mode = "laps";
  /** @type {Track} */
  let track = emptyTrack();
  /** What was last saved, to tell unsaved changes. @type {{ mode: Mode, track: Track } | null} */
  let saved = null;

  /** The player's steps on the grid, gone when another track is opened (spec 26-01). */
  let history = emptyHistory();

  /** Building step by step (spec 26-03): only offered pieces go on the grid. */
  let stepping = false;
  /** When the next tap may place or turn a piece. */
  let placeAt = 0;
  /** Said under the grid once it is next drawn: what an edit took with it. */
  let pending = "";

  /** Changes with every track opened and every edit, so a late answer can tell. */
  let edits = 0;
  /** The saved track on the grid as stored, or undefined. */
  const stored = () =>
    id === undefined ? undefined : tracks.list().tracks.find((t) => t.id === id);

  /** The tiles Generate last put on the grid, to tell whether the player has changed them. @type {Track | null} */
  let generated = null;
  /** The obstacles Generate obstacles last laid, to tell whether the player has changed them. */
  let laid = "";

  const bare = () => sameEdit(emptyTrack(), track);
  const dirty = () => (saved ? saved.mode !== mode || !sameEdit(saved.track, track) : !bare());

  /** The saved track is its published layout, and so is the grid: only removals go. */
  const publishedSame = () => {
    const mine = stored();
    return mine?.pub && mine.code === mine.pub && trackId(track, mode) === mine.pub ? mine : null;
  };

  /** What was just saved shows in the line under the grid until the next edit, or 4 seconds. */
  let noteTimer = 0;
  /** @param {string} text */
  const note = (text) => {
    problems.textContent = text;
    noteTimer = window.setTimeout(render, 4000);
  };

  /**
   * A player's action: the grid takes what it made, and Undo can take it back.
   * @param {Track} next @param {Mode} [nextMode]
   */
  const step = (next, nextMode = mode) => {
    // In the same step as the edit, so one Undo brings both back.
    const covered = uncover(track, next, nextMode);
    next = covered.track;
    if (covered.removed) pending = UNCOVERED;
    history = record(history, { mode, track }, { mode: nextMode, track: next });
    track = next;
    mode = nextMode;
    edits++;
  };

  const steps = createSteps({
    palette: byId("palette"),
    grid,
    cells,
    world,
    car,
    onPick: (choice) => {
      if (document.body.dataset.dialog || performance.now() < placeAt) return;
      placeAt = performance.now() + PLACE_PAUSE;
      step(choice.track);
      if (guide(track).state === "closed") why(CLOSED);
      else render();
    },
  });

  /** The line under the grid while building step by step. @param {Extract<import("../game/guide.js").Guide, { state: "empty" | "open" }>} found */
  const stepLine = (found) => {
    if (found.state === "empty") return "Tap where the start goes";
    if (found.choices.length === 0) {
      return history.past.length > 0
        ? "No way back from here: undo"
        : "No way forward: tap Done and move a piece";
    }
    return isLoneStart(track) ? "Tap the start to turn it, or pick a piece" : "Pick the next piece";
  };

  function render() {
    clearTimeout(noteTimer);
    const found = stepping ? guide(track) : null;
    // A loop, or a grid with no road to follow, such as after Undo, ends the mode.
    const on = found?.state === "empty" || found?.state === "open" ? found : null;
    stepping = on !== null;
    steps.show(on && { track, found: on });
    undoButton.disabled = history.past.length === 0;
    redoButton.disabled = history.future.length === 0;
    const check = checkTrack(track, mode);
    // An open road is no problem while it is being built.
    const problemList = check.ok || stepping ? [] : check.problems;
    waypointing &&= check.ok;
    // Offered only for a track that can be raced.
    waypointsButton.hidden = !check.ok || stepping;
    waypointsButton.setAttribute("aria-pressed", String(waypointing));
    surfacing &&= check.ok && !stepping;
    surfaceButton.hidden = !check.ok || stepping;
    surfaceButton.setAttribute("aria-pressed", String(surfacing));
    generateButton.textContent = surfacing ? "Generate obstacles" : "Generate";
    for (const b of itemButtons) {
      b.hidden = !surfacing;
      b.setAttribute("aria-pressed", String(b.dataset.item === pick));
    }
    // The road pieces make way for the items; step by step has hidden its own.
    if (surfacing) for (const piece of pieces) piece.hidden = true;
    flipButton.setAttribute("aria-pressed", String(flipping));
    for (const piece of pieces) piece.disabled = waypointing || flipping;
    /** A cell's problem, and which of its sides are the edge of its piece. @type {Map<string, { message: string, edges: string[] }>} */
    const marks = new Map();
    for (const p of problemList) {
      if (!p.cell) continue;
      const tile = tileAt(track, p.cell.x, p.cell.y);
      // The outline goes round the whole piece.
      const covered = tile ? footprint(tile) : [p.cell];
      const has = (/** @type {number} */ x, /** @type {number} */ y) =>
        covered.some((c) => c.x === x && c.y === y);
      for (const { x, y } of covered) {
        const edges = [
          !has(x - 1, y) && "left",
          !has(x + 1, y) && "right",
          !has(x, y - 1) && "top",
          !has(x, y + 1) && "bottom",
        ].filter((e) => e !== false);
        if (!marks.has(`${x},${y}`)) marks.set(`${x},${y}`, { message: p.message, edges });
      }
    }
    for (const row of cells) {
      for (const cell of row) {
        const x = Number(cell.dataset.x);
        const y = Number(cell.dataset.y);
        // A piece is drawn from its top-left cell, over the others it covers.
        const covering = tileAt(track, x, y);
        const tile = covering?.x === x && covering.y === y ? covering : undefined;
        const shown = tile
          ? `${tile.type} ${tile.rotation} ${tile.flip === true} ${track.open === true}`
          : "";
        // In the track's coordinates: a cup's side follows the way the race runs.
        const items = tile ? pieceItemsSvg(track, mode, tile) : "";
        if ((cell.dataset.shown ?? "") !== shown + items) {
          cell.dataset.shown = shown + items;
          cell.innerHTML = tile
            ? tileSvg(tile.type, world, tile.flip, tableOf("grid")) + items
            : "";
          if (tile?.item) cell.dataset.item = tile.item;
          else delete cell.dataset.item;
          if (tile) {
            cell.dataset.type = tile.type;
            cell.dataset.rotation = String(tile.rotation);
            if (tile.flip) cell.dataset.flip = "";
            else delete cell.dataset.flip;
            const svg = /** @type {HTMLElement} */ (cell.firstElementChild);
            lay(svg, tile);
            const over = /** @type {HTMLElement | null} */ (cell.querySelector("svg.items"));
            if (over) {
              const size = sizeOf(tile);
              over.style.width = `calc(var(--cell) * ${size.cols})`;
              over.style.height = `calc(var(--cell) * ${size.rows})`;
            }
          } else {
            delete cell.dataset.type;
            delete cell.dataset.rotation;
            delete cell.dataset.flip;
            delete cell.dataset.item;
          }
        }
        if (waypointing && tile) {
          cell.dataset.way = isWaypoint(tile) ? "on" : "off";
          // A jump's flag stands on its first ramp, not over its gap (spec 32-05).
          const size = tile.type === "jump" ? { cols: 1, rows: 1 } : sizeOf(tile);
          cell.style.setProperty("--w", String(size.cols));
          cell.style.setProperty("--h", String(size.rows));
        } else delete cell.dataset.way;
        const mark = marks.get(`${x},${y}`);
        for (const side of ["left", "right", "top", "bottom"]) {
          cell.classList.toggle(`edge-${side}`, mark?.edges.includes(side) === true);
        }
        if (mark) cell.dataset.problem = mark.message;
        else delete cell.dataset.problem;
      }
    }
    const course = track.open ? courseLayerSvg(track) : "";
    if (course !== courseShown) courseLayer.innerHTML = courseShown = course;
    drawPalette();
    showSpots(spotsOf(track));
    const messages = [...new Set(problemList.map((p) => p.message))];
    problems.textContent = on
      ? stepLine(on)
      : `${name || "New track"}: ${messages.join(" · ") || "ready to race"}`;
    raceButton.disabled = !check.ok;
    // Share is for a track with a code: a valid one, saved or not (spec 09-05).
    // Not for a track with old items until it is saved (spec 30-08).
    shareButton.hidden = !check.ok || stored()?.retired === true;
    // Delete track is for a saved track only, never an unsaved copy or a new grid.
    deleteButton.hidden = id === undefined;
    for (const b of modeButtons) {
      b.setAttribute("aria-pressed", String(/** @type {HTMLElement} */ (b).dataset.mode === mode));
    }
    for (const b of tableButtons) {
      const on = (b.dataset.table === "open") === (track.open === true);
      b.setAttribute("aria-pressed", String(on));
    }
    boostsButton.setAttribute("aria-pressed", String(track.boosts === true));
    if (pending) note(pending);
    pending = "";
  }

  /**
   * Draw a piece's unturned picture over the cells it covers as placed, turned about its middle.
   * @param {HTMLElement} svg @param {Tile} tile
   */
  function lay(svg, tile) {
    const flat = sizeOf({ type: tile.type, rotation: 0 });
    const placed = sizeOf(tile);
    Object.assign(svg.style, {
      width: `calc(var(--cell) * ${flat.cols})`,
      height: `calc(var(--cell) * ${flat.rows})`,
      left: `calc(var(--cell) * ${(placed.cols - flat.cols) / 2})`,
      top: `calc(var(--cell) * ${(placed.rows - flat.rows) / 2})`,
      transform: `rotate(${tile.rotation}deg)`,
    });
  }

  // Dragging and tapping. A gesture starts on a palette piece (a new tile) or a placed tile.
  /** @type {{ pointer: number, piece: Tile, from: Tile | null, cell: HTMLElement | null, x: number, y: number, moved: boolean } | null} */
  let gesture = null;
  /** @param {PointerEvent} e */
  const showGhost = (e) => {
    if (!gesture) return;
    const { piece } = gesture;
    const shown = `${piece.type} ${piece.flip === true} ${track.open === true}`;
    if (ghost.dataset.shown !== shown) {
      ghost.dataset.shown = shown;
      ghost.dataset.type = piece.type;
      ghost.innerHTML = tileSvg(piece.type, world, piece.flip, tableOf());
      const flat = sizeOf({ type: piece.type, rotation: 0 });
      ghost.style.width = `calc(var(--cell) * ${flat.cols})`;
      ghost.style.height = `calc(var(--cell) * ${flat.rows})`;
    }
    ghost.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -50%) rotate(${piece.rotation}deg)`;
    ghost.hidden = false;
  };
  /**
   * The top-left cell a piece under the finger lands on, centred on it; null off the grid.
   * @param {PointerEvent} e @param {Tile} piece
   */
  const landing = (e, piece) => {
    if (!document.elementFromPoint(e.clientX, e.clientY)?.closest("#grid .cell")) return null;
    const first = cells[0][0].getBoundingClientRect();
    const size = sizeOf(piece);
    return [
      Math.round((e.clientX - first.left) / first.width - size.cols / 2),
      Math.round((e.clientY - first.top) / first.height - size.rows / 2),
    ];
  };
  const end = () => {
    gesture?.cell?.classList.remove("lit");
    gesture = null;
    ghost.hidden = true;
    spotGesture = null;
  };

  /**
   * A touch with a kind picked: the spot under it, if any, and where it started.
   * @type {{ pointer: number, spot: import("../game/spots.js").Spot | undefined, x: number, y: number, moved: boolean } | null}
   */
  let spotGesture = null;
  /** Where on the table a finger is, in tiles. @param {PointerEvent} e */
  const point = (e) => {
    const first = cells[0][0].getBoundingClientRect();
    return { x: (e.clientX - first.left) / first.width, y: (e.clientY - first.top) / first.height };
  };
  /** Where a dragged spot is let go: null off the grid. @param {PointerEvent} e */
  const dropped = (e) =>
    document.elementFromPoint(e.clientX, e.clientY)?.closest("#grid .cell") ? point(e) : null;
  /** The layer's picture, nothing at all with no spot. @param {Track} shown */
  const spotsOf = (shown) => (shown.spots ? spotsSvg(shown) : "");
  /** @param {string} spots the layer's picture */
  const showSpots = (spots) => {
    if (spots !== spotsShown) spotLayer.innerHTML = spotsShown = spots;
  };
  /** @param {PointerEvent} e */
  function dragging(e) {
    if (!spotGesture || e.pointerId !== spotGesture.pointer) return;
    if (Math.hypot(e.clientX - spotGesture.x, e.clientY - spotGesture.y) > TAP_SLOP) {
      spotGesture.moved = true;
    }
    if (!spotGesture.moved || !spotGesture.spot) return;
    const shown = dragSpot(track, mode, spotGesture.spot, dropped(e));
    showSpots(spotsOf(shown.ok ? shown.track : track));
  }
  /** @param {PointerEvent} e */
  function letGo(e) {
    if (!spotGesture || e.pointerId !== spotGesture.pointer) return;
    const { spot, moved } = spotGesture;
    spotGesture = null;
    let result;
    if (!moved) {
      const { x, y } = point(e);
      result = tapSpot(track, mode, pick, x, y);
    } else if (spot) result = dragSpot(track, mode, spot, dropped(e));
    else return;
    if (!result.ok) return why(result.reason === "full" ? NO_MORE_SPOTS : CLEAN_LINE);
    step(result.track);
    render();
  }

  for (const piece of document.querySelectorAll("#palette [data-piece]")) {
    piece.addEventListener("pointerdown", (event) => {
      const e = /** @type {PointerEvent} */ (event);
      const type = /** @type {TileType} */ (/** @type {HTMLElement} */ (piece).dataset.piece);
      if (waypointing || flipping || surfacing) return;
      gesture = {
        pointer: e.pointerId,
        piece: { x: 0, y: 0, type, rotation: 0 },
        from: null,
        cell: null,
        x: e.clientX,
        y: e.clientY,
        moved: true,
      };
      showGhost(e);
    });
  }
  grid.addEventListener("pointerdown", (e) => {
    if (surfacing && !stepping) {
      const { x, y } = point(e);
      const spot = spotAt(track, x, y);
      spotGesture = { pointer: e.pointerId, spot, x: e.clientX, y: e.clientY, moved: false };
      return;
    }
    const cell = /** @type {HTMLElement | null} */ (
      /** @type {Element} */ (e.target).closest(".cell")
    );
    const tile = cell && tileAt(track, Number(cell.dataset.x), Number(cell.dataset.y));
    if (cell && stepping) return tapStep(Number(cell.dataset.x), Number(cell.dataset.y));
    if (!cell || !tile) return;
    if (waypointing) return void tapWaypoint(tile.x, tile.y);
    if (flipping) return tapFlip(tile);
    cell.classList.add("lit");
    gesture = {
      pointer: e.pointerId,
      piece: tile,
      from: tile,
      cell,
      x: e.clientX,
      y: e.clientY,
      moved: false,
    };
  });
  addEventListener("pointermove", (e) => {
    dragging(e);
    if (!gesture || e.pointerId !== gesture.pointer) return;
    if (!gesture.moved && Math.hypot(e.clientX - gesture.x, e.clientY - gesture.y) > TAP_SLOP) {
      gesture.moved = true;
    }
    if (gesture.moved) showGhost(e);
  });
  addEventListener("pointerup", (e) => {
    letGo(e);
    if (!gesture || e.pointerId !== gesture.pointer) return;
    const { piece, from, moved } = gesture;
    const to = landing(e, piece);
    let refused = false;
    let next = track;
    if (!from) {
      if (to) next = place(track, to[0], to[1], piece.type);
    } else if (!moved) {
      // A cross looks the same turned: a tap leaves it, with no step to undo (spec 32-09).
      if (from.type === "cross") return end();
      next = turn(track, from.x, from.y);
      refused = next === track;
    } else if (to) next = move(track, from.x, from.y, to[0], to[1]);
    else next = remove(track, from.x, from.y);
    end();
    if (refused) return why(NO_ROOM);
    step(next);
    render();
  });
  addEventListener("pointercancel", () => {
    end();
    showSpots(spotsOf(track));
  });

  /**
   * Step by step, a tap on the grid places the start, or turns it while it is the only piece.
   * @param {number} x @param {number} y
   */
  function tapStep(x, y) {
    if (performance.now() < placeAt) return;
    let next = null;
    if (track.tiles.length === 0) {
      next = placeStart(track, x, y);
      if (!next) return why(NO_START);
    } else if (isLoneStart(track) && tileAt(track, x, y)) next = turnStart(track);
    if (!next) return;
    placeAt = performance.now() + PLACE_PAUSE;
    step(next);
    render();
  }

  /** @param {Tile} tile */
  function tapFlip(tile) {
    if (!canFlip(tile.type)) return why(isBend(tile.type) ? TURN_INSTEAD : SAME_FLIPPED);
    step(flip(track, tile.x, tile.y));
    render();
  }
  for (const b of itemButtons) {
    const item = /** @type {Pick} */ (b.dataset.item);
    b.innerHTML = itemIconSvg(item);
    b.addEventListener("pointerdown", () => {
      if (document.body.dataset.dialog) return;
      pick = item;
      render();
    });
  }
  surfaceButton.addEventListener("pointerdown", () => {
    if (document.body.dataset.dialog) return;
    surfacing = !surfacing;
    flipping = false;
    waypointing = false;
    render();
  });
  flipButton.addEventListener("pointerdown", () => {
    if (document.body.dataset.dialog) return;
    flipping = !flipping;
    waypointing = false;
    surfacing = false;
    render();
  });

  /** Say why after the grid is drawn. @param {string} text */
  const why = (text) => {
    render();
    note(text);
  };
  /**
   * Whose the published track on the grid is, asked now when the phone does not know. Undefined
   * once the grid has moved on.
   */
  const author = async () => {
    const at = /** @type {string} */ (id);
    const known = publishing.yours(at);
    if (known !== null) return known;
    if (!syncing()) return null;
    await publishing.askOwner(at);
    return id === at ? publishing.yours(at) : undefined;
  };
  /** @param {number} x @param {number} y */
  async function tapWaypoint(x, y) {
    const mine = publishedSame();
    if (mine) {
      const yours = await author();
      if (yours === undefined || !waypointing) return;
      if (yours === false) return why(NOT_AUTHOR);
      if (yours === null) return why(syncing() ? NOT_SAVED : SYNC_OFF);
    }
    const tile = tileAt(track, x, y);
    // A published removal is for good; one not yet saved can be tapped back.
    const gone = mine && tileAt(mine.track, x, y);
    if (tile && gone && !isWaypoint(gone) && !isWaypoint(tile)) return why(NOT_ADDED);
    const result = toggleWaypoint(track, mode === "laps" ? "laps" : "aToB", x, y);
    if (!result.ok) return why((tile && ALWAYS[tile.type]) ?? LOCKED[result.reason]);
    step(result.track);
    render();
  }
  waypointsButton.addEventListener("pointerdown", () => {
    if (document.body.dataset.dialog) return;
    waypointing = !waypointing;
    flipping = false;
    surfacing = false;
    render();
    // A published track whose author is not known is asked about, as Rename does.
    if (!waypointing || !publishedSame()) return;
    if (publishing.yours(/** @type {string} */ (id)) !== null) return;
    if (!syncing()) note(SYNC_OFF);
    else void publishing.askOwner(/** @type {string} */ (id));
  });

  /** A removal is on its way, so a second Save does nothing. */
  let removing = false;
  /** Save a change of waypoints to the published layout: removals only, for everyone. */
  async function savePublished() {
    const mine = publishedSame();
    if (!mine || removing) return;
    removing = true;
    try {
      // A tile placed again does not bring its waypoint back.
      const gone = new Set(
        mine.track.tiles.filter((t) => !isWaypoint(t)).map((t) => `${t.x},${t.y}`),
      );
      if (track.tiles.some((t) => isWaypoint(t) && gone.has(`${t.x},${t.y}`))) {
        const tiles = track.tiles.map((t) =>
          gone.has(`${t.x},${t.y}`) ? { ...t, skip: true } : t,
        );
        track = { ...track, tiles };
        // The builder's own correction is no step, and nothing before it can come back.
        history = emptyHistory();
        edits++;
        why(NOT_ADDED);
      }
      if (sameEdit(mine.track, track)) return;
      const at = mine.id;
      const yours = await author();
      if (yours === undefined) return;
      if (yours === false) {
        track = mine.track;
        history = emptyHistory();
        edits++;
        return why(NOT_AUTHOR);
      }
      if (!syncing()) return why(SYNC_OFF);
      if (yours === null) return why(NOT_SAVED);
      const question = "Remove these waypoints for everyone? This cannot be undone";
      if (!(await ask(question, "Remove", "Cancel"))) return;
      const sent = edits;
      const layers = waypointsOf(writeLayers(track, mode) ?? "");
      const { accepted, problem } = await removeWaypoints(/** @type {string} */ (mine.pub), layers);
      // A late answer for another track leaves the grid alone.
      if (id !== at) return;
      const now = stored();
      const changedSince = edits !== sent;
      if (now) saved = { mode: now.mode, track: now.track };
      // Removed for everyone is for good: no step before it may bring a waypoint back.
      if (accepted) history = emptyHistory();
      // The grid takes what the phone now holds, unless it was edited meanwhile.
      if (now && !changedSince && (problem === null || !sameEdit(now.track, mine.track))) {
        track = now.track;
        history = emptyHistory();
        edits++;
      }
      render();
      note(problem ?? "Waypoints removed");
    } finally {
      removing = false;
    }
  }

  /**
   * Ask before a save that removes the best times of the layout on the grid. Null to save nothing,
   * else whether the player was warned.
   */
  const warned = async () => {
    const code = trackId(track, mode);
    const timed = code === null ? null : tracks.timesLayers(code);
    if (timed === null || timed === waypointsOf(writeLayers(track, mode) ?? "")) return false;
    return (await ask(CLEARS, "Save", "Cancel")) ? true : null;
  };

  /** @param {string} selector @param {() => void} fn */
  const onTap = (selector, fn) => byId(selector).addEventListener("pointerdown", fn);
  for (const b of modeButtons) {
    b.addEventListener("pointerdown", () => {
      step(track, /** @type {Mode} */ (/** @type {HTMLElement} */ (b).dataset.mode));
      render();
    });
  }
  for (const b of tableButtons) {
    b.addEventListener("pointerdown", () => {
      const on = b.dataset.table === "open";
      if (document.body.dataset.dialog || on === (track.open === true)) return;
      end();
      step(setOption(track, "open", on));
      render();
    });
  }
  /**
   * Fill the grid with a random lap track. Tiles the player placed are replaced only after asking.
   * @param {number} [seed] a whole 32-bit number; a new one for every tap unless a test gives it
   */
  async function generate(seed) {
    const untouched = bare() || (generated && sameEdit(generated, track));
    if (!untouched && !(await ask("Replace the tiles on the grid?", "Replace", "Keep editing"))) {
      return;
    }
    waypointing = false;
    flipping = false;
    surfacing = false;
    stepping = false;
    const random32 = seed ?? crypto.getRandomValues(new Uint32Array(1))[0];
    generated = generateLap(random32, track, choices());
    step(generated, "laps");
    render();
  }
  /**
   * Replace the obstacles with random ones (spec 33-04). Any the player placed or changed are
   * replaced only after asking.
   * @param {number} [seed] a whole 32-bit number; a new one for every tap unless a test gives it
   */
  async function scatter(seed) {
    const untouched = !track.spots || JSON.stringify(track.spots) === laid;
    if (!untouched && !(await ask("Replace the obstacles?", "Replace", "Keep editing"))) return;
    const random32 = seed ?? crypto.getRandomValues(new Uint32Array(1))[0];
    const next = generateSpots(random32, track, amount());
    if (next === track) return;
    laid = JSON.stringify(next.spots);
    step(next);
    render();
  }
  /** Undo or Redo: a drag still held is let go. @param {typeof undo} go */
  const travel = (go) => () => {
    if (document.body.dataset.dialog) return;
    const taken = go(history, { mode, track });
    if (!taken) return;
    end();
    history = taken.history;
    ({ mode, track } = taken.state);
    edits++;
    render();
  };
  undoButton.addEventListener("pointerdown", travel(undo));
  redoButton.addEventListener("pointerdown", travel(redo));

  // Generate opens its choices (spec 25-07): what is picked on the panel is kept when the panel's
  // Generate is tapped, and not when the panel is only closed.
  const lengthButtons = /** @type {HTMLElement[]} */ ([
    ...document.querySelectorAll("#generate [data-length]"),
  ]);
  const roadButtons = /** @type {HTMLElement[]} */ ([
    ...document.querySelectorAll("#generate [data-road]"),
  ]);
  const extraButtons = /** @type {HTMLButtonElement[]} */ ([
    ...document.querySelectorAll("#generate [data-extras]"),
  ]);
  const extrasLabel = byId("generate-extras");
  let picks = choices();
  const showPicks = () => {
    for (const b of lengthButtons) {
      b.setAttribute("aria-pressed", String(b.dataset.length === picks.length));
    }
    for (const b of roadButtons) {
      b.setAttribute("aria-pressed", String(b.dataset.road === picks.road));
    }
    // The wide road has no extras (spec 33-02).
    const narrow = picks.road !== "wide";
    extrasLabel.textContent = narrow ? "Extras" : "Narrow road only";
    for (const b of extraButtons) {
      b.disabled = !narrow;
      b.setAttribute("aria-pressed", String((b.dataset.extras === "yes") === picks.extras));
    }
  };
  // While obstacles are edited the button is theirs, with a panel of its own (spec 33-04).
  const amountButtons = /** @type {HTMLElement[]} */ ([
    ...document.querySelectorAll("#obstacles [data-amount]"),
  ]);
  let amountPick = amount();
  const showAmount = () => {
    for (const b of amountButtons) {
      b.setAttribute("aria-pressed", String(b.dataset.amount === amountPick));
    }
  };
  onTap("build-generate", () => {
    if (document.body.dataset.dialog) return;
    picks = choices();
    showPicks();
    amountPick = amount();
    showAmount();
    builderEl.inert = true;
    document.body.dataset.dialog = surfacing ? "obstacles" : "generate";
    arm();
  });
  const closePanel = () => {
    delete document.body.dataset.dialog;
    builderEl.inert = false;
    arm();
  };
  /** A button of a panel. @param {HTMLElement} button @param {() => void} fn */
  const onPanel = (button, fn, panel = "generate") =>
    onButton(button, () => {
      if (!guarded() && document.body.dataset.dialog === panel) fn();
    });
  for (const b of [...lengthButtons, ...roadButtons]) {
    onPanel(b, () => {
      const { length = picks.length, road = picks.road } = b.dataset;
      picks = /** @type {typeof picks} */ ({ ...picks, length, road });
      showPicks();
    });
  }
  for (const b of extraButtons) {
    onPanel(b, () => {
      if (b.disabled) return;
      picks = { ...picks, extras: b.dataset.extras === "yes" };
      showPicks();
    });
  }
  onPanel(byId("generate-close"), closePanel);
  onPanel(byId("generate-go"), () => {
    closePanel();
    onChoose(picks);
    void generate();
  });
  for (const b of amountButtons) {
    onPanel(
      b,
      () => {
        amountPick = /** @type {typeof amountPick} */ (b.dataset.amount);
        showAmount();
      },
      "obstacles",
    );
  }
  onPanel(byId("obstacles-close"), closePanel, "obstacles");
  onPanel(
    byId("obstacles-go"),
    () => {
      closePanel();
      onAmount(amountPick);
      void scatter();
    },
    "obstacles",
  );
  // A tap outside a card closes it.
  for (const panel of ["generate", "obstacles"]) {
    byId(panel).addEventListener("pointerdown", (event) => {
      if (event.target === event.currentTarget && !guarded()) closePanel();
    });
  }

  /** What More offers for the track as it is: only a saved one is published. */
  const offer = () => {
    const at = dirty() ? undefined : id;
    const offered = at === undefined ? null : publishing.actions(at);
    publishButton.hidden = !offered?.publish;
    publishAsButton.hidden = !offered?.publishAs;
    renameButton.hidden = !offered?.rename;
    return at;
  };
  // More: the actions on the whole track. Any choice but a switch closes it.
  onTap("build-more", () => {
    if (document.body.dataset.dialog) return;
    const at = offer();
    // Whose it is, asked once; what More offers follows at its next opening.
    if (at !== undefined && syncing() && stored()?.pub && publishing.yours(at) === null) {
      void publishing.askOwner(at);
    }
    builderEl.inert = true;
    const split = track.tiles.some((t) => t.type === "junction");
    const stepsButton = /** @type {HTMLButtonElement} */ (byId("build-steps"));
    stepsButton.disabled = split;
    stepsButton.textContent = split ? NO_STEPS : "Step by step";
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
  onButton(boostsButton, () => {
    if (guarded() || document.body.dataset.dialog !== "more") return;
    step(setOption(track, "boosts", !track.boosts));
    render();
    offer();
    arm();
  });
  onMore("build-share", async () => {
    const code = trackId(track, mode);
    if (code === null) return;
    const text = await onShare(code, writeLayers(track, mode) ?? "");
    if (text) note(text);
  });
  /**
   * A publish or rename from More: its message shows if the same track is still on the grid.
   * @param {(at: string) => Promise<string | null>} action
   */
  const sharing = (action) => async () => {
    const at = id;
    if (at === undefined) return;
    const code = trackId(track, mode);
    const text = await action(at);
    if (text && id === at && trackId(track, mode) === code) note(text);
  };
  onMore(
    "build-publish",
    sharing((at) => publishing.publish(at, nameCard)),
  );
  onMore(
    "build-publish-as",
    sharing((at) => publishing.publishAs(at, nameCard, tracks.freeName(random))),
  );
  onMore(
    "build-rename",
    sharing((at) => publishing.rename(at, nameCard)),
  );
  onTap("build-open", async () => {
    if (document.body.dataset.dialog) return;
    if (dirty() && !(await ask("Discard changes?", "Discard", "Keep editing"))) return;
    flipping = false;
    surfacing = false;
    stepping = false;
    render();
    onOpen({ id, code: trackId(track, mode) });
  });
  onTap("build-race", () => {
    if (!raceButton.disabled) onRace(track, mode);
  });
  onTap("build-menu", async () => {
    if (!dirty() || (await ask("Discard changes?", "Discard", "Keep editing"))) onLeave();
  });

  onButton(byId("build-done"), () => {
    if (document.body.dataset.dialog) return;
    stepping = false;
    render();
  });
  // Step by step (spec 26-03): the road is followed from the start; any other grid is cleared first.
  onMore("build-steps", async () => {
    if (stepping) return;
    flipping = false;
    waypointing = false;
    surfacing = false;
    const { state } = guide(track);
    if (state === "closed") return why(CLOSED);
    if (state === "other") {
      if (!(await ask("Clear the grid and start again?", "Clear", "Keep editing"))) return render();
      const { open, boosts } = track;
      step({ ...emptyTrack(), ...extrasOf({ open, boosts }) }, "laps");
    }
    stepping = true;
    render();
  });

  // New track: an empty grid, after asking when there are changes not saved.
  onMore("build-new", async () => {
    if (!dirty() || (await ask("Discard changes?", "Discard", "Keep editing"))) onNew();
  });
  // Delete track: a saved track only, with the same question as ever.
  onMore("build-delete", async () => {
    const gone = id;
    if (gone === undefined) return;
    // Yours, or not known to be another's: it stays published (spec 20-06).
    const kept = syncing() && stored()?.pub && publishing.yours(gone) !== false;
    const question = kept
      ? `Delete ${name}? It stays published. Its times on this device and unpublished changes are lost`
      : `Delete ${name}?`;
    if (await ask(question, "Delete", "Cancel")) onDelete(gone);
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
    tell(
      `This track already exists: ${name} · ${bestText(code, mode) ?? "no best time yet"}` +
        (waypointsOf(writeLayers(track, mode) ?? "") ? " · your waypoints are not kept" : ""),
    );
  /** What the card does when open for a publish or rename, instead of saving. @type {{ done: (name: string) => Promise<import("./publishing.js").Named>, resolve: (text: string | null) => void, sending: boolean } | null} */
  let naming = null;
  /** The save drops the link to the published layout: another author's changed track. */
  let dropPub = false;
  /** Whether the card asks for a name; a published one is never typed over. @param {boolean} on */
  const boxes = (on) => {
    for (const el of [namePicker, nameLine, randomButton]) el.hidden = !on;
  };
  const show = () => {
    builderEl.inert = true;
    document.body.dataset.dialog = "save";
  };
  onTap("build-save", () => {
    if (document.body.dataset.dialog) return;
    const same = tracks.existing(id, mode, track);
    if (same) {
      exists(same.name, same.code);
      return;
    }
    const mine = stored();
    // A published name may have changed since the track was opened.
    if (mine) name = mine.name;
    // One with old items is replaced by what is on the grid, unpublished (spec 30-08).
    if (mine?.retired) {
      dropPub = false;
      boxes(true);
      setPicker(name);
      saveTitle.textContent = "Save changes";
      confirmButton.textContent = "Save";
      newButton.hidden = true;
      confirmButton.hidden = false;
      saveLead.hidden = true;
      saveMessage.textContent = "";
      show();
      return;
    }
    const cut = mine ? writeLayers(mine.track, mine.mode) : null;
    const recut = mine !== undefined && writeLayers(track, mode) !== cut;
    // The published layout's waypoints go to everyone, not just onto this phone.
    if (recut && publishedSame()) return void savePublished();
    const kind = saveCase(
      { id, mode: saved?.mode ?? mode, track: saved?.track ?? track },
      { mode, track },
    );
    // A published track of yours, or one whose author the phone does not know yet, keeps its name;
    // another author's keeps it only while its tiles are the published ones (spec 20-04).
    const pub = mine?.pub;
    const yours = pub !== undefined && publishing.yours(/** @type {string} */ (id)) !== false;
    const theirs = pub !== undefined && !yours;
    const off = theirs && trackId(track, mode) !== pub;
    // A published layout keeps its surfaces: changed ones make a new track only (spec 27-06).
    const changed = pub !== undefined && resurfaced(mine ?? { mode, track }, { mode, track });
    const fixed = !changed && (yours || (theirs && !off));
    dropPub = off;
    if (fixed && kind === "rename") {
      if (yours) void save(name, true);
      else void tell("It keeps its published name");
      return;
    }
    boxes(!fixed);
    // A new track offers its own name if it has a good one (a built-in track's copy), else a random
    // one; another author's changed track always a random one.
    const drawn = off || changed || (kind === "new" && readTrackName(name) === null);
    setPicker(drawn ? tracks.freeName(random) : name);
    saveTitle.textContent =
      kind === "new"
        ? "Name your track"
        : kind === "rename" && !recut
          ? "Rename track"
          : "Save changes";
    confirmButton.textContent = kind === "changed" ? `Replace ${name}` : "Save";
    newButton.hidden = kind !== "changed";
    confirmButton.hidden = changed;
    // What stays behind with the old layout when it is replaced.
    const old = kind === "changed" ? mine?.code : null;
    const lead = [
      old && hasTimes(old, mode) ? "Its best times stay with the old layout" : "",
      old && isPublished(old) ? "Its board stays with the old layout" : "",
    ].filter(Boolean);
    saveLead.textContent = lead.join(". ");
    saveLead.hidden = lead.length === 0;
    saveMessage.textContent = "";
    show();
  });
  const close = () => {
    delete document.body.dataset.dialog;
    // Shut a moment longer, so a double tap on Save track cannot land on a tile under the dim.
    setTimeout(() => (builderEl.inert = false), 300);
  };
  /**
   * The name card for a publish or rename: it stays open while the name is taken.
   * @type {import("./publishing.js").NameCard}
   */
  const nameCard = ({ title, button, name: offered, note: line = "", done }) =>
    new Promise((resolve) => {
      naming = { done, resolve, sending: false };
      boxes(true);
      setPicker(offered);
      saveTitle.textContent = title;
      confirmButton.textContent = button;
      confirmButton.hidden = false;
      newButton.hidden = true;
      saveLead.hidden = true;
      saveMessage.textContent = line;
      show();
    });
  const sendName = async () => {
    const card = naming;
    if (!card || card.sending) return;
    card.sending = true;
    saveMessage.textContent = "";
    const answer = await card.done(picked());
    card.sending = false;
    const open = naming === card && document.body.dataset.dialog === "save";
    if (open && "taken" in answer) {
      setPicker(answer.taken);
      saveMessage.textContent = "That name is taken";
      return;
    }
    if (open) close();
    if (naming === card) naming = null;
    card.resolve("message" in answer ? answer.message : null);
  };
  /**
   * Save under a name: over this track (`over`) or as a new one.
   * @param {string} newName @param {boolean} over @param {boolean} [told] the player already knows
   *   the best times go
   */
  const write = (newName, over, told = false) => {
    const result = tracks.save({
      id: over ? id : undefined,
      name: newName,
      mode,
      track,
      dropPub: over && dropPub,
    });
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
    if (result.cleared && !told) onCleared();
    name = newName.trim();
    saved = { mode, track };
    if (document.body.dataset.dialog === "save") close();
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
  /** Write, after asking when it clears best times. @param {string} newName @param {boolean} over */
  const save = async (newName, over) => {
    const card = document.body.dataset.dialog === "save";
    const told = await warned();
    if (told === null) {
      if (card) close();
      return;
    }
    write(newName, over, told);
  };
  // Save and Replace go over this track (a new one has no id yet); a second tap finds the card shut.
  const confirm = () => {
    if (document.body.dataset.dialog !== "save") return;
    if (naming) void sendName();
    else void save(namePicker.hidden ? name : picked(), true);
  };
  // Save as new track leaves the original as it was. The original's own name draws a free one.
  const saveNew = () => {
    if (document.body.dataset.dialog !== "save" || naming) return;
    const wanted = namePicker.hidden ? name : picked();
    void save(nameKey(wanted) === nameKey(name) ? tracks.freeName(random) : wanted, false);
  };
  onTap("save-confirm", confirm);
  onTap("save-new", saveNew);
  onTap("save-cancel", () => {
    // A send on its way is still recorded; its answer is not shown here.
    if (naming && !naming.sending) naming.resolve(null);
    naming = null;
    close();
  });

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
      laid = "";
      history = emptyHistory();
      waypointing = false;
      flipping = false;
      surfacing = false;
      stepping = false;
      edits++;
      render();
      if (stored()?.retired) note(OLD_REMOVED);
      if (id !== undefined) onLoad(id);
    },
    generate,
    generateSpots: scatter,
    /** Say something in the line under the grid. */
    note,
    /** The stored name may have changed: a published one was seen. */
    refresh() {
      const mine = stored();
      if (!mine || mine.name === name) return;
      name = mine.name;
      render();
    },
    /** The saved track on the grid, and whether it was touched since it was opened or saved. */
    shown: () => ({ id, edits, changed: dirty(), code: trackId(track, mode) }),
  };
}
