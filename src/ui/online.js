// The Racer name screen (spec 09-01): the name, picked from the two lists and swapped; whether best
// times are sent (Sync), held back (Pause) or never sent with everything deleted (Opt out); and
// "Delete my times". Opened from Settings, and once as the panel after the 8th finished race.
import { ADJECTIVES, NOUNS, makeName, readName, swapName } from "../game/names.js";
import { onTap } from "../input/tap.js";
import { ask } from "./dialog.js";

/** @param {string} id */
const byId = (id) => /** @type {HTMLElement} */ (document.getElementById(id));

/** What Settings says beside the name. */
export const CHOICE_WORDS = { sync: "Sync on", pause: "Sync off", optout: "Opted out" };

/**
 * @param {{
 *   account: import("../sync.js").AccountStore,
 *   sync: ReturnType<typeof import("../sync.js").createSync>,
 *   guarded: () => boolean,
 *   onBack: () => void,
 * }} options
 */
export function createOnlineScreen({ account, sync, guarded, onBack }) {
  const intro = byId("online-intro");
  const nameText = byId("online-name");
  const row = byId("name-row");
  const adjective = /** @type {HTMLSelectElement} */ (byId("name-adjective"));
  const noun = /** @type {HTMLSelectElement} */ (byId("name-noun"));
  const line = byId("online-line");
  const remove = /** @type {HTMLButtonElement} */ (byId("delete-times"));
  /** @type {HTMLElement[]} */
  const choices = [...document.querySelectorAll("[data-sync]")].map(
    (el) => /** @type {HTMLElement} */ (el),
  );
  /** What the last action said; the server's state speaks when there is none. */
  let said = "";

  for (const [select, words] of /** @type {const} */ ([
    [adjective, ADJECTIVES],
    [noun, NOUNS],
  ])) {
    select.replaceChildren(...words.map((w) => new Option(w, w)));
  }

  function render() {
    const now = account.get();
    const status = sync.status();
    const parts = readName(now.name);
    nameText.textContent = now.name;
    if (parts) {
      adjective.value = parts.adjective;
      noun.value = parts.noun;
      row.classList.toggle("swapped", parts.swapped);
    }
    for (const el of choices) {
      el.setAttribute("aria-pressed", String(el.dataset.sync === now.choice));
    }
    remove.disabled = now.token === null;
    line.textContent =
      status.available === false
        ? "Not available right now"
        : said ||
          (status.loggedOut
            ? "Logged out on this phone: Sync is off"
            : status.taken
              ? `${status.taken} was taken: you are ${now.name}`
              : "");
  }

  /** Ask the server for a new name; a taken one leaves the old and names a free one. @param {string} name */
  async function rename(name) {
    said = "";
    const result = await sync.rename(name);
    if (!result.ok && result.reason === "taken") {
      said = `${name} is taken. ${result.suggestion} is free.`;
    }
    render();
  }

  const picked = () => {
    const parts = readName(account.get().name);
    void rename(makeName(adjective.value, noun.value, parts?.swapped ?? false));
  };
  adjective.addEventListener("change", picked);
  noun.addEventListener("change", picked);
  onTap(byId("name-swap"), () => {
    if (!guarded()) void rename(swapName(account.get().name));
  });

  for (const el of choices) {
    onTap(el, async () => {
      const choice = /** @type {import("../sync.js").Choice} */ (el.dataset.sync);
      const now = account.get();
      if (guarded() || choice === now.choice) return;
      if (
        choice === "optout" &&
        now.token &&
        !(await ask(
          "Opt out? Your name, times and ghosts are deleted from the server.",
          "Opt out",
          "Cancel",
        ))
      ) {
        return;
      }
      said = "";
      const done = sync.choose(choice);
      render();
      await done;
      if (choice === "optout") said = "Opted out: nothing is sent";
      render();
    });
  }

  onTap(remove, async () => {
    if (guarded() || remove.disabled) return;
    if (!(await ask("Delete your times and ghosts from the server?", "Delete", "Cancel"))) return;
    said = "";
    await sync.deleteTimes();
    if (account.get().pending.length === 0) said = "Your times on the server are deleted";
    render();
  });

  onTap(byId("online-back"), () => {
    if (!guarded()) onBack();
  });

  return {
    render,
    /** @param {{ panel: boolean }} options the 8th-race panel says what Sync is first */
    show({ panel }) {
      said = "";
      intro.hidden = !panel;
      render();
      void sync.pump().then(render);
    },
  };
}
