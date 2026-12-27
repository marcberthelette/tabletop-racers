// Step by step building (spec 26-03), what it shows: the offered pieces in the palette, the car at
// the road's end and the cells it faces. `guide` decides all of it from the tiles.
import { isStartFinish, ports } from "../game/pieces.js";
import { tileSvg } from "../render/tiles.js";
import { carSvg } from "./car-svg.js";

/** @typedef {import("../game/guide.js").Guide} Guide */
/** @typedef {import("../game/guide.js").Choice} Choice */
/** @typedef {import("../game/track.js").Track} Track */

const NAMES = /** @type {Record<string, string>} */ ({
  straight: "Straight",
  wideStraight: "Wide road",
  curve: "Curve",
  wideCurve: "Wide bend",
  widen: "Widening",
  outerTurn: "Outer turn",
  innerTurn: "Inner turn",
  jump: "Jump",
  cross: "Cross",
});

/** A choice as the tests and the buttons know it. @param {import("../game/track.js").Tile} tile */
const keyOf = (tile) => `${tile.type} ${tile.x},${tile.y} ${tile.rotation} ${tile.flip === true}`;

/** Whether the grid is only its start/finish, which a tap turns. @param {Track} track */
export const isLoneStart = (track) =>
  track.tiles.length === 1 && isStartFinish(track.tiles[0].type);

/**
 * @param {{
 *   palette: HTMLElement, grid: HTMLElement, cells: HTMLElement[][],
 *   world: import("../game/worlds.js").World,
 *   car: () => import("../game/worlds.js").Part[],
 *   onPick: (choice: Choice) => void,
 * }} options
 */
export function createSteps({ palette, grid, cells, world, car, onPick }) {
  const usual = /** @type {HTMLElement[]} */ ([
    ...palette.querySelectorAll("[data-piece], #build-flip"),
  ]);
  const done = /** @type {HTMLElement} */ (palette.querySelector("#build-done"));
  const marker = document.createElement("div");
  marker.id = "step-car";
  grid.append(marker);
  /** The buttons now shown. @type {HTMLElement[]} */
  let buttons = [];

  /** @param {Choice} choice @param {import("../game/pieces.js").Port} end */
  function button(choice, end, /** @type {boolean} */ open) {
    const { tile } = choice;
    // A cross goes straight on; any other piece by its other end.
    const out = tile.type === "cross" ? end : ports(tile).find((p) => p.dir !== (end.dir + 2) % 4);
    const way = ["ahead", "right", "back", "left"][((out?.dir ?? end.dir) - end.dir + 4) % 4];
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.choice = keyOf(tile);
    b.setAttribute("aria-label", `${NAMES[tile.type]} ${way}`);
    b.innerHTML = tileSvg(tile.type, world, tile.flip, open ? "piece" : null);
    /** @type {SVGElement} */ (b.firstElementChild).style.transform = `rotate(${tile.rotation}deg)`;
    b.addEventListener("pointerdown", () => onPick(choice));
    return b;
  }

  return {
    /**
     * Draw the mode, or with null put the builder's own palette back.
     * @param {{ track: Track, found: Extract<Guide, { state: "empty" | "open" }> } | null} on
     */
    show(on) {
      for (const el of usual) el.hidden = on !== null;
      done.hidden = on === null;
      for (const b of buttons) b.remove();
      buttons = [];
      for (const row of cells) for (const cell of row) delete cell.dataset.next;
      marker.hidden = on?.found.state !== "open";
      if (!on || on.found.state !== "open") return;
      const { end, next, choices } = on.found;
      buttons = choices.map((c) => button(c, end, on.track.open === true));
      done.before(...buttons);
      for (const { x, y } of next) {
        const cell = cells[y]?.[x];
        if (cell) cell.dataset.next = "";
      }
      const x = end.cells.reduce((sum, c) => sum + c.x, 0) / end.cells.length;
      const y = end.cells.reduce((sum, c) => sum + c.y, 0) / end.cells.length;
      marker.style.setProperty("--x", String(x));
      marker.style.setProperty("--y", String(y));
      marker.style.transform = `rotate(${end.dir * 90}deg)`;
      marker.dataset.dir = String(end.dir);
      marker.dataset.at = `${end.cells[0].x},${end.cells[0].y}`;
      marker.innerHTML = carSvg(car());
    },
  };
}
