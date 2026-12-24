// The track picker (spec 19-01): drawings of the built-in, saved and online tracks, full screen.
import { readCode } from "../game/code.js";
import { isSurfaced, plainCode, readTrackId } from "../game/layers.js";
import { addRows, authorWords, cardTitle, mineOrder, suggestAuthors } from "../game/find.js";
import { formatTime } from "../game/race.js";
import { onClick, onTap } from "../input/tap.js";
import { trackSvg } from "../render/tiles.js";

/** @param {string} id */
const byId = (id) => /** @type {HTMLElement} */ (document.getElementById(id));

/** What an online card says when its surfaces are newer than this game. */
const UPDATE = "Update the game to race this";
const WHY = "Turn Sync on to find tracks";
/** How long a tap's reason stays. */
const WHY_FOR = 3000;

/**
 * @typedef {import("../game/find.js").FoundTrack} FoundTrack
 * @typedef {import("../game/track.js").Track} Track
 * @typedef {import("../game/track.js").Mode} Mode
 * @typedef {"builtIn" | "mine" | "online"} Source
 * @typedef {{ id: string, name: string, mode: Mode, track: Track, code: string | null, valid: boolean }} Kept
 * @typedef {{ code: string | null, id: string | null, name: string, mode: Mode, laps: number | null,
 *   source: Source, onServer?: boolean }} Picked `laps` is null outside Online; `onServer` is a
 *   published track of the player's that the device does not have (spec 20-06)
 * @typedef {{ source: Source, id: string | null, code: string | null, laps: number }} Chosen
 * @typedef {{ tabs: Source[], tab: Source, laps: number, chosen: Chosen | null,
 *   allowUnfinished?: boolean, resume?: boolean, server?: boolean, plain?: boolean,
 *   onPick: (picked: Picked) => void, onBack: () => void }} Options `plain` leaves out surfaced tracks
 *
 * @param {{
 *   world: () => import("../game/worlds.js").World,
 *   builtIn: () => Kept[],
 *   saved: () => Kept[],
 *   isPublished: (code: string) => boolean,
 *   onServer: () => { name: string, code: string }[],
 *   best: (code: string, laps: number) => number | null,
 *   syncing: () => boolean,
 *   player: () => string,
 *   find: (query: { laps: number, author: string, page: number }) =>
 *     Promise<{ ok: true, tracks: FoundTrack[], more: boolean } | { ok: false, reason: "unavailable" | "loggedOut" }>,
 *   authors: () => Promise<string[]>,
 *   guarded: () => boolean,
 *   opened: () => void,
 *   closed: () => void,
 * }} deps `opened` and `closed` take and give back the screen below
 */
export function createPicker(deps) {
  const box = /** @type {HTMLInputElement} */ (byId("picker-author"));
  const slider = /** @type {HTMLInputElement} */ (byId("picker-laps"));
  const more = /** @type {HTMLButtonElement} */ (byId("picker-more"));
  const filter = /** @type {HTMLButtonElement} */ (byId("picker-filter"));
  const filters = byId("picker-filters");
  const list = byId("picker-cards");
  const offered = byId("picker-suggestions");
  const tabButtons = /** @type {HTMLButtonElement[]} */ ([
    ...document.querySelectorAll("#picker [data-tab]"),
  ]);
  const onlineButton = /** @type {HTMLButtonElement} */ (
    document.querySelector('#picker [data-tab="online"]')
  );

  /** The open picker's options, or null when it is closed. @type {Options | null} */
  let options = null;
  /** @type {Source} */
  let tab = "builtIn";
  // The online list, kept while a race runs and between tabs.
  /** @type {FoundTrack[]} */
  let rows = [];
  /** @type {string[] | null} */
  let names = null;
  let author = "";
  let laps = 0;
  let page = 1;
  let hasMore = false;
  /** Whether a first page has been asked for and its answer kept. */
  let listed = false;
  /** A new filter, or a close, makes a new number, so an old answer is dropped. */
  let asked = 0;
  let waiting = false;
  let listLine = "";
  let owner = "";
  let whyTimer = 0;

  const lapsText = (/** @type {number} */ n) => `${n} ${n === 1 ? "lap" : "laps"}`;
  const line = (/** @type {string} */ text) => (byId("picker-line").textContent = text);

  const forget = () => {
    rows = [];
    names = null;
    author = box.value = "";
    laps = page = 0;
    slider.value = "0";
    lapsLabel();
    offered.replaceChildren();
    filters.hidden = true;
    listed = hasMore = false;
    listLine = "";
  };

  /**
   * @param {{ track: Track | null, mode?: Mode, title: string, sub: string, chosen: boolean,
   *   off?: boolean }} card
   * @param {() => Picked} picked
   */
  const card = ({ track, mode, title, sub, chosen, off = false }, picked) => {
    const li = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.disabled = off;
    if (chosen) button.setAttribute("aria-current", "true");
    const drawing = document.createElement("span");
    drawing.className = "drawing";
    // Built from tile types and numbers only; an unfinished track may have no tiles.
    if (track?.tiles.length) drawing.innerHTML = trackSvg(track, deps.world(), mode);
    const name = document.createElement("strong");
    name.textContent = title;
    const small = document.createElement("span");
    small.textContent = sub;
    button.append(drawing, name, small);
    onClick(button, () => {
      if (!options || deps.guarded()) return;
      const { onPick } = options;
      const answer = picked();
      close();
      onPick(answer);
    });
    li.append(button);
    return li;
  };

  /** @param {Source} source @param {Kept} t */
  const keptCard = (source, t) => {
    const { chosen, allowUnfinished, laps: n } = /** @type {Options} */ (options);
    const best = t.code === null ? null : deps.best(t.code, n);
    const unfinished = t.valid ? (best === null ? "No best yet" : formatTime(best)) : "Unfinished";
    return card(
      {
        track: t.track,
        mode: t.mode,
        title: t.name,
        sub: unfinished,
        chosen:
          chosen?.source === source &&
          (source === "mine" ? chosen.id === t.id : chosen.code === t.code),
        off: !t.valid && !allowUnfinished,
      },
      () => ({
        code: t.valid ? t.code : null,
        id: source === "mine" ? t.id : null,
        name: t.name,
        mode: t.mode,
        laps: null,
        source,
      }),
    );
  };

  /**
   * The drawing of a published track's id, and whether this game can race it: one whose surfaces
   * it does not read is drawn clean (spec 27-09).
   * @param {string} id
   */
  const published = (id) => {
    const read = readTrackId(id);
    if (read.ok) return { track: read.track, readable: true };
    const plain = readCode(plainCode(id));
    return { track: plain.ok ? plain.track : null, readable: false };
  };

  /** @param {FoundTrack} row */
  const onlineCard = (row) => {
    const { track, readable } = published(row.code);
    const mine = deps.saved().find((t) => t.code === row.code);
    const own = mine?.name ?? deps.builtIn().find((t) => t.code === row.code)?.name ?? "";
    const title = cardTitle(row, own);
    const chosen = /** @type {Options} */ (options).chosen;
    return card(
      {
        track,
        title,
        sub: readable ? `${lapsText(row.laps)} · by ${authorWords(row)}` : UPDATE,
        off: !readable,
        chosen: chosen?.source === "online" && chosen.code === row.code && chosen.laps === row.laps,
      },
      () => ({
        code: row.code,
        id: mine?.id ?? null,
        name: title,
        mode: "laps",
        laps: row.laps,
        source: "online",
      }),
    );
  };

  /** A published track of mine the device does not have. @param {{ name: string, code: string }} row */
  const serverCard = (row) => {
    return card(
      {
        track: published(row.code).track,
        title: row.name,
        sub: "Published",
        chosen: false,
      },
      () => ({
        code: row.code,
        id: null,
        name: row.name,
        mode: "laps",
        laps: null,
        source: "mine",
        onServer: true,
      }),
    );
  };

  const draw = () => {
    if (!options) return;
    for (const button of tabButtons) {
      const source = /** @type {Source} */ (button.dataset.tab);
      button.hidden = !options.tabs.includes(source);
      button.setAttribute("aria-pressed", String(source === tab));
    }
    onlineButton.setAttribute("aria-disabled", String(!deps.syncing()));
    const online = tab === "online";
    filter.hidden = !online;
    if (!online) filters.hidden = true;
    offered.hidden = !online;
    filter.setAttribute("aria-expanded", String(!filters.hidden));
    more.hidden = !online || !hasMore;
    if (online) {
      list.replaceChildren(...rows.map(onlineCard));
      return line(listLine);
    }
    const loops = (/** @type {Kept[]} */ all) => all.filter((t) => t.mode === "laps");
    const shown =
      tab === "builtIn"
        ? loops(deps.builtIn())
        : mineOrder(loops(deps.saved()), !!options.allowUnfinished, deps.isPublished).filter(
            (t) => !options?.plain || !isSurfaced(t.code ?? ""),
          );
    const source = tab;
    const away = source === "mine" && options.server ? deps.onServer() : [];
    list.replaceChildren(...shown.map((t) => keptCard(source, t)), ...away.map(serverCard));
    line(shown.length || away.length ? "" : "No saved tracks");
  };

  /** @param {number} next the page to ask for; 1 starts the list again */
  async function load(next) {
    if (next === 1) asked += 1;
    else if (waiting) return;
    const mine = asked;
    waiting = true;
    if (next === 1) {
      rows = [];
      hasMore = false;
      listed = true;
      listLine = "Loading...";
      draw();
    }
    const answer = await deps.find({ laps, author, page: next });
    if (mine !== asked) return;
    waiting = false;
    if (!answer.ok) {
      if (answer.reason === "loggedOut") {
        const back = options?.onBack;
        close();
        return back?.();
      }
      listLine = "Not available right now";
      // Asked again when the tab is next opened.
      if (next === 1) listed = false;
    } else {
      page = next;
      // A row whose code this game cannot read is left out.
      rows = addRows(
        rows,
        answer.tracks.filter((r) => readCode(plainCode(r.code)).ok),
      );
      hasMore = answer.more;
      listLine = rows.length ? "" : "No tracks found";
    }
    draw();
  }

  /** @param {Source} source */
  const show = (source) => {
    clearTimeout(whyTimer);
    tab = source;
    draw();
    list.parentElement?.scrollTo(0, 0);
    if (tab === "online" && !listed) void load(1);
  };

  const unsay = () => {
    clearTimeout(whyTimer);
    if (byId("picker-line").textContent === WHY) draw();
  };
  for (const button of tabButtons) {
    onTap(button, () => {
      const source = /** @type {Source} */ (button.dataset.tab);
      if (!options || deps.guarded()) return;
      if (source !== "online" || deps.syncing()) return source === tab ? undefined : show(source);
      clearTimeout(whyTimer);
      line(WHY);
      whyTimer = window.setTimeout(unsay, WHY_FOR);
    });
  }
  onlineButton.addEventListener("pointerenter", (event) => {
    if (event.pointerType === "touch" || deps.syncing()) return;
    clearTimeout(whyTimer);
    line(WHY);
  });
  onlineButton.addEventListener("pointerleave", (event) => {
    if (event.pointerType !== "touch") unsay();
  });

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
      ...suggestAuthors(names ?? [], box.value).map((name) => {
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
    (byId("picker-laps-value").textContent =
      slider.value === "0" ? "Any" : lapsText(Number(slider.value)));
  slider.addEventListener("input", lapsLabel);
  // Asked when the control is let go: the server limits calls a minute.
  slider.addEventListener("change", () => {
    lapsLabel();
    if (Number(slider.value) === laps) return;
    laps = Number(slider.value);
    void load(1);
  });
  onTap(filter, () => {
    if (!options || deps.guarded()) return;
    filters.hidden = !filters.hidden;
    filter.setAttribute("aria-expanded", String(!filters.hidden));
    if (filters.hidden || names) return;
    names = [];
    const mine = owner;
    void deps.authors().then((got) => {
      if (mine === owner) names = got;
    });
  });
  onTap(more, () => {
    if (options && !deps.guarded()) void load(page + 1);
  });
  onTap(byId("picker-back"), () => {
    if (!options || deps.guarded()) return;
    const { onBack } = options;
    close();
    onBack();
  });

  /** Close without calling `onPick` or `onBack`. */
  function close() {
    if (!options) return;
    options = null;
    clearTimeout(whyTimer);
    // A first page still on its way is dropped, and asked again on resume.
    if (waiting) {
      asked += 1;
      waiting = false;
      if (!rows.length) listed = false;
    }
    delete document.body.dataset.dialog;
    deps.closed();
  }

  return {
    /** @param {Options} next */
    openPicker(next) {
      if (options) return;
      const player = deps.player();
      const fresh = !next.resume;
      if (fresh || !deps.syncing() || player !== owner) forget();
      owner = player;
      options = next;
      tab =
        next.tabs.includes(next.tab) && (next.tab !== "online" || deps.syncing())
          ? next.tab
          : next.tabs.includes("builtIn")
            ? "builtIn"
            : next.tabs[0];
      deps.opened();
      document.body.dataset.dialog = "picker";
      draw();
      if (tab === "online" && !listed) void load(1);
    },
    closePicker: close,
    /** What the cards are made from changed. */
    redraw: draw,
  };
}
