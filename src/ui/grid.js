// The builder's grid (spec 34-05): the track in edit drawn on its table at its size, and the taps
// and drags on it, handed to the screen that is up. Touches are followed on the window, never by
// pointer capture.
import {
  dragSpot,
  gateMarks,
  move,
  place,
  remove,
  kindOf,
  spotAt,
  tapSpot,
  tileAt,
  turn,
} from "../game/builder.js";
import { footprint, sizeOf } from "../game/pieces.js";
import { checkTrack } from "../game/track.js";
import { courseLayerSvg, gatesSvg, pieceItemsSvg, spotsSvg, tileSvg } from "../render/tiles.js";

/**
 * @typedef {import("../game/track.js").Track} Track
 * @typedef {import("../game/track.js").Tile} Tile
 * @typedef {import("../game/track.js").TileType} TileType
 * @typedef {"manual" | "gates" | "obstacles"} Tool
 * @typedef {{ tool: Tool | null, stepping: boolean, flipping: boolean, pick: import("../game/spots.js").SpotKind }} View
 */

/** How far a finger may move, in CSS pixels, and still be a tap that turns a tile. */
const TAP_SLOP = 10;

/** @param {string} id */
const byId = (id) => /** @type {HTMLElement} */ (document.getElementById(id));

/**
 * @param {{
 *   world: import("../game/worlds.js").World,
 *   edit: ReturnType<typeof import("./edit.js").createEdit>,
 *   view: () => View,
 *   palette: HTMLButtonElement[],
 *   on: {
 *     step: (x: number, y: number) => void,
 *     gate: (x: number, y: number) => void,
 *     flip: (tile: Tile) => void,
 *     edit: (next: Track, placed: TileType | null) => void,
 *     noRoom: () => void,
 *     spot: (result: ReturnType<typeof tapSpot> | ReturnType<typeof dragSpot>,
 *       kind: import("../game/spots.js").SpotKind) => void,
 *   },
 * }} options `gate` is a tap on the Checkpoints screen, in tiles
 */
export function createGrid({ world, edit, view, palette, on }) {
  const builderEl = byId("builder");
  const grid = byId("grid");
  const ghost = byId("ghost");
  /** @type {HTMLElement[][]} */
  const cells = [];
  // An open table's cereal under the spots, and everything placed anywhere on the table in one
  // layer over the whole grid (specs 33-01 and 30-04).
  const courseLayer = document.createElement("div");
  courseLayer.id = "course-layer";
  const spotLayer = document.createElement("div");
  spotLayer.id = "spot-layer";
  const gateLayer = document.createElement("div");
  gateLayer.id = "gate-layer";
  grid.append(courseLayer, spotLayer, gateLayer);
  let gatesShown = "";
  let courseShown = "";
  let spotsShown = "";
  let size = "";

  const track = () => edit.current().track;
  /** How a piece is drawn outside the grid's cells, by the table of the track on it. */
  const tableOf = (/** @type {"piece" | "grid"} */ as = "piece") => (track().open ? as : null);

  /** The cells of the track's table, made again when its size changes. */
  function sizeGrid() {
    const { cols, rows } = track();
    if (size === `${cols}x${rows}`) return;
    size = `${cols}x${rows}`;
    builderEl.style.setProperty("--cols", String(cols));
    builderEl.style.setProperty("--rows", String(rows));
    for (const row of cells) for (const cell of row) cell.remove();
    cells.length = 0;
    for (let y = 0; y < rows; y++) {
      cells.push([]);
      for (let x = 0; x < cols; x++) {
        const cell = document.createElement("div");
        cell.className = "cell";
        cell.dataset.x = String(x);
        cell.dataset.y = String(y);
        courseLayer.before(cell);
        cells[y].push(cell);
      }
    }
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

  /** The layer's picture, nothing at all with no spot. @param {Track} shown */
  const spotsOf = (shown) => (shown.spots ? spotsSvg(shown, world) : "");
  /** @param {string} spots the layer's picture */
  const showSpots = (spots) => {
    if (spots !== spotsShown) spotLayer.innerHTML = spotsShown = spots;
  };

  /** Draw the track, with the outlines of its problems and, on the Checkpoints screen, its gates. */
  function render() {
    sizeGrid();
    const { track: now, mode } = edit.current();
    const { tool, stepping } = view();
    const check = checkTrack(now, mode);
    // An open road is no problem while it is being built.
    const problemList = check.ok || stepping ? [] : check.problems;
    /** A cell's problem, and which of its sides are the edge of its piece. @type {Map<string, { message: string, edges: string[] }>} */
    const marks = new Map();
    for (const p of problemList) {
      if (!p.cell) continue;
      const tile = tileAt(now, p.cell.x, p.cell.y);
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
        const covering = tileAt(now, x, y);
        const tile = covering?.x === x && covering.y === y ? covering : undefined;
        const shown = tile
          ? `${world.art} ${tile.type} ${tile.rotation} ${tile.flip === true} ${now.open === true}`
          : "";
        // In the track's coordinates: a cup's side follows the way the race runs.
        const items = tile ? pieceItemsSvg(now, mode, tile, world) : "";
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
              const box = sizeOf(tile);
              over.style.width = `calc(var(--cell) * ${box.cols})`;
              over.style.height = `calc(var(--cell) * ${box.rows})`;
            }
          } else {
            delete cell.dataset.type;
            delete cell.dataset.rotation;
            delete cell.dataset.flip;
            delete cell.dataset.item;
          }
        }
        const mark = marks.get(`${x},${y}`);
        for (const side of ["left", "right", "top", "bottom"]) {
          cell.classList.toggle(`edge-${side}`, mark?.edges.includes(side) === true);
        }
        if (mark) cell.dataset.problem = mark.message;
        else delete cell.dataset.problem;
      }
    }
    const course = now.open ? courseLayerSvg(now, world) : "";
    if (course !== courseShown) courseLayer.innerHTML = courseShown = course;
    showSpots(spotsOf(now));
    const gates = tool === "gates" ? gatesSvg(gateMarks(now, mode), now, world) : "";
    if (gates !== gatesShown) gateLayer.innerHTML = gatesShown = gates;
    // Only a track that can be raced has checkpoints.
    grid.classList.toggle("dimmed", tool === "gates" && !check.ok);
  }

  // Dragging and tapping. A gesture starts on a palette piece (a new tile) or a placed tile.
  /** @type {{ pointer: number, piece: Tile, from: Tile | null, cell: HTMLElement | null, x: number, y: number, moved: boolean } | null} */
  let gesture = null;
  /**
   * A touch on the obstacle screen: the spot under it, if any, and where it started.
   * @type {{ pointer: number, spot: import("../game/spots.js").Spot | undefined, x: number, y: number, moved: boolean } | null}
   */
  let spotGesture = null;

  /** @param {PointerEvent} e */
  const showGhost = (e) => {
    if (!gesture) return;
    const { piece } = gesture;
    const shown = `${piece.type} ${piece.flip === true} ${track().open === true}`;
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
  const overGrid = (/** @type {PointerEvent} */ e) =>
    document.elementFromPoint(e.clientX, e.clientY)?.closest("#grid .cell");
  /** Where on the table a finger is, in tiles. @param {PointerEvent} e */
  const point = (e) => {
    const first = cells[0][0].getBoundingClientRect();
    return { x: (e.clientX - first.left) / first.width, y: (e.clientY - first.top) / first.height };
  };
  /**
   * The top-left cell a piece under the finger lands on, centred on it; null off the grid.
   * @param {PointerEvent} e @param {Tile} piece
   */
  const landing = (e, piece) => {
    if (!overGrid(e)) return null;
    const at = point(e);
    const box = sizeOf(piece);
    return [Math.round(at.x - box.cols / 2), Math.round(at.y - box.rows / 2)];
  };
  /** Where a dragged spot is let go: null off the grid. @param {PointerEvent} e */
  const dropped = (e) => (overGrid(e) ? point(e) : null);
  const end = () => {
    gesture?.cell?.classList.remove("lit");
    gesture = null;
    ghost.hidden = true;
    spotGesture = null;
  };

  /** A palette piece is the start of a drag onto the grid. @param {HTMLButtonElement} button */
  const offerPiece = (button) => {
    button.addEventListener("pointerdown", (e) => {
      const { tool, stepping, flipping } = view();
      if (tool !== "manual" || stepping || flipping) return;
      const type = /** @type {TileType} */ (button.dataset.piece);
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
  };
  for (const button of palette) offerPiece(button);

  grid.addEventListener("pointerdown", (e) => {
    const { tool, stepping, flipping } = view();
    const cell = /** @type {HTMLElement | null} */ (
      /** @type {Element} */ (e.target).closest(".cell")
    );
    const { track: now, mode } = edit.current();
    if (tool === "obstacles") {
      // With no road to race, the tools are off.
      if (!checkTrack(now, mode).ok) return;
      const { x, y } = point(e);
      const spot = spotAt(now, x, y);
      spotGesture = { pointer: e.pointerId, spot, x: e.clientX, y: e.clientY, moved: false };
      return;
    }
    if (tool === "gates") {
      const { x, y } = point(e);
      return void on.gate(x, y);
    }
    const tile = cell && tileAt(now, Number(cell.dataset.x), Number(cell.dataset.y));
    if (cell && stepping) return on.step(Number(cell.dataset.x), Number(cell.dataset.y));
    if (!cell || !tile) return;
    if (flipping) return on.flip(tile);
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

  /** @param {PointerEvent} e */
  function dragging(e) {
    if (!spotGesture || e.pointerId !== spotGesture.pointer) return;
    if (Math.hypot(e.clientX - spotGesture.x, e.clientY - spotGesture.y) > TAP_SLOP) {
      spotGesture.moved = true;
    }
    if (!spotGesture.moved || !spotGesture.spot) return;
    const { track: now, mode } = edit.current();
    const shown = dragSpot(now, mode, spotGesture.spot, dropped(e));
    showSpots(spotsOf(shown.ok ? shown.track : now));
  }
  /** @param {PointerEvent} e */
  function letGo(e) {
    if (!spotGesture || e.pointerId !== spotGesture.pointer) return;
    const { spot, moved } = spotGesture;
    spotGesture = null;
    const { track: now, mode } = edit.current();
    if (!moved) {
      const { x, y } = point(e);
      on.spot(tapSpot(now, mode, view().pick, x, y), view().pick);
    } else if (spot) on.spot(dragSpot(now, mode, spot, dropped(e)), kindOf(spot));
  }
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
    const now = track();
    let next = now;
    let placed = null;
    let refused = false;
    if (!from) {
      if (to) {
        next = place(now, to[0], to[1], piece.type);
        placed = piece.type;
      }
    } else if (!moved) {
      // A cross looks the same turned: a tap leaves it, with no step to undo (spec 32-09).
      if (from.type === "cross") return end();
      next = turn(now, from.x, from.y);
      refused = next === now;
    } else if (to) next = move(now, from.x, from.y, to[0], to[1]);
    else next = remove(now, from.x, from.y);
    end();
    if (refused) return on.noRoom();
    on.edit(next, placed);
  });
  addEventListener("pointercancel", () => {
    end();
    showSpots(spotsOf(track()));
  });

  return {
    render,
    /** Let a held drag go. */
    end,
    cells: () => cells,
    tableOf,
  };
}
