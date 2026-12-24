// Sharing a track's link (spec 09-05): the phone's share sheet when the browser has one, else the
// clipboard, else the link is shown to copy by hand.
import { plainCode } from "../game/layers.js";
import { makeLink } from "../game/link.js";
import { tell } from "./dialog.js";

const TEXT = "Race my track in Tabletop Racers";
/** A second tap while the share sheet is open does nothing. */
let sharing = false;

/**
 * Share the link to a track's id: its plain code, and the layers, surfaces included. Answers what the player is told: "Link copied", or null when
 * the share sheet took it, was closed, or the link is shown in a dialog instead.
 * @param {string} code
 * @param {string} [layers] the track's removed waypoints (spec 21-05)
 * @param {Pick<Navigator, "share" | "clipboard"> & { canShare?: Navigator["canShare"] }} [nav]
 * @param {string} [origin]
 * @returns {Promise<string | null>}
 */
export async function shareTrack(code, layers = "", nav = navigator, origin = location.origin) {
  if (sharing) return null;
  sharing = true;
  try {
    const link = makeLink(origin, plainCode(code), layers);
    if (typeof nav.share === "function") {
      try {
        await nav.share({ text: TEXT, url: link });
        return null;
      } catch (error) {
        // The player closed the sheet: nothing more to do.
        if (error instanceof DOMException && error.name === "AbortError") return null;
        // The sheet failed, and Safari may then refuse to copy too: show the link.
        await tell("Copy the link:", link);
        return null;
      }
    }
    try {
      await nav.clipboard.writeText(link);
      return "Link copied";
    } catch {
      await tell("Copy the link:", link);
      return null;
    }
  } finally {
    sharing = false;
  }
}
