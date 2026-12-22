// The lobby's Map window (spec 15-04): the menu's lap tracks and 1 to 5 laps, over the room. The
// host sets the map for the lobby; anyone else suggests one. Nothing is sent while choosing.
import { readCode } from "../game/code.js";
import { onTap, press } from "../input/tap.js";

/** @param {string} id */
const byId = (id) => /** @type {HTMLElement} */ (document.getElementById(id));

const MIN_LAPS = 1;
const MAX_LAPS = 5;

/** @param {number} laps */
export const lapsText = (laps) => `${laps} ${laps === 1 ? "lap" : "laps"}`;

/**
 * @param {{
 *   tracks: () => { name: string, code: string | null }[],
 *   set: (track: string, laps: number) => void,
 *   suggest: (track: string, laps: number) => void,
 * }} options `tracks` are the lap tracks that can be raced
 */
export function createMapWindow({ tracks, set, suggest }) {
  const root = byId("lobby-window");
  const list = byId("map-list");
  const go = /** @type {HTMLButtonElement} */ (byId("map-go"));
  /** The room's map and the player's part in it, from the latest `state`. */
  let lobby = { track: "", laps: MIN_LAPS, host: false };
  /** What is chosen in the window. */
  let pick = { track: "", laps: MIN_LAPS };

  const render = () => {
    for (const button of list.querySelectorAll("button")) {
      button.setAttribute("aria-pressed", String(button.dataset.track === pick.track));
    }
    const readable = readCode(pick.track).ok;
    byId("map-laps").textContent = lapsText(pick.laps);
    byId("map-line").textContent = readable ? "" : "Update the game to race this";
    go.textContent = lobby.host ? "Set this map for the lobby" : "Suggest to host";
    go.disabled = !readable;
  };

  /** @param {string} name @param {string} track */
  const row = (name, track) => {
    const li = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.track = track;
    button.textContent = name;
    // A click, not a touch down: dragging the list must not choose a track.
    button.addEventListener("click", () => {
      pick.track = track;
      render();
    });
    li.append(button);
    return li;
  };

  const close = () => {
    root.hidden = true;
    byId("lobby-card").inert = false;
  };

  onTap(byId("map-back"), close);
  onTap(byId("map-fewer"), () => {
    pick.laps = Math.max(MIN_LAPS, pick.laps - 1);
    render();
  });
  onTap(byId("map-more"), () => {
    pick.laps = Math.min(MAX_LAPS, pick.laps + 1);
    render();
  });
  onTap(go, () => {
    if (go.disabled) return;
    if (!lobby.host) return suggest(pick.track, pick.laps);
    // Setting what is set already would clear everyone's Ready for nothing.
    if (pick.track !== lobby.track || pick.laps !== lobby.laps) set(pick.track, pick.laps);
    close();
  });

  return {
    /** The room's state changed: the window keeps its choice and follows the player's part. @param {{ track: string, laps: number, host: boolean }} now */
    update(now) {
      lobby = now;
      if (!root.hidden) render();
    },
    open() {
      const found = tracks();
      pick = { track: lobby.track, laps: lobby.laps };
      const rows = found.map((t) => row(t.name, /** @type {string} */ (t.code)));
      if (!found.some((t) => t.code === lobby.track))
        rows.unshift(row("Shared track", lobby.track));
      list.replaceChildren(...rows);
      root.hidden = false;
      byId("lobby-card").inert = true;
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      render();
      list.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: "nearest" });
    },
    close,
    isOpen: () => !root.hidden,
    /** Esc and the browser's Back. */
    back: () => press(byId("map-back")),
  };
}
