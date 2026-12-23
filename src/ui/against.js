// Race against (spec 19-02): the computer's cars, their level, the start (spec 23-06) and collision
// (spec 23-02) with its hits and skid, and the player's ghost.
import { onTap } from "../input/tap.js";

/** @param {string} id */
const byId = (id) => /** @type {HTMLElement} */ (document.getElementById(id));

/**
 * @typedef {import("../storage.js").Settings} Settings
 * @param {{
 *   settings: () => Settings,
 *   picked: () => string | null,
 *   guarded: () => boolean,
 *   onChange: (patch: Partial<Settings>) => void,
 *   onGhost: (on: boolean) => void,
 *   onClear: () => void,
 *   onDone: () => void,
 * }} deps `picked` is the racer whose ghost was picked for the track shown, or null
 */
export function createAgainst(deps) {
  const root = byId("against");
  const buttons = (/** @type {string} */ name) =>
    /** @type {HTMLElement[]} */ ([...root.querySelectorAll(`[data-${name}]`)]);
  const [counts, levels, starts, collisions, hitters, skids, ghosts] = [
    "opponents",
    "level",
    "start",
    "collision",
    "hits",
    "skid",
    "ghost",
  ].map(buttons);

  const mark = () => {
    const { opponents, level, start, collision, hits, skid, ghost } = deps.settings();
    const press = (/** @type {HTMLElement} */ el, /** @type {boolean} */ on) =>
      el.setAttribute("aria-pressed", String(on));
    for (const el of counts) press(el, el.dataset.opponents === String(opponents));
    for (const el of levels) press(el, el.dataset.level === level);
    for (const el of starts) press(el, el.dataset.start === start);
    for (const el of collisions) press(el, (el.dataset.collision === "on") === collision);
    for (const el of hitters) press(el, el.dataset.hits === hits);
    for (const el of skids) press(el, el.dataset.skid === skid);
    for (const el of ghosts) press(el, (el.dataset.ghost === "on") === ghost);
    const name = deps.picked();
    byId("against-picked").hidden = name === null;
    // A racer's name is data, so it goes in as text.
    byId("against-name").textContent = name === null ? "" : `Picked: ${name}'s ghost`;
  };
  /** @param {HTMLElement} el @param {() => void} action */
  const tap = (el, action) =>
    onTap(el, () => {
      if (deps.guarded()) return;
      action();
      mark();
    });

  for (const el of counts) {
    tap(el, () => deps.onChange({ opponents: Number(el.dataset.opponents) }));
  }
  for (const el of levels) {
    tap(el, () => deps.onChange({ level: /** @type {Settings["level"]} */ (el.dataset.level) }));
  }
  for (const el of starts) {
    tap(el, () => deps.onChange({ start: /** @type {Settings["start"]} */ (el.dataset.start) }));
  }
  for (const el of collisions) {
    tap(el, () => deps.onChange({ collision: el.dataset.collision === "on" }));
  }
  for (const el of hitters) {
    tap(el, () => deps.onChange({ hits: /** @type {Settings["hits"]} */ (el.dataset.hits) }));
  }
  for (const el of skids) {
    tap(el, () => deps.onChange({ skid: /** @type {Settings["skid"]} */ (el.dataset.skid) }));
  }
  for (const el of ghosts) tap(el, () => deps.onGhost(el.dataset.ghost === "on"));
  tap(byId("against-clear"), deps.onClear);
  onTap(byId("against-done"), () => {
    if (!deps.guarded()) deps.onDone();
  });

  return { show: mark };
}
