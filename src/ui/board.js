// The Leaderboard screen (spec 19-08): the track's drawing beside the top 10 and the player's own
// row, each with a button that races its ghost. The finish panel shows a short version of the same
// rows with Sync on.
import { formatTime } from "../game/race.js";
import { onClick, onTap } from "../input/tap.js";
import { trackSvg } from "../render/tiles.js";

/** @param {string} id */
const byId = (id) => /** @type {HTMLElement} */ (document.getElementById(id));

/** How many tries a time took; a dash when the count is not known. @param {number | null} n */
const triesText = (n) => (n === null ? "–" : `${n} ${n === 1 ? "try" : "tries"}`);

/** @param {string[]} parts */
const spans = (parts) =>
  parts.map((part, i) => {
    const span = document.createElement("span");
    span.textContent = part;
    if (i === 3) span.className = "tries";
    return span;
  });

/**
 * The track and laps a board is for: `Short loop · 3 laps`, or `... · A to B` for an A to B track.
 * @param {string} name @param {number} laps @param {boolean} aToB
 */
export const boardTrack = (name, laps, aToB) =>
  [name, aToB ? (name === "A to B" ? "" : "A to B") : `${laps} ${laps === 1 ? "lap" : "laps"}`]
    .filter(Boolean)
    .join(" · ");

/**
 * Rows for a list: the top, then the player's own row below a gap when it is not among them.
 * The player's row is the one with their racer name, so it shows without Sync too.
 * @param {HTMLElement} list
 * @param {Extract<import("../sync.js").Board, { ok: true }>} board
 * @param {string} name the player's racer name
 * @param {{ limit?: number, action?: { label: string,
 *   tap: (row: import("../sync.js").BoardRow) => void } }} [options]
 *   `action` gives each row with a ghost a button
 */
export function fillRows(list, board, name, { limit = 10, action } = {}) {
  const rows = board.top.slice(0, limit);
  const own = board.you && !rows.some((r) => r.rank === board.you?.rank) ? board.you : null;
  list.replaceChildren(
    ...[...rows, ...(own ? [own] : [])].map((row, i) => {
      const item = document.createElement("li");
      item.value = row.rank;
      if (own && i === rows.length) item.className = "apart";
      if (row.name === name) item.className += " mine";
      const parts = [String(row.rank), row.name, formatTime(row.time), triesText(row.tries)];
      const text = [...parts.slice(0, 3), row.tries === null ? "tries unknown" : parts[3]].join(
        "  ",
      );
      item.append(...spans(parts));
      if (action && row.ghost) {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.entry = row.ghost;
        button.setAttribute("aria-label", `${action.label}: ${text}`);
        button.textContent = action.label;
        // On the click, so a finger can scroll the list from a button.
        onClick(button, () => action.tap(row));
        item.append(button);
      } else item.setAttribute("aria-label", text);
      return item;
    }),
  );
}

/**
 * @param {{
 *   account: import("../sync.js").AccountStore,
 *   sync: ReturnType<typeof import("../sync.js").createSync>,
 *   world: () => import("../game/worlds.js").World,
 *   guarded: () => boolean,
 *   onBack: () => void,
 *   onRace: (ghost: { time: number, samples: Int16Array, at: [number, number] | null, name: string }) => void,
 *   onClear: () => void,
 *   onPublish: (code: string) => Promise<string | null>,
 *   fits: (code: string, laps: number,
 *     ghost: { time: number, samples: Int16Array, at: [number, number] | null }) => boolean,
 * }} deps `onPublish` publishes the track and answers what to tell the player, or null; `fits`
 *   says whether a ghost passes the track's waypoints (spec 21-06)
 */
export function createBoardScreen(deps) {
  const { account, sync, onBack, onRace, onClear, onPublish } = deps;
  const list = byId("board-rows");
  const line = byId("board-line");
  const clear = /** @type {HTMLButtonElement} */ (byId("board-clear"));
  const by = byId("board-by");
  const publish = /** @type {HTMLButtonElement} */ (byId("board-publish"));
  /** A later show(), Back or Clear ghost makes an older answer stale. */
  let shown = 0;
  /** A ghost is on its way: the rows' buttons ignore taps. */
  let loading = false;

  /** @param {string} text @param {boolean} [busy] */
  const say = (text, busy = false) => {
    line.textContent = text;
    byId("board").toggleAttribute("aria-busy", busy);
  };
  /** Drop whatever is on its way. */
  const drop = () => {
    loading = false;
    return ++shown;
  };

  /** @param {import("../sync.js").BoardRow} row */
  const raceGhost = async (row) => {
    if (loading || deps.guarded()) return;
    const mine = drop();
    loading = true;
    say("Loading the ghost…", true);
    const ghost = await sync.ghostOf(row.ghost);
    if (mine !== shown) return;
    loading = false;
    // One that misses a waypoint counts as one that could not be downloaded.
    if (!ghost || (current && !deps.fits(current.code, current.laps, ghost))) {
      return say("Not available right now");
    }
    onRace({ ...ghost, name: row.name });
  };

  onTap(byId("board-back"), () => {
    if (deps.guarded()) return;
    drop();
    onBack();
  });
  onTap(clear, () => {
    if (deps.guarded()) return;
    drop();
    onClear();
    clear.hidden = true;
    say("The ghost is cleared.");
  });

  /** @typedef {{ name: string, code: string, laps: number, track: import("../game/track.js").Track, aToB?: boolean, raced: boolean, resume?: boolean, publishable?: boolean }} Show */
  /** The track the screen shows, for Publish to load its board again. @type {Show | null} */
  let current = null;
  /** The board of the track shown, under `mine`'s turn. @param {Show} track @param {number} mine @param {string} [note] */
  const load = async (track, mine, note) => {
    const { code, laps, publishable = false, resume = false } = track;
    say("Loading…", true);
    const board = await sync.board(code, laps);
    if (mine !== shown) return;
    publish.hidden = true;
    if (!board.ok) {
      if (board.reason === "none") {
        say(note ?? "Not published yet");
        publish.hidden = !publishable;
      } else say("Not available right now");
      return;
    }
    by.textContent = `by ${board.builtIn ? "Tabletop Racers" : (board.author ?? "a former racer")}`;
    by.hidden = false;
    // From the pause menu the button picks the ghost and goes on with the race (issue #150).
    const action = { label: resume ? "Resume" : "Race ghost", tap: raceGhost };
    // The published name, over the one the phone knew (spec 20-03).
    if (board.name) byId("board-track").textContent = boardTrack(board.name, laps, !!track.aToB);
    fillRows(list, board, account.get().name, { action });
    say(note ?? (board.top.length === 0 ? "No times yet. Be the first." : ""));
  };
  onTap(publish, async () => {
    if (!current || publish.disabled || deps.guarded()) return;
    const track = current;
    const mine = shown;
    publish.disabled = true;
    const text = await onPublish(track.code);
    publish.disabled = false;
    if (mine !== shown || text === null) return;
    await load(track, mine, text);
  });

  return {
    /**
     * @param {Show} track the board of this track. The header names the track and its laps, or
     *   A to B; a line under the drawing says who made it. A track not published says so, with
     *   Publish when this player can publish it.
     */
    async show(track) {
      const { name, laps, aToB = false, raced } = track;
      const mine = drop();
      current = track;
      // The name is data, so it goes in as text.
      byId("board-track").textContent = boardTrack(name, laps, aToB);
      byId("board-drawing").innerHTML = trackSvg(track.track, deps.world(), aToB ? "aToB" : "laps");
      by.hidden = true;
      publish.hidden = true;
      list.replaceChildren();
      byId("board-list").scrollTo(0, 0);
      clear.hidden = !raced;
      await load(track, mine);
    },
  };
}
