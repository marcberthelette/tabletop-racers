// The leaderboard of a built-in track (spec 09-02): the top 10 and the player's own row, one row
// to tap to race its ghost. Opened from the menu's trophy button; the finish panel shows a short
// version of the same rows with Sync on.
import { formatTime } from "../game/race.js?v=2fd47a4";
import { onTap } from "../input/tap.js?v=2fd47a4";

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
 * The board's title: `Leaderboard - Short loop - 3 laps`, or `... - A to B` for an A to B track.
 * @param {string} name @param {number | null} laps null when the track has none to name
 * @param {boolean} aToB
 */
export const boardTitle = (name, laps, aToB) =>
  [
    "Leaderboard",
    name,
    aToB
      ? name === "A to B"
        ? ""
        : "A to B"
      : laps === null
        ? ""
        : `${laps} ${laps === 1 ? "lap" : "laps"}`,
  ]
    .filter(Boolean)
    .join(" - ");

/**
 * Rows for a list: the top, then the player's own row below a gap when it is not among them.
 * The player's row is the one with their racer name, so it shows without Sync too.
 * @param {HTMLElement} list
 * @param {Extract<import("../sync.js?v=2fd47a4").Board, { ok: true }>} board
 * @param {string} name the player's racer name
 * @param {{ limit?: number, tap?: (row: import("../sync.js?v=2fd47a4").BoardRow) => void }} [options]
 *   `tap` makes each row a button
 */
export function fillRows(list, board, name, { limit = 10, tap } = {}) {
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
      if (tap) {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.entry = row.ghost;
        button.setAttribute("aria-pressed", "false");
        button.setAttribute("aria-label", text);
        button.append(...spans(parts));
        onTap(button, () => tap(row));
        item.append(button);
      } else {
        item.append(...spans(parts));
        item.setAttribute("aria-label", text);
      }
      return item;
    }),
  );
}

/**
 * @param {{
 *   account: import("../sync.js?v=2fd47a4").AccountStore,
 *   sync: ReturnType<typeof import("../sync.js?v=2fd47a4").createSync>,
 *   onBack: () => void,
 *   onRace: (ghost: { time: number, samples: Int16Array, at: [number, number] | null, name: string }) => void,
 *   onClear: () => void,
 *   onPublish: (code: string) => Promise<string | null>,
 * }} options `onPublish` publishes the track and answers what to tell the player, or null
 */
export function createBoardScreen({ account, sync, onBack, onRace, onClear, onPublish }) {
  const title = byId("board-title");
  const list = byId("board-rows");
  const line = byId("board-line");
  const race = /** @type {HTMLButtonElement} */ (byId("board-race"));
  const clear = /** @type {HTMLButtonElement} */ (byId("board-clear"));
  const by = byId("board-by");
  const publish = /** @type {HTMLButtonElement} */ (byId("board-publish"));
  /** The row tapped, and the track the screen is for; a later show() makes an older answer stale. */
  let chosen = /** @type {import("../sync.js?v=2fd47a4").BoardRow | null} */ (null);
  let shown = 0;

  /** @param {string} text @param {boolean} [busy] */
  const say = (text, busy = false) => {
    line.textContent = text;
    byId("board-card").toggleAttribute("aria-busy", busy);
  };

  /** @param {import("../sync.js?v=2fd47a4").BoardRow | null} row */
  const choose = (row) => {
    chosen = row;
    for (const b of list.querySelectorAll("button")) {
      b.setAttribute("aria-pressed", String(row !== null && b.dataset.entry === row.ghost));
    }
    race.disabled = row === null;
  };

  onTap(byId("board-back"), onBack);
  onTap(clear, () => {
    onClear();
    clear.hidden = true;
    say("The ghost is cleared.");
  });
  onTap(race, async () => {
    const row = chosen;
    if (!row) return;
    const mine = ++shown;
    race.disabled = true;
    say("Loading the ghost…", true);
    const ghost = await sync.ghostOf(row.ghost);
    if (mine !== shown) return;
    if (!ghost) {
      race.disabled = false;
      say("Not available right now");
      return;
    }
    onRace({ ...ghost, name: row.name });
  });

  /** @typedef {{ title: string, code: string | null, laps: number, aToB?: boolean, raced: boolean, resume?: boolean, publishable?: boolean }} Show */
  /** The track the screen shows, for Publish to load its board again. @type {Show | null} */
  let current = null;
  /** The board of the track shown, under `mine`'s turn. @param {Show} track @param {number} mine @param {string} [note] */
  const load = async (track, mine, note) => {
    const { code, laps, publishable = false } = track;
    if (!code) return;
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
    fillRows(list, board, account.get().name, { tap: choose });
    say(
      note ??
        (board.top.length === 0 ? "No times yet. Be the first." : "Tap a time to race its ghost."),
    );
  };
  onTap(publish, async () => {
    if (!current?.code || publish.disabled) return;
    const track = current;
    const mine = shown;
    publish.disabled = true;
    const text = await onPublish(track.code ?? "");
    publish.disabled = false;
    if (mine !== shown || text === null) return;
    await load(track, mine, text);
  });

  return {
    /**
     * @param {Show} track the board of this track; a code of null is a track with none. The title
     *   names the track and its laps, or A to B; its line says who made it. A track not published
     *   says so, with Publish when this player can publish it.
     */
    async show(track) {
      const { title: name, code, laps, aToB = false, raced, resume = false } = track;
      const mine = ++shown;
      current = track;
      title.textContent = boardTitle(name, code === null && !aToB ? null : laps, aToB);
      by.hidden = true;
      publish.hidden = true;
      list.replaceChildren();
      choose(null);
      // From the pause menu the button picks the ghost and goes on with the race (issue #150).
      race.textContent = resume ? "Resume" : "Race its ghost";
      clear.hidden = !raced;
      if (!code) {
        say("Finish the track to see its board.");
        return;
      }
      await load(track, mine);
    },
  };
}
