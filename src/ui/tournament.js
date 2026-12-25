// The tournament's screens (spec 31-02): its setup and the standings list. The setup is also the
// friends' room's (spec 31-04): the caller says whether the computer's choices show, what the
// confirm button says, and what confirm and back do.
import { drawTracks, trackOfChoice } from "../game/tournament.js";
import { onTap } from "../input/tap.js";
import { trackSvg } from "../render/tiles.js";

/** @param {string} id */
const byId = (id) => /** @type {HTMLElement} */ (document.getElementById(id));

/**
 * @typedef {import("../game/tournament.js").Chosen} Chosen
 * @typedef {import("../game/tournament.js").Setup} Setup
 * @typedef {{ place: number, name: string, points: number, gained: number, you: boolean,
 *   gone?: boolean }} Row
 * @typedef {{ races: number, laps: number, order: Setup["order"], tracks: Chosen[] }} Confirmed
 */

/** A list of standings, best first. Names are data, so they go in as text. @param {HTMLElement} list @param {Row[]} rows */
export function fillStandings(list, rows) {
  list.replaceChildren(
    ...rows.map((row) => {
      const li = document.createElement("li");
      if (row.you) li.className = "mine";
      for (const [part, text] of [
        ["at", `${row.place}.`],
        ["who", row.gone ? `${row.name} (left)` : row.name],
        ["gained", `+${row.gained}`],
        ["points", String(row.points)],
      ]) {
        const span = document.createElement("span");
        span.className = part;
        span.textContent = text;
        li.append(span);
      }
      return li;
    }),
  );
}

/**
 * A track's name and drawing, in a list item or a button.
 * @param {HTMLElement} into @param {string} label @param {Chosen | null} chosen
 * @param {import("../game/worlds.js").World} world
 */
function drawChosen(into, label, chosen, world) {
  const drawing = document.createElement("span");
  drawing.className = "drawing";
  const track = chosen && trackOfChoice(chosen);
  // Built from tile types and numbers only.
  if (track) drawing.innerHTML = trackSvg(track, world, "laps");
  const name = document.createElement("strong");
  name.textContent = label;
  into.append(drawing, name);
}

/**
 * @param {{
 *   settings: () => Setup,
 *   onChange: (patch: Partial<Setup>) => void,
 *   guarded: () => boolean,
 *   world: () => import("../game/worlds.js").World,
 *   builtIn: () => Chosen[],
 *   mine: () => Chosen[],
 *   fresh: (seed: number, length: Setup["length"], road: Setup["road"]) => Chosen,
 *   pick: (laps: number, onPick: (chosen: Chosen) => void) => void,
 *   random: () => number,
 * }} deps `mine` is the player's finished lap tracks; `pick` opens the track picker over the setup
 */
export function createTournamentSetup(deps) {
  const root = byId("tournament");
  const confirm = /** @type {HTMLButtonElement} */ (byId("tournament-confirm"));
  const buttons = (/** @type {string} */ name) =>
    /** @type {HTMLButtonElement[]} */ ([...root.querySelectorAll(`[data-t-${name}]`)]);

  /** What confirm and back do while the setup is open. @type {{ confirm: (chosen: Confirmed) => void, back: () => void } | null} */
  let open = null;
  /** The tracks drawn for these choices. @type {Chosen[]} */
  let drawn = [];
  let drawnFor = "";
  /** The tracks picked, one slot per race. @type {(Chosen | null)[]} */
  let picked = [];

  const sources = () => {
    const usable = deps.settings().sources.filter((s) => s !== "mine" || deps.mine().length > 0);
    return usable.length ? usable : /** @type {Setup["sources"]} */ (["builtIn"]);
  };

  const draw = () => {
    const { races, length, road } = deps.settings();
    const from = sources();
    const fresh = new Set();
    drawn = drawTracks(
      {
        builtIn: from.includes("builtIn") ? deps.builtIn() : [],
        mine: from.includes("mine") ? deps.mine() : [],
        fresh: from.includes("fresh")
          ? (seed) => {
              const track = deps.fresh(seed, length, road);
              fresh.add(track);
              return track;
            }
          : null,
      },
      races,
      deps.random,
    ).map((t, i) => (fresh.has(t) ? { ...t, name: `New track ${i + 1}` } : t));
  };

  /** @param {HTMLElement} el @param {boolean} on */
  const press = (el, on) => el.setAttribute("aria-pressed", String(on));

  const show = () => {
    const setup = deps.settings();
    const from = sources();
    for (const [name, value] of /** @type {const} */ ([
      ["races", setup.races],
      ["choose", setup.choose],
      ["laps", setup.laps],
      ["opponents", setup.opponents],
      ["level", setup.level],
      ["order", setup.order],
      ["length", setup.length],
      ["road", setup.road],
    ])) {
      for (const el of buttons(name)) {
        press(el, el.getAttribute(`data-t-${name}`) === String(value));
      }
    }
    for (const el of buttons("source")) {
      const source = /** @type {Setup["sources"][number]} */ (el.dataset.tSource);
      press(el, from.includes(source));
      el.disabled = source === "mine" && deps.mine().length === 0;
    }
    const drawing = setup.choose === "draw";
    byId("tournament-draw").hidden = !drawing;
    byId("tournament-pick").hidden = drawing;
    byId("tournament-new").hidden = !from.includes("fresh");
    const world = deps.world();
    if (drawing) {
      const key = JSON.stringify([setup.races, from, setup.length, setup.road]);
      if (key !== drawnFor || drawn.length !== setup.races) {
        draw();
        drawnFor = key;
      }
      byId("tournament-drawn").replaceChildren(
        ...drawn.map((t, i) => {
          const li = document.createElement("li");
          drawChosen(li, `${i + 1}. ${t.name}`, t, world);
          return li;
        }),
      );
    } else {
      picked = Array.from({ length: setup.races }, (_, i) => picked[i] ?? null);
      byId("tournament-slots").replaceChildren(
        ...picked.map((t, i) => {
          const li = document.createElement("li");
          const button = document.createElement("button");
          button.type = "button";
          button.dataset.slot = String(i);
          drawChosen(button, `${i + 1}. ${t?.name ?? "Pick a track"}`, t, world);
          onTap(button, () => {
            if (deps.guarded()) return;
            deps.pick(deps.settings().laps, (chosen) => {
              picked[i] = chosen;
              show();
            });
          });
          li.append(button);
          return li;
        }),
      );
    }
    confirm.disabled = !drawing && picked.some((t) => t === null);
  };

  /** @param {Partial<Setup>} patch */
  const change = (patch) => {
    deps.onChange(patch);
    show();
  };
  /** @param {HTMLElement} el @param {() => void} action */
  const tap = (el, action) =>
    onTap(el, () => {
      if (open && !deps.guarded()) action();
    });

  for (const [name, read] of /** @type {const} */ ([
    ["races", Number],
    ["choose", String],
    ["laps", Number],
    ["opponents", Number],
    ["level", String],
    ["order", String],
    ["length", String],
    ["road", String],
  ])) {
    for (const el of buttons(name)) {
      tap(el, () => change({ [name]: read(el.getAttribute(`data-t-${name}`)) }));
    }
  }
  for (const el of buttons("source")) {
    tap(el, () => {
      const source = /** @type {Setup["sources"][number]} */ (el.dataset.tSource);
      const from = sources();
      const next = from.includes(source) ? from.filter((s) => s !== source) : [...from, source];
      // At least one source stays.
      if (next.length) change({ sources: next });
    });
  }
  tap(byId("tournament-redraw"), () => {
    draw();
    show();
  });
  tap(confirm, () => {
    if (confirm.disabled) return;
    const { races, laps, order, choose } = deps.settings();
    const tracks = choose === "draw" ? drawn : /** @type {Chosen[]} */ (picked);
    open?.confirm({ races, laps, order, tracks: [...tracks] });
  });
  tap(byId("tournament-back"), () => open?.back());

  return {
    /**
     * A setup opened afresh: nothing drawn or picked before is kept.
     * @param {{ computer: boolean, label: string, confirm: (chosen: Confirmed) => void,
     *   back: () => void }} options
     */
    open({ computer, label, confirm: done, back }) {
      open = { confirm: done, back };
      drawn = [];
      drawnFor = "";
      picked = [];
      byId("tournament-computer").hidden = !computer;
      confirm.textContent = label;
      show();
      root.querySelector(".full-body")?.scrollTo(0, 0);
    },
    close() {
      open = null;
    },
    isOpen: () => open !== null,
  };
}
