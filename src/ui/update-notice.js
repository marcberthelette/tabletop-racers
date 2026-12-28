// "New version available · Update" on the menu and the finish card (spec 08-02), and a glow on every
// "?" button. The check is the one of the What's new panel: a GET of version.json on the game's own address, nothing else.
import { onTap } from "../input/tap.js";
import { VERSION } from "../version.js";
import { compare, fetchLiveRef } from "./whatsnew.js";

/** An answer younger than this is reused, so a quick Race, finish, Menu loop asks once. */
const REUSE_MS = 60_000;

/** @param {string} id */
const byId = (id) => /** @type {HTMLElement} */ (document.getElementById(id));

/**
 * @param {{ canCheck: boolean }} options canCheck is false off the live address, as for What's new
 * @returns {{ show: (screen: "menu" | "finish") => Promise<boolean>, cancel: () => void }}
 */
export function createUpdateNotice({ canCheck }) {
  /** The last answer, kept in memory only. @type {{ at: number, live: string | null } | null} */
  let last = null;
  /** Only the newest check's answer shows. */
  let ticket = 0;
  const lines = {
    menu: byId("menu-update"),
    finish: byId("finish-update"),
  };
  for (const line of Object.values(lines)) {
    const button = /** @type {HTMLButtonElement} */ (line.querySelector("button"));
    onTap(button, () => {
      const live = last?.live;
      if (button.disabled || !live) return;
      button.disabled = true;
      // The live version in the address makes it a new page, so no cached copy can answer.
      const url = new URL(location.href);
      url.searchParams.set("v", live);
      location.replace(url);
    });
  }

  /** @param {string | null} live */
  const newer = (live) => compare(VERSION.ref, live) === "newer";

  /** Every "?" glows, and says why, while a newer version is live. @param {boolean} on */
  const glow = (on) => {
    document.body.toggleAttribute("data-update", on);
    for (const button of document.querySelectorAll(".open-version")) {
      button.setAttribute("aria-label", on ? "What's new: update available" : "What's new");
    }
  };

  return {
    /**
     * Ask (or reuse a young answer), then show the line on this screen if a newer version is live.
     * Answers whether the line shows.
     * @returns {Promise<boolean>}
     */
    async show(screen) {
      const line = lines[screen];
      line.hidden = true;
      /** @type {HTMLButtonElement} */ (line.querySelector("button")).disabled = false;
      if (!canCheck) return false;
      const mine = ++ticket;
      if (last && Date.now() - last.at < REUSE_MS) {
        line.hidden = !newer(last.live);
        return !line.hidden;
      }
      const live = await fetchLiveRef();
      if (mine !== ticket) return false;
      last = { at: Date.now(), live };
      glow(newer(live));
      line.hidden = !newer(live);
      return !line.hidden;
    },
    /** A race or the builder opened: the lines go, and an answer still on its way is ignored. */
    cancel() {
      ticket++;
      for (const line of Object.values(lines)) line.hidden = true;
    },
  };
}
