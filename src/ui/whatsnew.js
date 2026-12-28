// The "What's new" panel and the "?" tooltip (spec 08-01): which build is running, whether it is the
// one live on the site, and what each version added. Nothing about the player is ever sent: the
// only request is a GET of version.json on the game's own address.
import { onTap } from "../input/tap.js";
import { VERSION } from "../version.js";

const TIMEOUT = 3000;
const HEX_REF = /^[0-9a-f]{7,40}$/i;

/** @param {string} id */
const byId = (id) => /** @type {HTMLElement} */ (document.getElementById(id));

/** "2026-12-13T14:05Z" as "2026-12-13 14:05 UTC". @param {string} iso */
export const builtText = (iso) => `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;

/**
 * The version live on the site, or null when it cannot be told: offline, too slow, or not a ref.
 * Neither the browser nor a CDN may answer from a cache.
 * @returns {Promise<string | null>}
 */
export async function fetchLiveRef() {
  const control = new AbortController();
  const timer = setTimeout(() => control.abort(), TIMEOUT);
  try {
    const response = await fetch(`./version.json?t=${Date.now()}`, {
      cache: "no-store",
      signal: control.signal,
    });
    if (!response.ok) return null;
    const { ref } = await response.json();
    return typeof ref === "string" && HEX_REF.test(ref) ? ref : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * "latest" when the live ref is the running one, "newer" when it differs, null when there is
 * nothing to say: no live answer, no git, or a build with local changes on top of the live commit.
 * @param {string} running @param {string | null} live
 * @returns {"latest" | "newer" | null}
 */
export function compare(running, live) {
  const [hash = "", ...rest] = running.split(" ");
  if (!live || !HEX_REF.test(hash)) return null;
  const [a, b] = [hash.toLowerCase(), live.toLowerCase()];
  if (!a.startsWith(b) && !b.startsWith(a)) return "newer";
  return rest.length > 0 ? null : "latest";
}

/**
 * @param {{ canCheck: boolean, onBack: () => void }} options canCheck is false off the live address
 *   (a local server would always say Latest)
 * @returns {{ show: () => void, hide: () => void }}
 */
export function createWhatsNew({ canCheck, onBack }) {
  const line = byId("version-line");
  const liveRow = byId("version-live");
  const answer = byId("version-answer");
  const reload = byId("version-reload");
  /** Each "?" and the tooltip right after it. */
  const openers = [...document.querySelectorAll(".open-version")].map((opener) => [
    /** @type {HTMLElement} */ (opener),
    /** @type {HTMLElement} */ (opener.nextElementSibling),
  ]);
  const hideTips = () => openers.forEach(([, tip]) => (tip.hidden = true));
  const list = byId("changelog");

  line.textContent = `Version ${VERSION.ref} · built ${builtText(VERSION.built)}`;
  for (const text of VERSION.changelog) {
    const item = document.createElement("li");
    item.textContent = text;
    list.append(item);
  }
  onTap(byId("whatsnew-back"), onBack);
  onTap(reload, () => location.reload());

  /** Only the newest check's answer shows; one that comes after the panel closed is ignored. */
  let ticket = 0;
  /** @param {string | null} live */
  const text = (live) => {
    const result = compare(VERSION.ref, live);
    if (result === "latest") return "Latest";
    if (result === "newer") return `A newer version is live (${live})`;
    return null;
  };

  /** The tooltip's check: one at a time, its answer kept for the session. @type {Promise<string | null> | null} */
  let tipCheck = null;
  /** @param {HTMLElement} tip */
  const showTip = async (tip) => {
    if (!canCheck) {
      tip.textContent = VERSION.ref;
    } else {
      tipCheck ??= fetchLiveRef();
      tip.textContent = VERSION.ref;
      tip.hidden = false;
      const live = await tipCheck;
      const said = text(live);
      tip.textContent = said ? `${VERSION.ref} · ${said}` : VERSION.ref;
    }
    tip.hidden = false;
  };
  for (const [opener, tip] of openers) {
    opener.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "mouse") void showTip(tip);
    });
    opener.addEventListener("pointerleave", () => (tip.hidden = true));
    opener.addEventListener("blur", () => (tip.hidden = true));
  }

  return {
    show() {
      hideTips();
      liveRow.hidden = true;
      reload.hidden = true;
      if (!canCheck) return;
      const mine = ++ticket;
      void fetchLiveRef().then((live) => {
        if (mine !== ticket) return;
        const said = text(live);
        if (!said) return;
        answer.textContent = said;
        reload.hidden = compare(VERSION.ref, live) !== "newer";
        liveRow.hidden = false;
      });
    },
    hide() {
      ticket++;
    },
  };
}
