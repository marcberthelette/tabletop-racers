// The screens that work on the grid: the manual builder with its palette of recent pieces (spec
// 34-05), and the checkpoint and obstacle screens (spec 34-06). All three are the `#builder` section,
// told apart by its `data-tool`.
import { flip, gateMarks, markAt, tileAt, toggleGate } from "../game/builder.js";
import { canFlip, isBend } from "../game/pieces.js";
import { gatesOf } from "../game/gates.js";
import { generateSpots } from "../game/obstacles.js";
import { guide, placeStart, turnStart } from "../game/guide.js";
import { paletteOf, toFront } from "../game/palette.js";
import { checkTrack } from "../game/track.js";
import { onTap as onButton } from "../input/tap.js";
import { itemIconSvg, paletteSvg } from "../render/tiles.js";
import { ask } from "./dialog.js";
import { createGrid } from "./grid.js";
import { NOT_ADDED, NOT_AUTHOR, NOT_SAVED, SYNC_OFF } from "./saving.js";
import { createSteps, isLoneStart } from "./steps.js";

/**
 * @typedef {import("../game/track.js").Track} Track
 * @typedef {import("../game/track.js").TileType} TileType
 * @typedef {import("../game/track.js").Tile} Tile
 * @typedef {import("./grid.js").Tool} Tool
 * @typedef {import("../game/spots.js").SpotKind} Pick
 */

const NO_ROOM = "No room to turn";
const TURN_INSTEAD = "Turn this piece instead";
const SAME_FLIPPED = "This piece looks the same flipped";
/** What the Step by step button reads on a track it cannot build (spec 32-13). */
const NO_STEPS = "Step by step cannot build split roads";
const CLOSED = "Loop closed: ready to race";
const NO_START = "No room for a start line here";
const ON_LINE = "Nothing on the start or finish";
/** What a kind the road refuses is called. */
const NAMES = {
  cup: "pitcher",
  mug: "mug",
  bowl: "bowl",
  plate: "plate",
  box: "box",
  flatbox: "flat box",
};
const inRoad = (/** @type {Pick} */ kind) =>
  `A ${NAMES[/** @type {keyof typeof NAMES} */ (kind)]} goes beside the road, not in the middle`;
const NO_MORE_SPOTS = "No more room for spills";
/** The name beside the back arrow, for each tool the builder's screen holds (#485). */
const TITLES = { manual: "Manual builder", gates: "Checkpoints", obstacles: "Obstacles" };
export const UNCOVERED = "Something in the way was removed";
/** How long after a piece lands the next tap is ignored, so a double tap places one (spec 26-03). */
const PLACE_PAUSE = 300;
/** The palette shows 8 pieces, or 6 on a screen too low for 8 with 44 pixel buttons (spec 34-05). */
const PALETTE_FIT = { most: 8, fewer: 6, height: 244 };
const KEEP_ONE = "Every way round needs a checkpoint";

/** @param {string} id */
const byId = (id) => /** @type {HTMLElement} */ (document.getElementById(id));
/** @param {string} id */
const buttonById = (id) => /** @type {HTMLButtonElement} */ (byId(id));

/**
 * @param {{
 *   edit: ReturnType<typeof import("./edit.js").createEdit>,
 *   saving: ReturnType<typeof import("./saving.js").createSaving>,
 *   world: import("../game/worlds.js").World,
 *   car: () => import("../game/cars.js").Car,
 *   publishing: ReturnType<typeof import("./publishing.js").createPublishing>,
 *   syncing: () => boolean,
 *   off: () => Set<string>,
 *   recent: () => TileType[],
 *   onRecent: (order: TileType[]) => void,
 *   amount: () => import("../game/obstacles.js").Amount,
 *   onAmount: (amount: import("../game/obstacles.js").Amount) => void,
 *   guarded: () => boolean,
 *   arm: () => void,
 *   shut: (on: boolean) => void,
 *   tool: () => Tool | null,
 *   redraw: () => void,
 *   note: (text: string) => void,
 * }} options `tool` is which of the three screens is up, or null; `redraw` draws it again and
 *   `note` draws it and says a line under the grid
 */
export function createEditors({
  edit,
  saving,
  world,
  car,
  publishing,
  syncing,
  off,
  recent,
  onRecent,
  amount,
  onAmount,
  guarded,
  arm,
  shut,
  tool,
  redraw,
  note,
}) {
  const builderEl = byId("builder");
  const paletteEl = byId("palette");
  const problems = byId("problems");
  const undoButton = buttonById("build-undo");
  const redoButton = buttonById("build-redo");
  const flipButton = buttonById("build-flip");
  const moreButton = buttonById("build-pieces");
  const stepsButton = buttonById("build-steps");
  const raceButton = buttonById("manual-race");
  const gatesButton = buttonById("build-gates");
  const obstaclesButton = buttonById("build-obstacles");
  const generateButton = buttonById("build-generate");
  const scatterButton = buttonById("build-scatter");
  const pieces = /** @type {HTMLButtonElement[]} */ ([
    ...paletteEl.querySelectorAll("[data-piece]"),
  ]);
  const itemButtons = /** @type {HTMLButtonElement[]} */ ([
    ...paletteEl.querySelectorAll("[data-item]"),
  ]);
  const pieceOf = (/** @type {TileType} */ type) =>
    /** @type {HTMLButtonElement} */ (pieces.find((b) => b.dataset.piece === type));

  /** A tap mirrors a piece (spec 22-05). */
  let flipping = false;
  /** Building step by step (spec 26-03): only offered pieces go on the grid. */
  let stepping = false;
  /** What a tap places on the obstacle screen. @type {Pick} */
  let pick = "honey";
  /** When the next tap may place or turn a piece. */
  let placeAt = 0;
  /** A published track's author is being asked about, so taps wait. */
  let asking = false;

  /** A player's edit: one step, and what it took with it is said. @param {Track} next */
  const step = (next) => {
    if (edit.apply(next)) note(UNCOVERED);
  };
  /** A piece was placed: it moves to the front of the palette. @param {TileType} type */
  const used = (type) => {
    onRecent(toFront(recent(), type));
    redraw();
  };

  const grid = createGrid({
    world,
    edit,
    view: () => ({ tool: tool(), stepping, flipping, pick }),
    palette: pieces,
    on: {
      step: tapStep,
      gate: (x, y) => void tapGate(x, y),
      flip: tapFlip,
      edit: (next, placed) => {
        const changed = next !== edit.current().track;
        step(next);
        if (changed && placed) used(placed);
      },
      noRoom: () => note(NO_ROOM),
      spot: (result, kind) => {
        if (!result.ok) {
          if (result.reason === "full") return note(NO_MORE_SPOTS);
          return note(result.reason === "line" ? ON_LINE : inRoad(kind));
        }
        step(result.track);
      },
    },
  });

  const steps = createSteps({
    palette: paletteEl,
    grid: byId("grid"),
    cells: grid.cells,
    world,
    car,
    onPick: (choice) => {
      if (document.body.dataset.dialog || performance.now() < placeAt) return;
      placeAt = performance.now() + PLACE_PAUSE;
      const before = edit.current().track.tiles;
      step(choice.track);
      const placed = choice.track.tiles.find((t) => !before.includes(t));
      if (placed) used(placed.type);
      if (guide(edit.current().track, off()).state === "closed") note(CLOSED);
    },
  });

  /** The line under the grid while building step by step. @param {Extract<import("../game/guide.js").Guide, { state: "empty" | "open" }>} found */
  const stepLine = (found) => {
    if (found.state === "empty") return "Tap where the start goes";
    if (found.choices.length === 0) {
      return edit.current().canUndo
        ? "No way back from here: undo"
        : "No way forward: tap Done and move a piece";
    }
    return isLoneStart(edit.current().track)
      ? "Tap the start to turn it, or pick a piece"
      : "Pick the next piece";
  };

  /** Which table the palette is drawn for. */
  let paletteTable = "";
  function drawPalette() {
    const table = grid.tableOf();
    if (paletteTable !== `${world.art} ${table}`) {
      paletteTable = `${world.art} ${table}`;
      for (const b of itemButtons)
        b.innerHTML = itemIconSvg(/** @type {Pick} */ (b.dataset.item), world);
      for (const piece of pieces) {
        const type = /** @type {TileType} */ (piece.dataset.piece);
        piece.innerHTML = paletteSvg(type, world, table);
      }
    }
    const placing = tool() === "manual" && !stepping;
    const fit = innerHeight >= PALETTE_FIT.height ? PALETTE_FIT.most : PALETTE_FIT.fewer;
    const { shown, more } = paletteOf(recent(), off(), fit);
    for (const piece of pieces) {
      piece.hidden = !placing || !shown.includes(/** @type {TileType} */ (piece.dataset.piece));
      piece.disabled = flipping;
    }
    // In the palette's order, before the other buttons.
    for (const type of shown) paletteEl.insertBefore(pieceOf(type), moreButton);
    moreButton.hidden = !placing || !more;
    moreButton.disabled = flipping;
    flipButton.hidden = !placing;
    flipButton.setAttribute("aria-pressed", String(flipping));
    for (const b of itemButtons) {
      b.hidden = tool() !== "obstacles";
      b.setAttribute("aria-pressed", String(b.dataset.item === pick));
    }
  }

  function render() {
    const now = tool();
    if (!now) return;
    builderEl.dataset.tool = now;
    byId("tool-title").textContent = TITLES[now];
    const { track, mode, name, canUndo, canRedo } = edit.current();
    const found = stepping ? guide(track, off()) : null;
    // A loop, or a grid with no road to follow, such as after Undo, ends the mode.
    const on = found?.state === "empty" || found?.state === "open" ? found : null;
    stepping = on !== null;
    grid.render();
    drawPalette();
    steps.show(on && { track, found: on });
    undoButton.disabled = !canUndo;
    redoButton.disabled = !canRedo;
    const check = checkTrack(track, mode);
    const messages = [...new Set(check.ok ? [] : check.problems.map((p) => p.message))];
    problems.textContent = on
      ? stepLine(on)
      : `${name || "New track"}: ${messages.join(" · ") || "ready to race"}`;
    const manual = now === "manual";
    for (const b of [gatesButton, obstaclesButton, generateButton, stepsButton, raceButton]) {
      b.hidden = !manual;
    }
    scatterButton.hidden = now !== "obstacles";
    // Only a track that can be raced has checkpoints and obstacles.
    for (const b of [gatesButton, obstaclesButton, raceButton, scatterButton]) {
      b.disabled = !check.ok;
    }
    for (const b of itemButtons) b.disabled = !check.ok;
    const split = track.tiles.some((t) => t.type === "junction");
    stepsButton.disabled = split;
    stepsButton.textContent = split ? NO_STEPS : "Step by step";
    stepsButton.setAttribute("aria-pressed", String(stepping));
  }

  /**
   * Step by step, a tap on the grid places the start, or turns it while it is the only piece.
   * @param {number} x @param {number} y
   */
  function tapStep(x, y) {
    if (performance.now() < placeAt) return;
    const { track } = edit.current();
    let next = null;
    let placed = false;
    if (track.tiles.length === 0) {
      next = placeStart(track, x, y);
      if (!next) return note(NO_START);
      placed = true;
    } else if (isLoneStart(track) && tileAt(track, x, y)) next = turnStart(track);
    if (!next) return;
    placeAt = performance.now() + PLACE_PAUSE;
    step(next);
    if (placed) used(next.tiles[0].type);
  }

  /** @param {Tile} tile */
  function tapFlip(tile) {
    if (!canFlip(tile.type)) return note(isBend(tile.type) ? TURN_INSTEAD : SAME_FLIPPED);
    step(flip(edit.current().track, tile.x, tile.y));
  }

  /** A tap on the Checkpoints screen. @param {number} x @param {number} y in tiles */
  async function tapGate(x, y) {
    if (asking) return;
    const before = edit.current();
    if (!markAt(gateMarks(before.track, before.mode), x, y)) return;
    const mine = saving.publishedSame();
    if (mine) {
      asking = true;
      const yours = await saving.author();
      asking = false;
      if (yours === undefined || tool() !== "gates") return;
      if (yours === false) return note(NOT_AUTHOR);
      if (yours === null) return note(syncing() ? NOT_SAVED : SYNC_OFF);
    }
    const { track, mode } = edit.current();
    const mark = markAt(gateMarks(track, mode), x, y);
    if (!mark) return;
    // A published removal is for good; one not yet saved can be tapped back.
    if (mine && mark.number === null && !gatesOf(mine.track, mine.mode)?.includes(mark.place)) {
      return note(NOT_ADDED);
    }
    const result = toggleGate(track, mode, mark.place);
    if (!result.ok) return note(KEEP_ONE);
    step(result.track);
  }
  /** A published track whose author is not known is asked about, as Rename does. */
  function askAuthor() {
    const id = edit.current().savedId;
    if (!saving.publishedSame() || publishing.yours(/** @type {string} */ (id)) !== null) return;
    if (!syncing()) note(SYNC_OFF);
    else void publishing.askOwner(/** @type {string} */ (id));
  }

  /**
   * Replace the obstacles with random ones (spec 33-04). Any the player placed or changed are
   * replaced only after asking.
   * @param {number} [seed] a whole 32-bit number; a new one for every tap unless a test gives it
   */
  async function scatter(seed) {
    if (!edit.untouched.obstacles()) {
      if (!(await ask("Replace the obstacles?", "Replace", "Keep editing"))) return;
    }
    const random32 = seed ?? crypto.getRandomValues(new Uint32Array(1))[0];
    const { track, mode } = edit.current();
    const next = generateSpots(random32, track, amount());
    if (next !== track) edit.apply(next, mode, { obstacles: true });
  }

  /** A button of the screen: nothing happens while a panel or question is up. @param {HTMLElement} button @param {() => void} fn */
  const onScreen = (button, fn) =>
    onButton(button, () => {
      if (!document.body.dataset.dialog) fn();
    });

  for (const b of itemButtons) {
    const item = /** @type {Pick} */ (b.dataset.item);
    onScreen(b, () => {
      if (b.disabled) return;
      pick = item;
      redraw();
    });
  }
  onScreen(flipButton, () => {
    flipping = !flipping;
    redraw();
  });
  onScreen(byId("build-done"), () => {
    stepping = false;
    redraw();
  });
  /** A drag still held is let go before the track changes under it. @param {() => boolean} go */
  const travel = (go) => () => {
    grid.end();
    go();
  };
  onScreen(undoButton, travel(edit.undo));
  onScreen(redoButton, travel(edit.redo));

  // Step by step (spec 26-03): the road is followed from the start; any other grid is cleared first.
  async function startSteps() {
    if (stepping || stepsButton.disabled) return;
    flipping = false;
    const { state } = guide(edit.current().track, off());
    if (state === "closed") return note(CLOSED);
    if (state === "other") {
      if (!(await ask("Clear the grid and start again?", "Clear", "Keep editing"))) return;
      edit.apply(edit.cleared(), "laps");
    }
    stepping = true;
    redraw();
  }
  onScreen(stepsButton, () => void startSteps());

  // The panel behind "...": every piece that is on; one tapped moves to the front (spec 34-05).
  const panel = byId("pieces");
  const list = byId("pieces-list");
  const closePanel = () => {
    delete document.body.dataset.dialog;
    shut(false);
    arm();
  };
  onScreen(moreButton, () => {
    if (moreButton.disabled) return;
    const table = grid.tableOf();
    list.replaceChildren(
      ...paletteOf(recent(), off(), Infinity).on.map((type) => {
        const b = document.createElement("button");
        b.type = "button";
        b.dataset.pick = type;
        b.setAttribute("aria-label", /** @type {string} */ (pieceOf(type).ariaLabel));
        b.innerHTML = paletteSvg(type, world, table);
        onButton(b, () => {
          if (guarded() || document.body.dataset.dialog !== "pieces") return;
          closePanel();
          used(type);
        });
        return b;
      }),
    );
    shut(true);
    document.body.dataset.dialog = "pieces";
    arm();
  });
  onButton(byId("pieces-close"), () => {
    if (!guarded() && document.body.dataset.dialog === "pieces") closePanel();
  });
  panel.addEventListener("pointerdown", (event) => {
    if (event.target === panel && !guarded()) closePanel();
  });

  // Generate obstacles asks how many on a card of its own (spec 33-04).
  const amountCard = byId("obstacles");
  const amountButtons = /** @type {HTMLElement[]} */ ([
    ...amountCard.querySelectorAll("[data-amount]"),
  ]);
  let amountPick = amount();
  const showAmount = () => {
    for (const b of amountButtons) {
      b.setAttribute("aria-pressed", String(b.dataset.amount === amountPick));
    }
  };
  onScreen(scatterButton, () => {
    if (scatterButton.disabled) return;
    amountPick = amount();
    showAmount();
    shut(true);
    document.body.dataset.dialog = "obstacles";
    arm();
  });
  /** A button of the card. @param {HTMLElement} button @param {() => void} fn */
  const onCard = (button, fn) =>
    onButton(button, () => {
      if (!guarded() && document.body.dataset.dialog === "obstacles") fn();
    });
  for (const b of amountButtons) {
    onCard(b, () => {
      amountPick = /** @type {typeof amountPick} */ (b.dataset.amount);
      showAmount();
    });
  }
  onCard(byId("obstacles-close"), closePanel);
  onCard(byId("obstacles-go"), () => {
    closePanel();
    onAmount(amountPick);
    void scatter();
  });
  amountCard.addEventListener("pointerdown", (event) => {
    if (event.target === amountCard && !guarded()) closePanel();
  });

  return {
    render,
    scatter,
    startSteps,
    askAuthor,
    /** Leaving a screen ends Step by step, Flip and a held drag, and puts back a dragged spot. */
    leave() {
      grid.end();
      stepping = false;
      flipping = false;
    },
  };
}
