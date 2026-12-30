// A tournament against the computer (spec 31-02): the card before each race, the races, and the
// standings after each. What the rules decide is in src/game/tournament.js.
import { freeLap } from "./game/grid.js";
import { OPPONENT_CARS, SHADES } from "./game/cars.js";
import { checkTrack } from "./game/track.js";
import {
  addRace,
  newStandings,
  soloFinishers,
  soloGrid,
  standingRows,
  trackOfChoice,
} from "./game/tournament.js";
import { onTap } from "./input/tap.js";
import { trackSvg } from "./render/tiles.js";
import { fillStandings } from "./ui/tournament.js";

/** @param {string} id */
const byId = (id) => /** @type {HTMLElement} */ (document.getElementById(id));

/** The computer's cars are named by colour, in start-slot order. */
const NAMES = /** @type {Record<string, string>} */ ({
  you: "You",
  ...Object.fromEntries(["Blue", "Yellow", "Green"].map((name, i) => [String(i + 1), name])),
});
/** Steps the computer's cars are given to finish after the player: 10 minutes. */
const FINISH_STEPS = 36000;

/**
 * @typedef {import("./game/tournament.js").Setup} Setup
 * @typedef {{ level: Setup["level"], count: number, playerPlace: number, places: number[] }} Grid
 */

/**
 * @param {{
 *   start: (track: import("./game/track.js").Track, name: string, laps: number, grid: Grid) => void,
 *   showCard: () => void,
 *   guarded: () => boolean,
 *   random: () => number,
 *   world: () => import("./game/worlds.js").World,
 * }} deps `start` races one race; `showCard` shows the card's screen
 */
export function createCup(deps) {
  /** The tournament running, or null. */
  let cup =
    /** @type {null | (import("./ui/tournament.js").Confirmed & { level: Setup["level"],
     *   count: number, race: number, standings: import("./game/tournament.js").Standing[],
     *   grid: ReturnType<typeof soloGrid> | null })} */ (null);

  const current = () => {
    const { tracks, race } = /** @type {NonNullable<typeof cup>} */ (cup);
    const chosen = tracks[race];
    return {
      name: chosen.name,
      track: /** @type {import("./game/track.js").Track} */ (trackOfChoice(chosen)),
    };
  };

  /** Draw the grid and show the card of the race to come. */
  const card = () => {
    if (!cup) return;
    const { name, track } = current();
    const found = /** @type {{ path: { x: number, y: number }[] }} */ (checkTrack(track, "laps"));
    cup.grid = soloGrid(
      cup.standings,
      cup.order,
      deps.random,
      freeLap(found.path, cup.count, { track, mode: "laps" }),
    );
    byId("tour-title").textContent = `Race ${cup.race + 1} of ${cup.races}`;
    byId("tour-name").textContent = name;
    byId("tour-drawing").innerHTML = trackSvg(track, deps.world(), "laps");
    byId("tour-grid").replaceChildren(
      ...cup.grid.ids.map((id) => {
        const li = document.createElement("li");
        li.textContent = NAMES[id];
        if (id === "you") li.className = "mine";
        else li.style.setProperty("--car", carColour(Number(id) - 1));
        return li;
      }),
    );
    deps.showCard();
  };

  /** The finish screen as a tournament's, or as any race's again. @param {boolean} on @param {boolean} [last] */
  const panel = (on, last = false) => {
    byId("cup-side").hidden = !on;
    byId("cup-next").hidden = !on || last;
    byId("cup-done").hidden = !on || !last;
    byId("again").hidden = on;
    for (const el of document.querySelectorAll("#finish [data-to-menu]")) {
      /** @type {HTMLElement} */ (el).hidden = on && last;
    }
  };

  onTap(byId("tour-start"), () => {
    if (!cup?.grid || deps.guarded() || document.body.dataset.dialog) return;
    const { name, track } = current();
    const { grid, level, count, laps } = cup;
    deps.start(track, name, laps, {
      level,
      count,
      playerPlace: grid.playerPlace,
      places: grid.places,
    });
  });
  onTap(byId("cup-next"), () => {
    if (document.body.dataset.screen === "finish" && !deps.guarded()) card();
  });

  return {
    active: () => cup !== null,
    /**
     * @param {import("./ui/tournament.js").Confirmed} chosen
     * @param {{ opponents: number, level: Setup["level"] }} computer
     */
    begin(chosen, { opponents, level }) {
      const ids = ["you", ...Array.from({ length: opponents }, (_, i) => String(i + 1))];
      cup = {
        ...chosen,
        level,
        count: opponents,
        race: 0,
        standings: newStandings(ids),
        grid: null,
      };
      card();
    },
    /**
     * The player has finished: the computer's cars are placed and the points given.
     * @param {number} time the player's
     * @param {ReturnType<typeof import("./game/opponents.js").createOpponents>} computer
     */
    finished(time, computer) {
      const running = /** @type {NonNullable<typeof cup>} */ (cup);
      const order = computer.finishAll(FINISH_STEPS);
      const finishers = soloFinishers(time, order, computer.states);
      running.standings = addRace(running.standings, finishers);
      running.race += 1;
      const last = running.race === running.races;
      const rows = standingRows(running.standings, NAMES);
      fillStandings(byId("cup-standings"), rows);
      byId("cup-race").replaceChildren(
        ...finishers.map((id, i) => {
          const li = document.createElement("li");
          if (id === "you") li.className = "mine";
          const gained = rows.find((r) => r.name === NAMES[id])?.gained ?? 0;
          li.textContent = `${i + 1}. ${NAMES[id]} +${gained}`;
          return li;
        }),
      );
      const [winner] = rows;
      byId("cup-winner").hidden = !last;
      byId("cup-winner").textContent = winner.you ? "You win!" : `${winner.name} wins`;
      panel(true, last);
      return { last, won: winner.you };
    },
    /** Drop the tournament, over or not. */
    drop() {
      cup = null;
      panel(false);
    },
  };
}

/** @param {number} slot the computer car's body colour, as CSS */
const carColour = (slot) =>
  `#${SHADES[OPPONENT_CARS[slot].look.primary].toString(16).padStart(6, "0")}`;
