// The lobby's Map window (spec 15-04): the menu's lap tracks and 1 to 5 laps, over the room. The
// host sets the map for the lobby; anyone else suggests one. Nothing is sent while choosing. It
// also shows a suggestion (spec 15-06): the host's badge and card, the guest's result line.
import { readCode } from "../game/code.js";
import { onTap, press } from "../input/tap.js";

/** @param {string} id */
const byId = (id) => /** @type {HTMLElement} */ (document.getElementById(id));

const MIN_LAPS = 1;
const MAX_LAPS = 5;
/** Accept and Decline ignore taps this long after the card changes. */
const CARD_GUARD = 300;
/** @type {Record<string, string>} */
const RESULTS = {
  pending: "Waiting for the host to accept.",
  accepted: "Accepted",
  declined: "Declined",
  replaced: "Replaced by another suggestion",
};

/** @param {number} laps */
export const lapsText = (laps) => `${laps} ${laps === 1 ? "lap" : "laps"}`;

/**
 * @param {{
 *   tracks: () => { name: string, code: string | null }[],
 *   set: (track: string, laps: number) => void,
 *   suggest: (track: string, laps: number) => void,
 *   answer: (id: number, accept: boolean) => void,
 * }} options `tracks` are the lap tracks that can be raced
 */
export function createMapWindow({ tracks, set, suggest, answer }) {
  const root = byId("lobby-window");
  const list = byId("map-list");
  const go = /** @type {HTMLButtonElement} */ (byId("map-go"));
  /** The room's map and the player's part in it, from the latest `state`. */
  let lobby = { track: "", laps: MIN_LAPS, host: false };
  /** What is chosen in the window. */
  let pick = { track: "", laps: MIN_LAPS };
  /** The suggestion waiting for the host's answer, kept whoever the player is now. */
  /** @type {{ id: number, name: string, track: string, laps: number } | null} */
  let pending = null;
  /** What the server last said of the player's own suggestion, a key of `RESULTS`. */
  let result = "";
  /** The suggestion on the card, when its buttons start to take taps, and the one answered. */
  let carded = 0;
  let armed = 0;
  let answered = 0;
  const open = () => !root.hidden;
  const accept = /** @type {HTMLButtonElement} */ (byId("map-accept"));

  /** The host's badge on the room's Map button. */
  const badge = () => {
    const shown = lobby.host && pending !== null;
    byId("map-badge").hidden = !shown;
    const button = byId("lobby-map");
    button.setAttribute("aria-label", `${button.dataset.label}${shown ? ", 1 suggestion" : ""}`);
  };

  const card = () => {
    const shown = lobby.host ? pending : null;
    byId("map-card-suggestion").hidden = shown === null;
    byId("map-result").textContent = lobby.host ? "" : (RESULTS[result] ?? "");
    if (!shown) return;
    if (shown.id !== carded) {
      carded = shown.id;
      armed = performance.now() + CARD_GUARD;
    }
    const name = tracks().find((t) => t.code === shown.track)?.name ?? "Shared track";
    byId("map-suggestion").textContent = `${shown.name} suggests ${name} · ${lapsText(shown.laps)}`;
    const readable = readCode(shown.track).ok;
    byId("map-suggestion-line").hidden = readable;
    accept.disabled = !readable;
  };

  const render = () => {
    for (const button of list.querySelectorAll("button")) {
      button.setAttribute("aria-pressed", String(button.dataset.track === pick.track));
    }
    const readable = readCode(pick.track).ok;
    byId("map-laps").textContent = lapsText(pick.laps);
    byId("map-line").textContent = readable ? "" : "Update the game to race this";
    go.textContent = lobby.host ? "Set this map for the lobby" : "Suggest to host";
    go.disabled = !readable;
    card();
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
    // An answer that has been seen goes with the window.
    if (open() && result !== "pending") result = "";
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
    if (!lobby.host) {
      result = "";
      card();
      return suggest(pick.track, pick.laps);
    }
    // Setting what is set already would clear everyone's Ready for nothing.
    if (pick.track !== lobby.track || pick.laps !== lobby.laps) set(pick.track, pick.laps);
    close();
  });

  /** @param {boolean} yes */
  const reply = (yes) => {
    if (!pending || pending.id === answered || performance.now() < armed) return;
    if (yes && accept.disabled) return;
    answered = pending.id;
    answer(pending.id, yes);
    // The new map shows in the room.
    if (yes) close();
  };
  onTap(accept, () => reply(true));
  onTap(byId("map-decline"), () => reply(false));

  return {
    /** A `suggestion` from the server; all null when none is pending. @param {Record<string, any>} m */
    suggestion(m) {
      pending =
        typeof m.id === "number"
          ? { id: m.id, name: String(m.name), track: String(m.track), laps: Number(m.laps) }
          : null;
      badge();
      if (open()) card();
    },
    /** A `suggested` from the server. @param {Record<string, any>} m */
    suggested(m) {
      result = String(m.result);
      if (open()) card();
    },
    /** A race started or the lobby is gone: nothing is left for the next time. */
    reset() {
      close();
      pending = null;
      result = "";
      carded = answered = 0;
      byId("map-badge").hidden = true;
    },
    /** The room's state changed: the window keeps its choice and follows the player's part. @param {{ track: string, laps: number, host: boolean }} now */
    update(now) {
      lobby = now;
      // A member who becomes host has no suggestion of their own any more.
      if (now.host) result = "";
      badge();
      if (open()) render();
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
    isOpen: open,
    /** Esc and the browser's Back. */
    back: () => press(byId("map-back")),
  };
}
