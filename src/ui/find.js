// The Find a track screen (spec 17-02): published tracks, most tried first, over the menu. A row
// races its track; names on rows are the server's, or the phone's own for a track it has.
import { readCode } from "../game/code.js";
import { addRows, authorWords, suggestAuthors } from "../game/find.js";
import { onTap } from "../input/tap.js";

/** @param {string} id */
const byId = (id) => /** @type {HTMLElement} */ (document.getElementById(id));

/**
 * @typedef {import("../game/find.js").FoundTrack} FoundTrack
 * @param {{
 *   find: (query: { laps: number, author: string, page: number }) =>
 *     Promise<{ ok: true, tracks: FoundTrack[], more: boolean } | { ok: false, reason: "unavailable" | "loggedOut" }>,
 *   authors: () => Promise<string[]>,
 *   nameOf: (code: string) => string,
 *   hasBest: (row: FoundTrack) => boolean,
 *   race: (row: FoundTrack) => void,
 *   close: () => void,
 * }} options `nameOf` is the phone's own name for a track or "", `close` puts the menu back
 */
export function createFindScreen({ find, authors, nameOf, hasBest, race, close }) {
  const box = /** @type {HTMLInputElement} */ (byId("find-author"));
  const slider = /** @type {HTMLInputElement} */ (byId("find-laps"));
  const more = /** @type {HTMLButtonElement} */ (byId("find-more"));
  const list = byId("find-rows");
  const offered = byId("find-suggestions");
  /** @type {FoundTrack[]} */
  let rows = [];
  /** @type {string[]} */
  let names = [];
  let author = "";
  let laps = 0;
  let page = 1;
  /** A new filter makes a new number, so an old filter's answer is dropped. */
  let asked = 0;
  let waiting = false;

  const lapsText = (/** @type {number} */ n) => `${n} ${n === 1 ? "lap" : "laps"}`;
  const line = (/** @type {string} */ text) => (byId("find-line").textContent = text);

  function draw() {
    list.replaceChildren(
      ...rows.map((row) => {
        const li = document.createElement("li");
        const button = document.createElement("button");
        button.type = "button";
        const who = document.createElement("strong");
        const own = nameOf(row.code);
        who.textContent = own ? `${own} · ${authorWords(row)}` : authorWords(row);
        const what = document.createElement("span");
        const tries = `${row.tries} ${row.tries === 1 ? "try" : "tries"}`;
        const best = hasBest(row) ? "Best time" : "No best yet";
        what.textContent = `${lapsText(row.laps)} · Loop · ${tries} · ${best}`;
        button.append(who, what);
        // A click, not a pointerdown: the list scrolls under a finger.
        button.addEventListener("click", () => race(row));
        li.append(button);
        return li;
      }),
    );
  }

  /** @param {number} next the page to ask for; 1 starts the list again */
  async function load(next) {
    if (next === 1) asked += 1;
    else if (waiting) return;
    const mine = asked;
    waiting = true;
    if (next === 1) {
      rows = [];
      draw();
      more.hidden = true;
      line("Loading...");
    }
    const answer = await find({ laps, author, page: next });
    if (mine !== asked) return;
    waiting = false;
    if (!answer.ok) {
      if (answer.reason === "loggedOut") return close();
      return line("Not available right now");
    }
    page = next;
    // A row this game cannot read is left out.
    rows = addRows(
      rows,
      answer.tracks.filter((r) => readCode(r.code).ok),
    );
    draw();
    more.hidden = !answer.more;
    line(rows.length ? "" : "No tracks found");
  }

  /** @param {string} name */
  const choose = (name) => {
    box.value = name;
    offered.replaceChildren();
    box.blur();
    if (name === author) return;
    author = name;
    void load(1);
  };

  box.addEventListener("input", () => {
    if (!box.value.trim()) {
      offered.replaceChildren();
      if (author) {
        author = "";
        void load(1);
      }
      return;
    }
    offered.replaceChildren(
      ...suggestAuthors(names, box.value).map((name) => {
        const li = document.createElement("li");
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = name;
        onTap(button, () => choose(name));
        li.append(button);
        return li;
      }),
    );
  });
  const lapsLabel = () =>
    (byId("find-laps-value").textContent =
      slider.value === "0" ? "Any" : lapsText(Number(slider.value)));
  slider.addEventListener("input", lapsLabel);
  // Asked when the control is let go: the server limits calls a minute.
  slider.addEventListener("change", () => {
    lapsLabel();
    if (Number(slider.value) === laps) return;
    laps = Number(slider.value);
    void load(1);
  });
  onTap(more, () => void load(page + 1));

  return {
    /** A fresh list with no filter. */
    show() {
      author = box.value = "";
      laps = 0;
      slider.value = "0";
      lapsLabel();
      offered.replaceChildren();
      void load(1);
      const mine = asked;
      void authors().then((got) => {
        if (mine <= asked) names = got;
      });
    },
    /** Back from a race: the filters and rows as they were, "Best time" read again. */
    resume: draw,
  };
}
